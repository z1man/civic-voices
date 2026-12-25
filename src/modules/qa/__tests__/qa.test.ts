import { and, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { auditLog, ledger, notifications, user, userBadges } from "@/db/schema";
import type { SessionUser } from "@/lib/auth/types";
import { listQueue, setContentStatus } from "@/lib/moderation/queue";
import { setupTestDb } from "@/test/db";
import { createTestUser, setTestSetting } from "@/test/factories";
import { moderationSources } from "../moderation";
import {
  createAnswer, createQuestion, deleteAnswer, deleteQuestion, setAcceptedAnswer, setHelpful, updateAnswer, updateQuestion,
} from "../mutations";
import { getQuestion, getQuestionForEdit, listQuestions, listQuestionsToHelp } from "../queries";
import { qaAnswers, qaQuestions, qaVotes } from "../schema";
import { healAnswerCounts, seed } from "../seed";
import { parseQaParams, type QaListParams } from "../service";

// The shared registry loads every module's sources; Q&A tests only need (and pass) their own.
vi.mock("@/modules/moderation-sources", async () => {
  const { moderationSources: qaSources } = await import("../moderation");
  return { MODERATION_SOURCES: qaSources, getModerationSource: (type: string) => qaSources.find((source) => source.type === type) };
});

const t = setupTestDb();
beforeEach(async () => {
  await setTestSetting(t.db, "premoderation", false);
});

const sources = { sources: moderationSources };
const ask = (actor: SessionUser, changes: Record<string, unknown> = {}) => createQuestion(actor, {
  title: "How do I start a persuasive essay?", body: "I never know how to begin.", tags: ["writing"], askAdvisor: false, ...changes,
});
const reply = (actor: SessionUser, questionId: string, changes: Record<string, unknown> = {}) =>
  createAnswer(actor, { questionId, body: "Start with a surprising fact or a short story.", ...changes });
const params = (changes: Partial<QaListParams> = {}): QaListParams => ({ ...parseQaParams({}), ...changes });
const xpRows = (userId: string, reason: string) =>
  t.db.select().from(ledger).where(and(eq(ledger.userId, userId), eq(ledger.reason, reason), eq(ledger.currency, "xp")));
const notes = (userId: string, type: string) =>
  t.db.select().from(notifications).where(and(eq(notifications.userId, userId), eq(notifications.type, type)));
const badges = (userId: string, badgeId: string) =>
  t.db.select().from(userBadges).where(and(eq(userBadges.userId, userId), eq(userBadges.badgeId, badgeId)));
const questionRow = async (id: string) => (await t.db.select().from(qaQuestions).where(eq(qaQuestions.id, id)))[0];
const PII = "You can text me at 425-555-0123 if that helps.";

describe("visibility", () => {
  it("keeps a pending question with its author and moderators only", async () => {
    const asker = await createTestUser(t.db);
    const other = await createTestUser(t.db);
    const guest = await createTestUser(t.db, { role: "guest" });
    const leader = await createTestUser(t.db, { role: "leader" });
    await setTestSetting(t.db, "premoderation", true);
    const question = await ask(asker);
    expect(question.status).toBe("pending");

    expect((await listQuestions(asker, params())).questions.map((q) => q.id)).toEqual([question.id]);
    expect((await listQuestions(leader, params())).total).toBe(1);
    expect((await listQuestions(other, params())).total).toBe(0);
    expect((await listQuestions(guest, params())).total).toBe(0);
    expect(await getQuestion(asker, question.id)).toMatchObject({ status: "pending", isOwn: true, canAnswer: false });
    expect(await getQuestion(leader, question.id)).not.toBeNull();
    expect(await getQuestion(other, question.id)).toBeNull();
    expect(await getQuestion(guest, question.id)).toBeNull();
    await expect(reply(other, question.id)).rejects.toThrow("isn't available");
    await expect(reply(leader, question.id)).rejects.toThrow("approves this question");

    await setContentStatus(leader, "qa_question", question.id, "published", undefined, { ...sources, db: t.db });
    expect(await getQuestion(other, question.id)).toMatchObject({ status: "published", canAnswer: true });
    expect((await getQuestion(guest, question.id))?.canAnswer).toBe(false);
  });

  it("shows other members only published answers and counts only those", async () => {
    const asker = await createTestUser(t.db);
    const helper = await createTestUser(t.db);
    const leader = await createTestUser(t.db, { role: "leader" });
    const question = await ask(asker);
    await setTestSetting(t.db, "premoderation", true);
    const answer = await reply(helper, question.id);
    expect(answer.status).toBe("pending");

    expect((await getQuestion(asker, question.id))?.answers).toHaveLength(0);
    expect((await getQuestion(helper, question.id))?.answers.map((a) => a.status)).toEqual(["pending"]);
    expect((await getQuestion(leader, question.id))?.answers).toHaveLength(1);
    expect((await questionRow(question.id)).answerCount).toBe(0);
    expect((await listQuestions(asker, params({ filter: "unanswered" }))).total).toBe(1);

    await setContentStatus(leader, "qa_answer", answer.id, "published", undefined, { ...sources, db: t.db });
    expect((await getQuestion(asker, question.id))?.answers).toHaveLength(1);
    expect((await questionRow(question.id)).answerCount).toBe(1);
    expect((await listQuestions(asker, params({ filter: "answered" }))).total).toBe(1);
  });

  it("never shows a hidden accepted answer as accepted, and restores it when republished", async () => {
    const asker = await createTestUser(t.db);
    const helper = await createTestUser(t.db);
    const admin = await createTestUser(t.db, { role: "admin" });
    const question = await ask(asker);
    const answer = await reply(helper, question.id);
    await setAcceptedAnswer(asker, { questionId: question.id, answerId: answer.id });
    expect((await listQuestions(asker, params())).questions[0].hasAcceptedAnswer).toBe(true);

    await setContentStatus(admin, "qa_answer", answer.id, "hidden", "Off topic", { ...sources, db: t.db });
    expect((await getQuestion(asker, question.id))?.answers).toHaveLength(0);
    expect((await listQuestions(asker, params())).questions[0]).toMatchObject({ hasAcceptedAnswer: false, answerCount: 0 });
    const adminView = await getQuestion(admin, question.id);
    expect(adminView?.answers[0]).toMatchObject({ status: "hidden", isAccepted: false });
    expect((await getQuestion(helper, question.id))?.answers[0]).toMatchObject({ status: "hidden", isOwn: true });

    await setContentStatus(admin, "qa_answer", answer.id, "published", undefined, { ...sources, db: t.db });
    expect((await getQuestion(asker, question.id))?.answers[0].isAccepted).toBe(true);
  });

  it("sorts answers accepted first, then most helpful, then oldest", async () => {
    const asker = await createTestUser(t.db);
    const first = await createTestUser(t.db);
    const second = await createTestUser(t.db);
    const third = await createTestUser(t.db);
    const voter = await createTestUser(t.db);
    const question = await ask(asker);
    const a1 = await reply(first, question.id);
    const a2 = await reply(second, question.id);
    const a3 = await reply(third, question.id);
    await setHelpful(voter, { answerId: a2.id, helpful: true });
    await setHelpful(asker, { answerId: a2.id, helpful: true });
    await setHelpful(voter, { answerId: a3.id, helpful: true });
    expect((await getQuestion(asker, question.id))?.answers.map((a) => a.id)).toEqual([a2.id, a3.id, a1.id]);
    await setAcceptedAnswer(asker, { questionId: question.id, answerId: a1.id });
    const view = await getQuestion(voter, question.id);
    expect(view?.answers.map((a) => [a.id, a.helpfulCount, a.viewerFoundHelpful])).toEqual([
      [a1.id, 0, false], [a2.id, 2, true], [a3.id, 1, true],
    ]);
    expect(view?.answers[0].isAccepted).toBe(true);
  });
});

describe("permissions", () => {
  it("gates asking, answering and voting for guests, consent-pending and banned accounts", async () => {
    const asker = await createTestUser(t.db);
    const helper = await createTestUser(t.db);
    const question = await ask(asker);
    const answer = await reply(helper, question.id);
    for (const options of [{ role: "guest" as const }, { consentStatus: "pending" as const }, { banned: true }, { mustChangePassword: true }]) {
      const actor = await createTestUser(t.db, options);
      await expect(ask(actor)).rejects.toThrow();
      await expect(reply(actor, question.id)).rejects.toThrow();
      await expect(setHelpful(actor, { answerId: answer.id, helpful: true })).rejects.toThrow();
    }
    const pending = await createTestUser(t.db, { consentStatus: "pending" });
    await expect(ask(pending)).rejects.toThrow("parent's permission");
    expect(await t.db.select().from(qaQuestions)).toHaveLength(1);
    expect(await t.db.select().from(qaAnswers)).toHaveLength(1);
    expect(await t.db.select().from(qaVotes)).toHaveLength(0);
  });

  it("re-checks the account so a stale session can't post after consent is revoked", async () => {
    const asker = await createTestUser(t.db);
    const question = await ask(asker);
    await t.db.update(user).set({ consentStatus: "pending" }).where(eq(user.id, asker.id));
    await expect(updateQuestion(asker, { id: question.id, title: "A brand new question title?", tags: ["club"], askAdvisor: false })).rejects.toThrow("parent's permission");
    await expect(reply(asker, question.id)).rejects.toThrow("parent's permission");
    expect(await deleteQuestion(asker, question.id)).toEqual({ removed: "hard" });
  });

  it("never lets members mark their own answer as helpful, and keeps one mark per member", async () => {
    const asker = await createTestUser(t.db);
    const helper = await createTestUser(t.db);
    const question = await ask(asker);
    const answer = await reply(helper, question.id);
    await expect(setHelpful(helper, { answerId: answer.id, helpful: true })).rejects.toThrow("your own answer");
    expect(await setHelpful(asker, { answerId: answer.id, helpful: true })).toMatchObject({ helpful: true, count: 1 });
    expect(await setHelpful(asker, { answerId: answer.id, helpful: true })).toMatchObject({ helpful: true, count: 1 });
    expect((await getQuestion(asker, question.id))?.answers[0]).toMatchObject({ helpfulCount: 1, viewerFoundHelpful: true, canVote: true });
    expect((await getQuestion(helper, question.id))?.answers[0]).toMatchObject({ helpfulCount: 1, viewerFoundHelpful: false, canVote: false });
    expect(await setHelpful(asker, { answerId: answer.id, helpful: false })).toMatchObject({ helpful: false, count: 0 });
  });

  it("only lets authors edit or delete their own questions and answers", async () => {
    const asker = await createTestUser(t.db);
    const helper = await createTestUser(t.db);
    const leader = await createTestUser(t.db, { role: "leader" });
    const question = await ask(asker);
    const answer = await reply(helper, question.id);
    const edit = { id: question.id, title: "Something else entirely here?", body: "", tags: ["other"], askAdvisor: false };
    for (const stranger of [helper, leader]) {
      await expect(updateQuestion(stranger, edit)).rejects.toThrow("isn't available");
      await expect(deleteQuestion(stranger, question.id)).rejects.toThrow("isn't available");
      expect(await getQuestionForEdit(stranger, question.id)).toBeNull();
    }
    for (const stranger of [asker, leader]) {
      await expect(updateAnswer(stranger, { id: answer.id, body: "Rewritten by someone else." })).rejects.toThrow("isn't available");
      await expect(deleteAnswer(stranger, answer.id)).rejects.toThrow("isn't available");
    }
    expect(await getQuestionForEdit(asker, question.id)).toMatchObject({ id: question.id, tags: ["writing"] });
  });

  it("tells authors what the safety filter noticed, so that they can take it out", async () => {
    const member = await createTestUser(t.db);
    const { id } = await ask(member, { body: PII });
    expect((await getQuestion(member, id))?.flags).toContain("phone");
    expect(await getQuestion(await createTestUser(t.db), id)).toBeNull();
  });

  it("returns real authors to the queue and stops student leaders from moderating their own posts", async () => {
    const leader = await createTestUser(t.db, { role: "leader" });
    const otherLeader = await createTestUser(t.db, { role: "leader" });
    const member = await createTestUser(t.db);
    const admin = await createTestUser(t.db, { role: "admin" });
    const flagged = await ask(leader, { body: PII });
    expect(flagged.status).toBe("pending");
    const questionSource = moderationSources.find((source) => source.type === "qa_question")!;
    expect((await questionSource.getItem(flagged.id))?.authorId).toBe(leader.id);
    expect((await questionSource.getItem(flagged.id))?.flags).toContain("phone");

    expect(await listQueue(leader, sources)).toHaveLength(0);
    expect(await listQueue(otherLeader, sources)).toHaveLength(1);
    await expect(setContentStatus(leader, "qa_question", flagged.id, "published", undefined, sources)).rejects.toThrow("own");
    await expect(questionSource.setStatus(flagged.id, "published", leader.id)).rejects.toThrow("own");
    await expect(questionSource.setStatus(flagged.id, "published", member.id)).rejects.toThrow("moderators");
    expect((await questionRow(flagged.id)).status).toBe("pending");

    const published = await ask(member);
    const leaderAnswer = await reply(leader, published.id, { body: `${PII} Good luck!` });
    expect(leaderAnswer.status).toBe("pending");
    expect((await getQuestion(leader, published.id))?.answers[0].canModerate).toBe(false);
    expect((await getQuestion(otherLeader, published.id))?.answers[0].canModerate).toBe(true);
    await expect(setContentStatus(leader, "qa_answer", leaderAnswer.id, "published", undefined, sources)).rejects.toThrow("own");

    await setContentStatus(admin, "qa_question", flagged.id, "published", "Phone number is fine here", { ...sources, db: t.db });
    const audit = await t.db.select().from(auditLog).where(eq(auditLog.action, "content.status_changed"));
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ actorId: admin.id, targetType: "qa_question", targetId: flagged.id });
  });
});

