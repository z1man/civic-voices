import "server-only";
import { and, count, eq, isNotNull, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, type Database } from "@/db";
import { UserFacingError } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { can } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/types";
import { awardBadge } from "@/lib/badges";
import { award, REWARDS } from "@/lib/economy";
import { screenContent } from "@/lib/moderation";
import { CONTENT_STATUSES, statusAfterEdit, type ContentStatus } from "@/lib/moderation/types";
import { assertSameVersion, contentVersion } from "@/lib/moderation/version";
import { notify } from "@/lib/notifications";
import { clubDateTime, clubDayKey } from "@/lib/time";
import { countDraftsReviewed } from "../writing/mutations";
import { activeAccount, assertSpeechModerator, feedbackHasWords, requireSpeechActor } from "./access";
import { CRITERION_IDS, type RubricRatings } from "./content";
import { speechFeedback, speechFeedbackRequests, speechLogs } from "./schema";
import { feedbackInputSchema, logInputSchema, requestIdSchema, requestInputSchema, speechIdSchema } from "./validation";

const unavailable = () => new UserFacingError("That speech or feedback request isn't available to you.");

function validated<S extends z.ZodType>(schema: S, input: unknown): z.infer<S> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new UserFacingError(parsed.error.issues[0]?.message ?? "Please check the form.");
  return parsed.data;
}

async function lockedLog(database: Database, id: string) {
  const [log] = await database.select().from(speechLogs).where(eq(speechLogs.id, id)).for("update");
  if (!log) throw unavailable();
  return log;
}

async function ownedLog(database: Database, id: string, actor: SessionUser) {
  const log = await lockedLog(database, id);
  if (log.speakerId !== actor.id) throw unavailable();
  return log;
}

async function rewardLog(database: Database, log: typeof speechLogs.$inferSelect) {
  if (log.status !== "published" || log.rewardedAt) return;
  await award(log.speakerId, REWARDS.speech_logged, "speech_logged", { db: database, refType: "speech_log", refId: log.id, once: true });
  await database.update(speechLogs).set({ rewardedAt: new Date() }).where(eq(speechLogs.id, log.id));
  await awardBadge(log.speakerId, "first-speech", { db: database });
  const [total] = await database.select({ value: count() }).from(speechLogs)
    .where(and(eq(speechLogs.speakerId, log.speakerId), isNotNull(speechLogs.rewardedAt)));
  if (total.value >= 5) await awardBadge(log.speakerId, "speeches-5", { db: database });
}

async function rewardFeedback(database: Database, feedback: typeof speechFeedback.$inferSelect) {
  if (feedback.status !== "published") return;
  const [request] = await database.select().from(speechFeedbackRequests).where(eq(speechFeedbackRequests.id, feedback.requestId)).for("update");
  if (!request || request.rewardedAt) return;
  await award(feedback.authorId, REWARDS.feedback_given, "feedback_given", {
    db: database, refType: "speech_feedback_request", refId: request.id, once: true,
  });
  await database.update(speechFeedbackRequests).set({ rewardedAt: new Date() }).where(eq(speechFeedbackRequests.id, request.id));
  const [total] = await database.select({ value: count() }).from(speechFeedbackRequests)
    .where(and(eq(speechFeedbackRequests.reviewerId, feedback.authorId), isNotNull(speechFeedbackRequests.rewardedAt)));
  // Feedback in the Writing Lab counts toward the same badge.
  const drafts = await countDraftsReviewed(feedback.authorId, database);
  if (total.value + drafts >= 5) await awardBadge(feedback.authorId, "feedback-giver", { db: database });
}

async function notifyFeedback(database: Database, logId: string) {
  const [log] = await database.select({ speakerId: speechLogs.speakerId }).from(speechLogs).where(eq(speechLogs.id, logId));
  if (log) await notify(log.speakerId, {
    type: "speech_feedback", title: "Kind feedback is ready",
    body: "Open your private speech log to read a review.", href: `/speech/log/${logId}`, emoji: "speech-balloon",
  }, { db: database });
}

