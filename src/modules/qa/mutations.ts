import "server-only";
import { and, count, eq, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { db, type Database } from "@/db";
import { user } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { can } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/types";
import { awardBadge } from "@/lib/badges";
import { award, REWARDS } from "@/lib/economy";
import { canView, screenContent } from "@/lib/moderation";
import { CONTENT_STATUSES, statusAfterEdit, type ContentStatus } from "@/lib/moderation/types";
import { assertSameVersion, contentVersion } from "@/lib/moderation/version";
import { notify, notifyRoles } from "@/lib/notifications";
import { assertCanModerateItem, reloadActor } from "./access";
import { QA_ANSWER_TYPE, QA_QUESTION_TYPE } from "./constants";
import { qaAnswers, qaQuestions, qaVotes } from "./schema";
import {
  acceptInputSchema, answerInputSchema, answerUpdateSchema, helpfulInputSchema, qaIdSchema,
  questionInputSchema, questionUpdateSchema,
} from "./validation";

type Question = typeof qaQuestions.$inferSelect;
type Answer = typeof qaAnswers.$inferSelect;
export type SavedQuestion = { id: string; status: ContentStatus };
export type SavedAnswer = { id: string; questionId: string; status: ContentStatus };

const unavailable = () => new UserFacingError("That question or answer isn't available.");

function validated<S extends z.ZodType>(schema: S, input: unknown): z.infer<S> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new UserFacingError(parsed.error.issues[0]?.message ?? "Please check the form.");
  return parsed.data;
}

const short = (text: string, max = 80) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

async function lockQuestion(tx: Database, id: string): Promise<Question> {
  const [question] = await tx.select().from(qaQuestions).where(eq(qaQuestions.id, id)).for("update");
  if (!question) throw unavailable();
  return question;
}

/** Lock order is always question → answer, so concurrent writes can't deadlock. */
async function lockAnswerWithQuestion(tx: Database, id: string): Promise<{ answer: Answer; question: Question }> {
  const [ref] = await tx.select({ questionId: qaAnswers.questionId }).from(qaAnswers).where(eq(qaAnswers.id, id));
  if (!ref) throw unavailable();
  const question = await lockQuestion(tx, ref.questionId);
  const [answer] = await tx.select().from(qaAnswers).where(eq(qaAnswers.id, id)).for("update");
  if (!answer) throw unavailable();
  return { answer, question };
}

/** Re-count published answers from scratch (the cached count heals itself on every change). */
async function recountAnswers(tx: Database, questionId: string): Promise<void> {
  await tx
    .update(qaQuestions)
    .set({ answerCount: sql`(select count(*)::int from qa_answers a where a.question_id = ${questionId} and a.status = 'published')` })
    .where(eq(qaQuestions.id, questionId));
}

/** First publication of a question: reward + badge once, and float it to the top of the list. */
async function onQuestionPublished(tx: Database, question: Question): Promise<void> {
  if (question.status !== "published" || question.firstPublishedAt) return;
  const now = new Date();
  await tx.update(qaQuestions).set({ firstPublishedAt: now, lastActivityAt: now }).where(eq(qaQuestions.id, question.id));
  await award(question.authorId, REWARDS.qa_question, "qa_question", { db: tx, refType: QA_QUESTION_TYPE, refId: question.id, once: true });
  await awardBadge(question.authorId, "first-question", { db: tx });
}

/**
 * First publication of an answer: reward the answerer (never for answering your own question),
 * tell the asker (never the person who just acted), and bump the question's activity.
 */