describe("accepting answers", () => {
  it("lets the asker accept one published answer at a time and unaccept it", async () => {
    const asker = await createTestUser(t.db);
    const first = await createTestUser(t.db);
    const second = await createTestUser(t.db);
    const question = await ask(asker);
    const a1 = await reply(first, question.id);
    const a2 = await reply(second, question.id);
    await setAcceptedAnswer(asker, { questionId: question.id, answerId: a1.id });
    expect((await questionRow(question.id)).acceptedAnswerId).toBe(a1.id);
    expect(await setAcceptedAnswer(asker, { questionId: question.id, answerId: a1.id })).toMatchObject({ changed: false });
    await setAcceptedAnswer(asker, { questionId: question.id, answerId: a2.id });
    expect((await getQuestion(asker, question.id))?.answers.filter((a) => a.isAccepted).map((a) => a.id)).toEqual([a2.id]);
    await setAcceptedAnswer(asker, { questionId: question.id, answerId: null });
    expect((await questionRow(question.id)).acceptedAnswerId).toBeNull();

    await setTestSetting(t.db, "premoderation", true);
    const pending = await reply(first, question.id, { body: "A pending answer that isn't approved yet." });
    await expect(setAcceptedAnswer(asker, { questionId: question.id, answerId: pending.id })).rejects.toThrow("isn't available");
    await expect(setAcceptedAnswer(first, { questionId: question.id, answerId: a2.id })).rejects.toThrow("Only the member who asked");
  });

  it("lets moderators step in, but never accept or unaccept their own answer", async () => {
    const asker = await createTestUser(t.db);
    const helper = await createTestUser(t.db);
    const leader = await createTestUser(t.db, { role: "leader" });
    const question = await ask(asker);
    const helperAnswer = await reply(helper, question.id);
    const leaderAnswer = await reply(leader, question.id, { body: "Here is what our club leaders usually suggest." });
    await expect(setAcceptedAnswer(leader, { questionId: question.id, answerId: leaderAnswer.id })).rejects.toThrow("your own answer");
    await setAcceptedAnswer(leader, { questionId: question.id, answerId: helperAnswer.id });
    expect(await t.db.select().from(auditLog).where(eq(auditLog.action, "qa.answer_accepted"))).toHaveLength(1);
    await setAcceptedAnswer(asker, { questionId: question.id, answerId: leaderAnswer.id });
    await expect(setAcceptedAnswer(leader, { questionId: question.id, answerId: null })).rejects.toThrow("only the member who asked");
    expect((await getQuestion(leader, question.id))?.answers.find((a) => a.id === leaderAnswer.id)?.canAccept).toBe(false);
    expect((await getQuestion(asker, question.id))?.answers.every((a) => a.canAccept)).toBe(true);
  });

  it("rewards and notifies the answerer once, and never for answering your own question", async () => {
    const asker = await createTestUser(t.db);
    const helper = await createTestUser(t.db);
    const question = await ask(asker);
    const answer = await reply(helper, question.id);
    for (const answerId of [answer.id, null, answer.id]) await setAcceptedAnswer(asker, { questionId: question.id, answerId });
    expect(await xpRows(helper.id, "qa_answer_accepted")).toHaveLength(1);
    expect(await badges(helper.id, "helpful-answer")).toHaveLength(1);
    expect(await notes(helper.id, "qa_accepted")).toHaveLength(1);

    const ownAnswer = await reply(asker, question.id, { body: "Update: I figured it out by outlining first." });
    await setAcceptedAnswer(asker, { questionId: question.id, answerId: ownAnswer.id });
    expect(await xpRows(asker.id, "qa_answer_accepted")).toHaveLength(0);
    expect(await xpRows(asker.id, "qa_answer")).toHaveLength(0);
    expect(await badges(asker.id, "helpful-answer")).toHaveLength(0);
    expect(await notes(asker.id, "qa_accepted")).toHaveLength(0);
    expect(await notes(asker.id, "qa_answer")).toHaveLength(1);
  });
});