export async function createSpeechLog(viewer: SessionUser, input: unknown) {
  const data = validated(logInputSchema, input);
  if (data.spokenOn > clubDayKey()) throw new UserFacingError("Log a speech from today or an earlier date.");
  return db.transaction(async (tx) => {
    const actor = await requireSpeechActor(viewer, tx, true);
    const screening = await screenContent(actor, `${data.title}\n${data.reflection}`, { db: tx });
    const [inserted] = await tx.insert(speechLogs).values({
      id: data.id, speakerId: actor.id, title: data.title, speechTypeId: data.speechTypeId,
      spokenAt: clubDateTime(data.spokenOn, "12:00"), durationSec: data.durationSec, reflection: data.reflection, ...screening,
    }).onConflictDoNothing({ target: speechLogs.id }).returning();
    if (!inserted) {
      const existing = await ownedLog(tx, data.id, actor);
      return { id: existing.id, status: existing.status };
    }
    await rewardLog(tx, inserted);
    await audit(actor.id, "speech.log_created", { targetType: "speech_log", targetId: inserted.id, meta: { status: inserted.status } }, { db: tx });
    return { id: inserted.id, status: inserted.status };
  });
}

export async function updateSpeechLog(viewer: SessionUser, input: unknown) {
  const data = validated(logInputSchema, input);
  if (data.spokenOn > clubDayKey()) throw new UserFacingError("Log a speech from today or an earlier date.");
  return db.transaction(async (tx) => {
    const actor = await requireSpeechActor(viewer, tx, true);
    const previous = await ownedLog(tx, data.id, actor);
    const screening = await screenContent(actor, `${data.title}\n${data.reflection}`, { db: tx });
    const [updated] = await tx.update(speechLogs).set({
      title: data.title, speechTypeId: data.speechTypeId, spokenAt: clubDateTime(data.spokenOn, "12:00"),
      durationSec: data.durationSec, reflection: data.reflection, ...screening,
      status: statusAfterEdit(previous.status, screening.status), updatedAt: new Date(),
    }).where(eq(speechLogs.id, data.id)).returning();
    await rewardLog(tx, updated);
    await audit(actor.id, "speech.log_updated", { targetType: "speech_log", targetId: data.id, meta: { status: updated.status } }, { db: tx });
    return { id: updated.id, status: updated.status };
  });
}

export async function deleteSpeechLog(viewer: SessionUser, input: unknown): Promise<void> {
  const id = validated(speechIdSchema, input);
  await db.transaction(async (tx) => {
    const actor = await requireSpeechActor(viewer, tx);
    await ownedLog(tx, id, actor);
    await tx.delete(speechLogs).where(eq(speechLogs.id, id));
    await audit(actor.id, "speech.log_deleted", { targetType: "speech_log", targetId: id }, { db: tx });
  });
}

export async function requestSpeechFeedback(viewer: SessionUser, input: unknown) {
  const data = validated(requestInputSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireSpeechActor(viewer, tx, true);
    const log = await ownedLog(tx, data.logId, actor);
    if (log.status !== "published") throw new UserFacingError("Your speech needs approval before you can invite reviewers.");
    if (actor.id === data.reviewerId) throw new UserFacingError("Choose someone else to review your speech.");
    const reviewer = await activeAccount(data.reviewerId, tx);
    if (!reviewer || !can(reviewer, "content.post")) throw new UserFacingError("Choose an active member who has permission to post.");
    const [existing] = await tx.select().from(speechFeedbackRequests)
      .where(and(eq(speechFeedbackRequests.logId, log.id), eq(speechFeedbackRequests.reviewerId, reviewer.id)));
    if (existing && !existing.revokedAt) return { id: existing.id };
    const [total] = await tx.select({ value: count() }).from(speechFeedbackRequests)
      .where(and(eq(speechFeedbackRequests.logId, log.id), isNull(speechFeedbackRequests.revokedAt)));
    if (total.value >= 5) throw new UserFacingError("Invite up to five reviewers at a time. Revoke an invitation before adding another.");
    const [request] = existing
      ? await tx.update(speechFeedbackRequests).set({ revokedAt: null, updatedAt: new Date() }).where(eq(speechFeedbackRequests.id, existing.id)).returning()
      : await tx.insert(speechFeedbackRequests).values({ logId: log.id, reviewerId: reviewer.id }).returning();
    await notify(reviewer.id, {
      type: "speech_request", title: "A speaker invited your feedback",
      body: "A private speech is ready for a thoughtful glow, grow, and example.",
      href: `/speech/log/${log.id}`, emoji: "microphone",
    }, { db: tx });
    await audit(actor.id, "speech.reviewer_invited", {
      targetType: "speech_log", targetId: log.id, meta: { requestId: request.id, reviewerId: reviewer.id },
    }, { db: tx });
    return { id: request.id };
  });
}