async function onAnswerPublished(tx: Database, answer: Answer, question: Question, actorId: string): Promise<void> {
  if (answer.status !== "published" || answer.firstPublishedAt) return;
  const now = new Date();
  await tx.update(qaAnswers).set({ firstPublishedAt: now }).where(eq(qaAnswers.id, answer.id));
  await tx.update(qaQuestions).set({ lastActivityAt: now }).where(eq(qaQuestions.id, question.id));
  if (answer.authorId === question.authorId) return;
  await award(answer.authorId, REWARDS.qa_answer, "qa_answer", { db: tx, refType: QA_ANSWER_TYPE, refId: answer.id, once: true });
  if (question.authorId === actorId || question.deletedAt) return;
  const [answerer] = await tx.select({ name: user.name }).from(user).where(eq(user.id, answer.authorId));
  await notify(question.authorId, {
    type: "qa_answer",
    title: "Your question has a new answer",
    body: `${answerer?.name ?? "A member"} answered “${short(question.title)}”.`,
    href: `/qa/${question.id}#answer-${answer.id}`,
    emoji: "speech-balloon",
  }, { db: tx });
}

/** "Ask the advisor": notify the admins once per question (never the asker themselves). */
async function notifyAdvisor(tx: Database, question: Question, actor: SessionUser): Promise<void> {
  if (!question.askAdvisor || question.advisorNotifiedAt || question.deletedAt) return;
  await tx.update(qaQuestions).set({ advisorNotifiedAt: new Date() }).where(eq(qaQuestions.id, question.id));
  // The advisor is the admin role; pending text stays out of the notification.
  await notifyRoles(["admin"], {
    type: "qa_advisor",
    title: "A member asked the advisor",
    body: question.status === "published"
      ? `${actor.displayName} asked: “${short(question.title)}”`
      : `${actor.displayName} asked you a question. It's waiting in the moderation queue.`,
    href: `/qa/${question.id}`,
    emoji: "graduation-cap",
  }, { db: tx, exceptUserId: actor.id });
}

export async function createQuestion(viewer: Pick<SessionUser, "id">, input: unknown): Promise<SavedQuestion> {
  const data = validated(questionInputSchema, input);
  return db.transaction(async (tx) => {
    const actor = await reloadActor(viewer, tx, true);
    const screening = await screenContent(actor, `${data.title}\n${data.body}`, { db: tx });
    const [inserted] = await tx.insert(qaQuestions).values({
      ...(data.id ? { id: data.id } : {}),
      authorId: actor.id, title: data.title, body: data.body, tags: data.tags, askAdvisor: data.askAdvisor, ...screening,
    }).onConflictDoNothing({ target: qaQuestions.id }).returning();
    if (!inserted) {
      // A retried submission (same client-generated id): hand back the original if it is ours.
      const [existing] = await tx.select({ id: qaQuestions.id, authorId: qaQuestions.authorId, status: qaQuestions.status })
        .from(qaQuestions).where(eq(qaQuestions.id, data.id ?? ""));
      if (!existing || existing.authorId !== actor.id) throw unavailable();
      return { id: existing.id, status: existing.status };
    }
    await onQuestionPublished(tx, inserted);
    await notifyAdvisor(tx, inserted, actor);
    return { id: inserted.id, status: inserted.status };
  });
}

export async function updateQuestion(viewer: Pick<SessionUser, "id">, input: unknown): Promise<SavedQuestion> {
  const data = validated(questionUpdateSchema, input);
  return db.transaction(async (tx) => {
    const actor = await reloadActor(viewer, tx, true);
    const previous = await lockQuestion(tx, data.id);
    if (previous.authorId !== actor.id || previous.deletedAt) throw unavailable();
    const textChanged = previous.title !== data.title || previous.body !== data.body;
    const sameTags = previous.tags.length === data.tags.length && data.tags.every((tag) => previous.tags.includes(tag));
    if (!textChanged && sameTags && previous.askAdvisor === data.askAdvisor) return { id: previous.id, status: previous.status };
    // Only new words are re-screened, so retagging never sends an approved question back to the queue.
    const screening = textChanged ? await screenContent(actor, `${data.title}\n${data.body}`, { db: tx }) : null;
    const now = new Date();
    const [updated] = await tx.update(qaQuestions).set({
      title: data.title, body: data.body, tags: data.tags, askAdvisor: data.askAdvisor, updatedAt: now,
      ...(screening ? { status: statusAfterEdit(previous.status, screening.status), flags: screening.flags, editedAt: now } : {}),
    }).where(eq(qaQuestions.id, previous.id)).returning();
    await onQuestionPublished(tx, updated);
    await notifyAdvisor(tx, updated, actor);
    return { id: updated.id, status: updated.status };
  });
}