describe("rewards", () => {
  it("rewards a question once, when it is first published", async () => {
    const asker = await createTestUser(t.db);
    const leader = await createTestUser(t.db, { role: "leader" });
    await setTestSetting(t.db, "premoderation", true);
    const question = await ask(asker);
    expect(await xpRows(asker.id, "qa_question")).toHaveLength(0);
    expect(await badges(asker.id, "first-question")).toHaveLength(0);
    await setContentStatus(leader, "qa_question", question.id, "published", undefined, { ...sources, db: t.db });
    await setContentStatus(leader, "qa_question", question.id, "hidden", undefined, { ...sources, db: t.db });
    await setContentStatus(leader, "qa_question", question.id, "published", undefined, { ...sources, db: t.db });
    const edited = await updateQuestion(asker, { id: question.id, title: "How do I start a strong persuasive essay?", body: "", tags: ["writing"], askAdvisor: false });
    expect(edited.status).toBe("pending");
    await setContentStatus(leader, "qa_question", question.id, "published", undefined, { ...sources, db: t.db });
    expect(await xpRows(asker.id, "qa_question")).toHaveLength(1);
    expect(await badges(asker.id, "first-question")).toHaveLength(1);
  });

  it("rewards each answer once and keeps retagging from re-queueing an approved question", async () => {
    const asker = await createTestUser(t.db);
    const helper = await createTestUser(t.db);
    const question = await ask(asker);
    const answer = await reply(helper, question.id);
    await updateAnswer(helper, { id: answer.id, body: "Start with a surprising fact, a question, or a short story." });
    expect(await xpRows(helper.id, "qa_answer")).toHaveLength(1);
    await setTestSetting(t.db, "premoderation", true);
    expect((await updateQuestion(asker, { id: question.id, title: "How do I start a persuasive essay?", body: "I never know how to begin.", tags: ["writing", "speaking"], askAdvisor: false })).status).toBe("published");
    expect((await updateAnswer(helper, { id: answer.id, body: "Start with a fact or a story, then state your claim." })).status).toBe("pending");
    expect((await questionRow(question.id)).answerCount).toBe(0);
  });

  it("makes retried submissions idempotent", async () => {
    const asker = await createTestUser(t.db);
    const helper = await createTestUser(t.db);
    const id = crypto.randomUUID();
    const first = await ask(asker, { id });
    expect(await ask(asker, { id })).toEqual(first);
    await expect(ask(helper, { id })).rejects.toThrow("isn't available");
    const answerId = crypto.randomUUID();
    const answer = await reply(helper, first.id, { id: answerId });
    expect(await reply(helper, first.id, { id: answerId })).toEqual(answer);
    expect(await t.db.select().from(qaQuestions)).toHaveLength(1);
    expect(await t.db.select().from(qaAnswers)).toHaveLength(1);
    expect(await xpRows(helper.id, "qa_answer")).toHaveLength(1);
  });
});