export async function revokeSpeechFeedbackRequest(viewer: SessionUser, input: unknown): Promise<void> {
  const data = validated(requestIdSchema, input);
  await db.transaction(async (tx) => {
    const actor = await requireSpeechActor(viewer, tx);
    await ownedLog(tx, data.logId, actor);
    const [request] = await tx.update(speechFeedbackRequests).set({ revokedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(speechFeedbackRequests.id, data.requestId), eq(speechFeedbackRequests.logId, data.logId))).returning();
    if (!request) throw unavailable();
    await audit(actor.id, "speech.reviewer_revoked", { targetType: "speech_log", targetId: data.logId, meta: { requestId: request.id } }, { db: tx });
  });
}

export async function saveSpeechFeedback(viewer: SessionUser, input: unknown) {
  const data = validated(feedbackInputSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireSpeechActor(viewer, tx, true);
    const log = await lockedLog(tx, data.logId);
    if (log.speakerId === actor.id) throw new UserFacingError("Your reflection belongs in the log. A different member must give the rubric feedback.");
    if (log.status !== "published") throw unavailable();
    const [request] = await tx.select().from(speechFeedbackRequests).where(and(
      eq(speechFeedbackRequests.logId, log.id), eq(speechFeedbackRequests.reviewerId, actor.id), isNull(speechFeedbackRequests.revokedAt),
    )).for("update");
    if (!request) throw unavailable();
    const [existing] = await tx.select().from(speechFeedback).where(eq(speechFeedback.requestId, request.id));
    if (existing && existing.authorId !== actor.id) throw unavailable();
    if (existing && existing.glow === data.glow && existing.grow === data.grow && existing.example === data.example
      && CRITERION_IDS.every((id) => existing.ratings[id] === data.ratings[id])) {
      return { id: existing.id, status: existing.status };
    }
    const screening = await screenContent(actor, `${data.glow}\n${data.grow}\n${data.example}`, { db: tx });
    const values = {
      ratings: data.ratings, glow: data.glow, grow: data.grow, example: data.example, ...screening,
      status: statusAfterEdit(existing?.status, screening.status),
    };
    const now = new Date();
    const deleted = existing?.glow === "";
    const [feedback] = existing
      ? await tx.update(speechFeedback).set({ ...values, updatedAt: now, ...(deleted && { createdAt: now }) }).where(eq(speechFeedback.id, existing.id)).returning()
      : await tx.insert(speechFeedback).values({ requestId: request.id, authorId: actor.id, ...values }).returning();
    await rewardFeedback(tx, feedback);
    if (feedback.status === "published" && (!existing || existing.status !== "published")) await notifyFeedback(tx, log.id);
    await audit(actor.id, existing && !deleted ? "speech.feedback_updated" : "speech.feedback_created", {
      targetType: "speech_feedback", targetId: feedback.id, meta: { status: feedback.status },
    }, { db: tx });
    return { id: feedback.id, status: feedback.status };
  });
}