/**
 * Authors can always take their words down (even while posting is paused). When classmates have
 * answered, the question is removed in place — text wiped, answers kept — instead of deleting their work.
 */
export async function deleteQuestion(viewer: Pick<SessionUser, "id">, id: unknown): Promise<{ removed: "soft" | "hard" }> {
  const questionId = validated(qaIdSchema, id);
  return db.transaction(async (tx) => {
    const actor = await reloadActor(viewer, tx);
    const question = await lockQuestion(tx, questionId);
    if (question.authorId !== actor.id || question.deletedAt) throw unavailable();
    const [others] = await tx.select({ value: count() }).from(qaAnswers)
      .where(and(eq(qaAnswers.questionId, questionId), ne(qaAnswers.authorId, actor.id)));
    if (others.value > 0) {
      const now = new Date();
      await tx.update(qaQuestions).set({ title: "", body: "", tags: [], askAdvisor: false, flags: [], editedAt: null, deletedAt: now, updatedAt: now })
        .where(eq(qaQuestions.id, questionId));
      await audit(actor.id, "qa.question_removed", { targetType: QA_QUESTION_TYPE, targetId: questionId, meta: { answersKept: others.value } }, { db: tx });
      return { removed: "soft" as const };
    }
    await tx.delete(qaQuestions).where(eq(qaQuestions.id, questionId));
    await audit(actor.id, "qa.question_deleted", { targetType: QA_QUESTION_TYPE, targetId: questionId }, { db: tx });
    return { removed: "hard" as const };
  });
}

export async function createAnswer(viewer: Pick<SessionUser, "id">, input: unknown): Promise<SavedAnswer> {
  const data = validated(answerInputSchema, input);
  return db.transaction(async (tx) => {
    const actor = await reloadActor(viewer, tx, true);
    const question = await lockQuestion(tx, data.questionId);
    if (question.deletedAt || !canView(actor, question)) throw unavailable();
    if (question.status !== "published") throw new UserFacingError("Answers open once a moderator approves this question.");
    const screening = await screenContent(actor, data.body, { db: tx });
    const [inserted] = await tx.insert(qaAnswers).values({
      ...(data.id ? { id: data.id } : {}),
      questionId: question.id, authorId: actor.id, body: data.body, ...screening,
    }).onConflictDoNothing({ target: qaAnswers.id }).returning();
    if (!inserted) {
      const [existing] = await tx.select({ id: qaAnswers.id, questionId: qaAnswers.questionId, authorId: qaAnswers.authorId, status: qaAnswers.status })
        .from(qaAnswers).where(eq(qaAnswers.id, data.id ?? ""));
      if (!existing || existing.authorId !== actor.id || existing.questionId !== question.id) throw unavailable();
      return { id: existing.id, questionId: existing.questionId, status: existing.status };
    }
    await onAnswerPublished(tx, inserted, question, actor.id);
    await recountAnswers(tx, question.id);
    return { id: inserted.id, questionId: question.id, status: inserted.status };
  });
}

export async function updateAnswer(viewer: Pick<SessionUser, "id">, input: unknown): Promise<SavedAnswer> {
  const data = validated(answerUpdateSchema, input);
  return db.transaction(async (tx) => {
    const actor = await reloadActor(viewer, tx, true);
    const { answer: previous, question } = await lockAnswerWithQuestion(tx, data.id);
    if (previous.authorId !== actor.id) throw unavailable();
    if (previous.body === data.body) return { id: previous.id, questionId: question.id, status: previous.status };
    const screening = await screenContent(actor, data.body, { db: tx });
    const now = new Date();
    const [updated] = await tx.update(qaAnswers).set({
      body: data.body, status: statusAfterEdit(previous.status, screening.status), flags: screening.flags, editedAt: now, updatedAt: now,
    }).where(eq(qaAnswers.id, previous.id)).returning();
    await onAnswerPublished(tx, updated, question, actor.id);
    await recountAnswers(tx, question.id);
    return { id: updated.id, questionId: question.id, status: updated.status };
  });
}