describe("notifications", () => {
  it("notifies every admin once when a member asks the advisor", async () => {
    const asker = await createTestUser(t.db);
    const advisor = await createTestUser(t.db, { role: "admin" });
    const coAdvisor = await createTestUser(t.db, { role: "admin" });
    const leader = await createTestUser(t.db, { role: "leader" });
    const question = await ask(asker, { askAdvisor: true });
    for (const askAdvisor of [false, true]) {
      await updateQuestion(asker, { id: question.id, title: "How do I start a persuasive essay?", body: "I never know how to begin.", tags: ["writing"], askAdvisor });
    }
    expect(await notes(advisor.id, "qa_advisor")).toHaveLength(1);
    expect(await notes(coAdvisor.id, "qa_advisor")).toHaveLength(1);
    expect(await notes(leader.id, "qa_advisor")).toHaveLength(0);
    expect(await notes(asker.id, "qa_advisor")).toHaveLength(0);

    await ask(advisor, { askAdvisor: true, title: "Should we add a debate night this spring?" });
    expect(await notes(advisor.id, "qa_advisor")).toHaveLength(1);
    expect(await notes(coAdvisor.id, "qa_advisor")).toHaveLength(2);
    await ask(asker, { askAdvisor: false, title: "Where can I find the meeting agenda?" });
    expect(await notes(coAdvisor.id, "qa_advisor")).toHaveLength(2);
  });

  it("tells the asker when an answer is published, never the person acting", async () => {
    const asker = await createTestUser(t.db);
    const helper = await createTestUser(t.db);
    const leader = await createTestUser(t.db, { role: "leader" });
    const question = await ask(asker);
    await reply(helper, question.id);
    expect(await notes(asker.id, "qa_answer")).toHaveLength(1);
    await reply(asker, question.id, { body: "Thanks! I'll try a story opening." });
    expect(await notes(asker.id, "qa_answer")).toHaveLength(1);

    await setTestSetting(t.db, "premoderation", true);
    const pending = await reply(leader, question.id, { body: `${PII} Happy to help.` });
    expect(await notes(asker.id, "qa_answer")).toHaveLength(1);
    const admin = await createTestUser(t.db, { role: "admin" });
    await setContentStatus(admin, "qa_answer", pending.id, "published", undefined, { ...sources, db: t.db });
    const answerNotes = await notes(asker.id, "qa_answer");
    expect(answerNotes).toHaveLength(2);
    expect(answerNotes.every((note) => note.href?.startsWith(`/qa/${question.id}#answer-`))).toBe(true);
    expect(await notes(helper.id, "qa_answer")).toHaveLength(0);
  });
});