/**
 * Reviewers can always take their own words back. Feedback that wasn't approved leaves an empty, hidden row: otherwise
 * deleting it and sending it again would bring it to the speaker without a moderator.
 */
export async function deleteSpeechFeedback(viewer: SessionUser, input: unknown): Promise<{ logId: string }> {
  const id = validated(speechIdSchema, input);
  return db.transaction(async (tx) => {
    const actor = await requireSpeechActor(viewer, tx);
    const [context] = await tx.select({ logId: speechFeedbackRequests.logId }).from(speechFeedback)
      .innerJoin(speechFeedbackRequests, eq(speechFeedbackRequests.id, speechFeedback.requestId))
      .where(and(eq(speechFeedback.id, id), eq(speechFeedback.authorId, actor.id), feedbackHasWords));
    if (!context) throw unavailable();
    await lockedLog(tx, context.logId);
    const mine = eq(speechFeedback.id, id);
    const [current] = await tx.select({ status: speechFeedback.status }).from(speechFeedback).where(mine).for("update");
    if (current?.status === "published") await tx.delete(speechFeedback).where(mine);
    else await tx.update(speechFeedback).set({ glow: "", grow: "", example: "", ratings: {} as RubricRatings, flags: [], status: "hidden", updatedAt: new Date() }).where(mine);
    await audit(actor.id, "speech.feedback_deleted", { targetType: "speech_feedback", targetId: id }, { db: tx });
    return context;
  });
}

/** Queue adapters recheck the current actor, including the no-self-moderation rule. */
export async function moderateSpeechLog(id: string, status: ContentStatus, actorId: string, _note?: string, expectedVersion?: string): Promise<void> {
  validated(speechIdSchema, id);
  validated(z.enum(CONTENT_STATUSES), status);
  await db.transaction(async (tx) => {
    const actor = await requireSpeechActor({ id: actorId }, tx);
    const log = await lockedLog(tx, id);
    assertSpeechModerator(actor, log.speakerId);
    assertSameVersion(expectedVersion, contentVersion(log.title, log.reflection));
    await tx.update(speechLogs).set({ status, updatedAt: new Date() }).where(eq(speechLogs.id, id));
    await rewardLog(tx, { ...log, status });
    await audit(actor.id, "speech.log_moderated", { targetType: "speech_log", targetId: id, meta: { from: log.status, to: status } }, { db: tx });
  });
}

/** Leaders decide neither about their own feedback nor about feedback on their own speech. */
export async function moderateSpeechFeedback(id: string, status: ContentStatus, actorId: string, _note?: string, expectedVersion?: string): Promise<void> {
  validated(speechIdSchema, id);
  validated(z.enum(CONTENT_STATUSES), status);
  await db.transaction(async (tx) => {
    const actor = await requireSpeechActor({ id: actorId }, tx);
    const [context] = await tx.select({ logId: speechFeedbackRequests.logId }).from(speechFeedback)
      .innerJoin(speechFeedbackRequests, eq(speechFeedbackRequests.id, speechFeedback.requestId)).where(eq(speechFeedback.id, id));
    if (!context) throw unavailable();
    const log = await lockedLog(tx, context.logId);
    const [feedback] = await tx.select().from(speechFeedback).where(eq(speechFeedback.id, id)).for("update");
    if (!feedback || feedback.glow === "") throw unavailable();
    assertSpeechModerator(actor, feedback.authorId);
    assertSpeechModerator(actor, log.speakerId);
    assertSameVersion(expectedVersion, contentVersion(feedback.glow, feedback.grow, feedback.example));
    await tx.update(speechFeedback).set({ status, updatedAt: new Date() }).where(eq(speechFeedback.id, id));
    await rewardFeedback(tx, { ...feedback, status });
    if (status === "published" && feedback.status !== "published") await notifyFeedback(tx, context.logId);
    await audit(actor.id, "speech.feedback_moderated", { targetType: "speech_feedback", targetId: id, meta: { from: feedback.status, to: status } }, { db: tx });
  });
}