export async function deleteAnswer(viewer: Pick<SessionUser, "id">, id: unknown): Promise<{ questionId: string }> {
  const answerId = validated(qaIdSchema, id);
  return db.transaction(async (tx) => {
    const actor = await reloadActor(viewer, tx);
    const { answer, question } = await lockAnswerWithQuestion(tx, answerId);
    if (answer.authorId !== actor.id) throw unavailable();
    // An accepted answer clears itself (accepted_answer_id is ON DELETE SET NULL).
    await tx.delete(qaAnswers).where(eq(qaAnswers.id, answerId));
    const [left] = await tx.select({ value: count() }).from(qaAnswers).where(eq(qaAnswers.questionId, question.id));
    if (question.deletedAt && left.value === 0) {
      // Nothing left to keep for a question its author already removed.
      await tx.delete(qaQuestions).where(eq(qaQuestions.id, question.id));
    } else {
      await recountAnswers(tx, question.id);
    }
    await audit(actor.id, "qa.answer_deleted", { targetType: QA_ANSWER_TYPE, targetId: answerId, meta: { questionId: question.id } }, { db: tx });
    return { questionId: question.id };
  });
}

/** Set (not toggle) the viewer's "helpful" mark, so double clicks and retries are harmless. */
export async function setHelpful(viewer: Pick<SessionUser, "id">, input: unknown): Promise<{ helpful: boolean; count: number; questionId: string }> {
  const data = validated(helpfulInputSchema, input);
  return db.transaction(async (tx) => {
    const actor = await reloadActor(viewer, tx, true);
    const [row] = await tx.select({
      authorId: qaAnswers.authorId, status: qaAnswers.status, questionId: qaAnswers.questionId,
      questionStatus: qaQuestions.status, questionAuthorId: qaQuestions.authorId,
    }).from(qaAnswers).innerJoin(qaQuestions, eq(qaQuestions.id, qaAnswers.questionId)).where(eq(qaAnswers.id, data.answerId));
    if (!row || row.status !== "published" || !canView(actor, { status: row.questionStatus, authorId: row.questionAuthorId })) throw unavailable();
    if (row.authorId === actor.id) throw new UserFacingError("You can't mark your own answer as helpful — but thanks for sharing it!");
    if (data.helpful) {
      await tx.insert(qaVotes).values({ answerId: data.answerId, userId: actor.id }).onConflictDoNothing();
    } else {
      await tx.delete(qaVotes).where(and(eq(qaVotes.answerId, data.answerId), eq(qaVotes.userId, actor.id)));
    }
    const [total] = await tx.select({ value: count() }).from(qaVotes).where(eq(qaVotes.answerId, data.answerId));
    return { helpful: data.helpful, count: total.value, questionId: row.questionId };
  });
}

/**
 * Accept (answerId) or clear (null) the accepted answer. The asker decides; moderators may also
 * step in, but never on their own answers. The reward, badge and notification happen once per answer.
 */