describe("lists and filters", () => {
  it("filters by unanswered, answered, mine, topic and literal search text", async () => {
    const viewer = await createTestUser(t.db);
    const other = await createTestUser(t.db);
    const answered = await ask(other, { title: "Is 100% effort needed for every speech?", tags: ["speaking"] });
    await ask(other, { title: "Is 1000 words too long for an essay?", tags: ["writing"] });
    const mine = await ask(viewer, { title: "Who decides the city budget in Bellevue?", tags: ["civics", "club"] });
    await reply(viewer, answered.id);

    const all = await listQuestions(viewer, params());
    expect(all.counts).toEqual({ all: 3, unanswered: 2, answered: 1, mine: 1 });
    expect(all.questions[0].id).toBe(answered.id);
    expect((await listQuestions(viewer, params({ filter: "unanswered" }))).questions).toHaveLength(2);
    expect((await listQuestions(viewer, params({ filter: "answered" }))).questions.map((q) => q.id)).toEqual([answered.id]);
    expect((await listQuestions(viewer, params({ filter: "mine" }))).questions.map((q) => q.id)).toEqual([mine.id]);
    expect((await listQuestions(viewer, params({ tag: "club" }))).questions.map((q) => q.id)).toEqual([mine.id]);
    expect((await listQuestions(viewer, params({ q: "100%" }))).questions.map((q) => q.id)).toEqual([answered.id]);
    expect((await listQuestions(viewer, params({ q: "never know" }))).total).toBe(3);
    expect((await listQuestions(viewer, params({ q: "budget", filter: "unanswered" }))).counts).toMatchObject({ all: 1, unanswered: 1 });
    expect((await listQuestions(viewer, params({ page: 99 }))).page).toBe(1);
  });

  it("suggests unanswered questions from other members for the hub", async () => {
    const viewer = await createTestUser(t.db);
    const other = await createTestUser(t.db);
    const open = await ask(other, { title: "What should I bring to my first meeting?", tags: ["club"] });
    const answered = await ask(other);
    await reply(viewer, answered.id);
    await ask(viewer, { title: "My own unanswered question here?" });
    await setTestSetting(t.db, "premoderation", true);
    await ask(other, { title: "A pending question nobody can see yet?" });
    const help = await listQuestionsToHelp(viewer);
    expect(help.questions.map((q) => q.id)).toEqual([open.id]);
    expect(help.total).toBe(1);
  });
});

describe("deleting", () => {
  it("removes a question in place when classmates answered, and deletes it fully otherwise", async () => {
    const asker = await createTestUser(t.db);
    const helper = await createTestUser(t.db);
    const answeredQuestion = await ask(asker);
    const answer = await reply(helper, answeredQuestion.id);
    await setAcceptedAnswer(asker, { questionId: answeredQuestion.id, answerId: answer.id });
    expect(await deleteQuestion(asker, answeredQuestion.id)).toEqual({ removed: "soft" });
    const removed = await getQuestion(helper, answeredQuestion.id);
    expect(removed).toMatchObject({ removed: true, title: "", body: "", tags: [], canAnswer: false, canChooseAnswer: false });
    expect(removed?.answers.map((a) => a.id)).toEqual([answer.id]);
    expect((await listQuestions(helper, params())).total).toBe(0);
    await expect(deleteQuestion(asker, answeredQuestion.id)).rejects.toThrow("isn't available");
    expect((await moderationSources[0].getItem(answeredQuestion.id))?.title).toBe("Removed by the author");

    await deleteAnswer(helper, answer.id);
    expect(await questionRow(answeredQuestion.id)).toBeUndefined();

    const lonely = await ask(asker, { title: "A question nobody answered yet?" });
    await reply(asker, lonely.id, { body: "Adding more context to my own question." });
    expect(await deleteQuestion(asker, lonely.id)).toEqual({ removed: "hard" });
    expect(await t.db.select().from(qaQuestions)).toHaveLength(0);
    expect(await t.db.select().from(qaAnswers)).toHaveLength(0);
  });

  it("clears acceptance and the count when an accepted answer is deleted", async () => {
    const asker = await createTestUser(t.db);
    const helper = await createTestUser(t.db);
    const voter = await createTestUser(t.db);
    const question = await ask(asker);
    const answer = await reply(helper, question.id);
    await setHelpful(voter, { answerId: answer.id, helpful: true });
    await setAcceptedAnswer(asker, { questionId: question.id, answerId: answer.id });
    await deleteAnswer(helper, answer.id);
    expect(await questionRow(question.id)).toMatchObject({ acceptedAnswerId: null, answerCount: 0 });
    expect(await t.db.select().from(qaVotes)).toHaveLength(0);
    expect(await xpRows(helper.id, "qa_answer_accepted")).toHaveLength(1);
  });
});