export async function setAcceptedAnswer(
  viewer: Pick<SessionUser, "id">, input: unknown,
): Promise<{ questionId: string; answerId: string | null; changed: boolean }> {
  const data = validated(acceptInputSchema, input);
  return db.transaction(async (tx) => {
    const actor = await reloadActor(viewer, tx, true);
    const question = await lockQuestion(tx, data.questionId);
    if (question.deletedAt || !canView(actor, question)) throw unavailable();
    const isAsker = question.authorId === actor.id;
    if (!isAsker && !can(actor, "content.moderate")) {
      throw new UserFacingError("Only the member who asked (or a moderator) can choose the accepted answer.");
    }
    if (question.status !== "published") throw new UserFacingError("Answers can be accepted once the question is approved.");
    const result = { questionId: question.id, answerId: data.answerId };

    if (data.answerId === null) {
      if (!question.acceptedAnswerId) return { ...result, changed: false };
      const [current] = await tx.select({ authorId: qaAnswers.authorId }).from(qaAnswers).where(eq(qaAnswers.id, question.acceptedAnswerId));
      if (!isAsker && current?.authorId === actor.id) {
        throw new UserFacingError("This is your own answer, so only the member who asked can change it.");
      }
      await tx.update(qaQuestions).set({ acceptedAnswerId: null, updatedAt: new Date() }).where(eq(qaQuestions.id, question.id));
      if (!isAsker) {
        await audit(actor.id, "qa.answer_unaccepted", { targetType: QA_QUESTION_TYPE, targetId: question.id, meta: { answerId: question.acceptedAnswerId } }, { db: tx });
      }
      return { ...result, changed: true };
    }

    const [answer] = await tx.select().from(qaAnswers)
      .where(and(eq(qaAnswers.id, data.answerId), eq(qaAnswers.questionId, question.id))).for("update");
    if (!answer || answer.status !== "published") throw unavailable();
    if (!isAsker && answer.authorId === actor.id) {
      throw new UserFacingError("You can't accept your own answer — the member who asked decides.");
    }
    if (question.acceptedAnswerId === answer.id) return { ...result, changed: false };
    const now = new Date();
    await tx.update(qaQuestions).set({ acceptedAnswerId: answer.id, updatedAt: now }).where(eq(qaQuestions.id, question.id));
    if (!answer.firstAcceptedAt) {
      await tx.update(qaAnswers).set({ firstAcceptedAt: now }).where(eq(qaAnswers.id, answer.id));
      if (answer.authorId !== question.authorId) {
        await award(answer.authorId, REWARDS.qa_answer_accepted, "qa_answer_accepted", { db: tx, refType: QA_ANSWER_TYPE, refId: answer.id, once: true });
        await awardBadge(answer.authorId, "helpful-answer", { db: tx });
      }
      if (answer.authorId !== actor.id) {
        await notify(answer.authorId, {
          type: "qa_accepted",
          title: "Your answer was accepted!",
          body: `Your answer to “${short(question.title)}” was chosen as the most helpful.`,
          href: `/qa/${question.id}#answer-${answer.id}`,
          emoji: "light-bulb",
        }, { db: tx });
      }
    }
    if (!isAsker) {
      await audit(actor.id, "qa.answer_accepted", { targetType: QA_QUESTION_TYPE, targetId: question.id, meta: { answerId: answer.id } }, { db: tx });
    }
    return { ...result, changed: true };
  });
}

/**
 * Moderation-source adapters (called by `setContentStatus`, which audits and notifies the author).
 * They re-check the actor, including the no-self-moderation rule for student leaders.
 */
export async function setQuestionStatus(id: string, status: ContentStatus, actorId: string, _note?: string, expectedVersion?: string): Promise<void> {
  const questionId = validated(qaIdSchema, id);
  const next = validated(z.enum(CONTENT_STATUSES), status);
  await db.transaction(async (tx) => {
    const actor = await reloadActor({ id: actorId }, tx);
    const question = await lockQuestion(tx, questionId);
    assertCanModerateItem(actor, question.authorId);
    assertSameVersion(expectedVersion, contentVersion(question.title, question.body));
    const [updated] = await tx.update(qaQuestions).set({ status: next, updatedAt: new Date() }).where(eq(qaQuestions.id, questionId)).returning();
    await onQuestionPublished(tx, updated);
  });
}

export async function setAnswerStatus(id: string, status: ContentStatus, actorId: string, _note?: string, expectedVersion?: string): Promise<void> {
  const answerId = validated(qaIdSchema, id);
  const next = validated(z.enum(CONTENT_STATUSES), status);
  await db.transaction(async (tx) => {
    const actor = await reloadActor({ id: actorId }, tx);
    const { answer, question } = await lockAnswerWithQuestion(tx, answerId);
    assertCanModerateItem(actor, answer.authorId);
    assertSameVersion(expectedVersion, contentVersion(answer.body));
    const [updated] = await tx.update(qaAnswers).set({ status: next, updatedAt: new Date() }).where(eq(qaAnswers.id, answerId)).returning();
    await onAnswerPublished(tx, updated, question, actor.id);
    await recountAnswers(tx, question.id);
  });
}