describe("seed", () => {
  it("re-counts answers after an account deletion removes them", async () => {
    const asker = await createTestUser(t.db);
    const helper = await createTestUser(t.db);
    const question = await ask(asker);
    await reply(helper, question.id);
    await t.db.delete(user).where(eq(user.id, helper.id));
    expect((await questionRow(question.id)).answerCount).toBe(1);
    expect(await healAnswerCounts(t.db)).toBe(1);
    expect((await questionRow(question.id)).answerCount).toBe(0);
    expect(await healAnswerCounts(t.db)).toBe(0);
  });

  it("adds the development demo once, with an accepted answer", async () => {
    const member = await createTestUser(t.db);
    const leader = await createTestUser(t.db, { role: "leader" });
    const admin = await createTestUser(t.db, { role: "admin" });
    const context = { db: t.db, env: "development" as const, adminId: admin.id, demo: { memberId: member.id, leaderId: leader.id }, log: () => {} };
    await seed(context);
    await seed(context);
    const [question] = await t.db.select().from(qaQuestions);
    expect(await t.db.select().from(qaQuestions)).toHaveLength(1);
    const view = await getQuestion(member, question.id);
    expect(view).toMatchObject({ isOwn: true, status: "published" });
    expect(view?.answers).toHaveLength(1);
    expect(view?.answers[0]).toMatchObject({ isAccepted: true, author: { id: leader.id } });
    await seed({ ...context, env: "production", demo: {} });
    expect(await t.db.select().from(qaQuestions)).toHaveLength(1);
  });
});
