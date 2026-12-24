import "server-only";
import { and, asc, count, desc, eq, getTableColumns, inArray, isNull, ne, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";
import { can, rolesWith } from "@/lib/auth/permissions";
import { toSessionUser } from "@/lib/auth/session-user";
import type { SessionUser } from "@/lib/auth/types";
import { accountColumns, activeAccount, canModerateSpeech, feedbackHasWords } from "./access";
import { speechFeedback, speechFeedbackRequests, speechLogs } from "./schema";
import { speechIdSchema } from "./validation";

export type SpeechLog = typeof speechLogs.$inferSelect;
export type SpeechFeedback = typeof speechFeedback.$inferSelect;
export type ReviewerOption = { id: string; displayName: string; username: string };
export type FeedbackView = SpeechFeedback & { authorName: string; authorUsername: string };
export type SpeechLogDetail = SpeechLog & { speakerName: string; speakerUsername: string };

export async function listSpeechLogs(viewer: SessionUser, page = 1): Promise<{ logs: SpeechLog[]; totalPages: number }> {
  const actor = await activeAccount(viewer.id);
  if (!actor) return { logs: [], totalPages: 0 };
  const where = eq(speechLogs.speakerId, actor.id);
  const [total] = await db.select({ value: count() }).from(speechLogs).where(where);
  const totalPages = Math.ceil(total.value / 12);
  const safePage = Number.isSafeInteger(page) ? Math.min(Math.max(1, page), Math.max(1, totalPages)) : 1;
  const logs = await db.select().from(speechLogs).where(where)
    .orderBy(desc(speechLogs.spokenAt), desc(speechLogs.createdAt), desc(speechLogs.id)).limit(12).offset((safePage - 1) * 12);
  return { logs, totalPages };
}

/** Publication is not public sharing: an active, explicit invitation is required as well. */
export async function getSpeechLog(viewer: SessionUser, id: string): Promise<SpeechLogDetail | null> {
  if (!speechIdSchema.safeParse(id).success) return null;
  const actor = await activeAccount(viewer.id);
  if (!actor) return null;
  const [log] = await db.select({
    ...getTableColumns(speechLogs), speakerName: user.name, speakerUsername: user.username,
  }).from(speechLogs).innerJoin(user, eq(user.id, speechLogs.speakerId)).where(eq(speechLogs.id, id)).limit(1);
  if (!log) return null;
  if (log.speakerId === actor.id || can(actor, "content.moderate")) return log;
  if (log.status !== "published" || !can(actor, "content.post")) return null;
  const [request] = await db.select({ id: speechFeedbackRequests.id }).from(speechFeedbackRequests).where(and(
    eq(speechFeedbackRequests.logId, id), eq(speechFeedbackRequests.reviewerId, actor.id), isNull(speechFeedbackRequests.revokedAt),
  )).limit(1);
  return request ? log : null;
}

/** A speaker reads approved feedback, also when they are a student leader: held feedback about them is for someone else. */
export async function listSpeechFeedback(viewer: SessionUser, logId: string): Promise<FeedbackView[]> {
  const actor = await activeAccount(viewer.id);
  if (!actor || !await getSpeechLog(actor, logId)) return [];
  const [log] = await db.select({ speakerId: speechLogs.speakerId }).from(speechLogs).where(eq(speechLogs.id, logId));
  const visibility = canModerateSpeech(actor, log.speakerId) ? undefined : or(
    eq(speechFeedback.authorId, actor.id),
    log.speakerId === actor.id ? eq(speechFeedback.status, "published") : undefined,
  );
  return db.select({
    ...getTableColumns(speechFeedback), authorName: user.name, authorUsername: user.username,
  }).from(speechFeedback)
    .innerJoin(speechFeedbackRequests, eq(speechFeedbackRequests.id, speechFeedback.requestId))
    .innerJoin(user, eq(user.id, speechFeedback.authorId))
    .where(and(eq(speechFeedbackRequests.logId, logId), feedbackHasWords, visibility))
    .orderBy(desc(speechFeedback.createdAt));
}

/** Only the speaker sees who they invited; invitation metadata does not leak pending feedback. */
export async function listSpeechRequests(viewer: SessionUser, logId: string) {
  const actor = await activeAccount(viewer.id);
  if (!actor) return [];
  const log = await getSpeechLog(actor, logId);
  if (!log || log.speakerId !== actor.id) return [];
  return db.select({
    id: speechFeedbackRequests.id, reviewerId: speechFeedbackRequests.reviewerId,
    reviewerName: user.name, reviewerUsername: user.username, revokedAt: speechFeedbackRequests.revokedAt,
  }).from(speechFeedbackRequests).innerJoin(user, eq(user.id, speechFeedbackRequests.reviewerId))
    .where(eq(speechFeedbackRequests.logId, logId)).orderBy(asc(speechFeedbackRequests.createdAt));
}
export type SpeechRequest = Awaited<ReturnType<typeof listSpeechRequests>>[number];

export async function getReviewRequest(viewer: SessionUser, logId: string) {
  const actor = await activeAccount(viewer.id);
  if (!actor || !can(actor, "content.post")) return null;
  const log = await getSpeechLog(actor, logId);
  if (!log || log.speakerId === actor.id || log.status !== "published") return null;
  const [request] = await db.select({ id: speechFeedbackRequests.id }).from(speechFeedbackRequests)
    .where(and(eq(speechFeedbackRequests.logId, logId), eq(speechFeedbackRequests.reviewerId, actor.id), isNull(speechFeedbackRequests.revokedAt))).limit(1);
  return request ?? null;
}

export async function listEligibleReviewers(viewer: SessionUser, logId: string): Promise<ReviewerOption[]> {
  const actor = await activeAccount(viewer.id);
  if (!actor || !can(actor, "content.post")) return [];
  const log = await getSpeechLog(actor, logId);
  if (!log || log.speakerId !== actor.id || log.status !== "published") return [];
  const accounts = await db.select(accountColumns).from(user).where(and(
    ne(user.id, actor.id), inArray(user.role, [...rolesWith("content.post")]),
    ne(user.consentStatus, "pending"), eq(user.mustChangePassword, false),
    or(eq(user.banned, false), sql`${user.banExpires} <= now()`),
  )).orderBy(asc(user.name), asc(user.username));
  return accounts.filter((row) => can(toSessionUser(row), "content.post"))
    .map((row) => ({ id: row.id, displayName: row.name, username: row.username }));
}

/** No club feed: this inbox contains only the viewer's own active requests on published logs. */
export async function listReviewInvitations(viewer: SessionUser) {
  const actor = await activeAccount(viewer.id);
  if (!actor || !can(actor, "content.post")) return [];
  return db.select({
    id: speechFeedbackRequests.id, logId: speechLogs.id, title: speechLogs.title,
    speechTypeId: speechLogs.speechTypeId, spokenAt: speechLogs.spokenAt, status: speechLogs.status,
    speakerName: user.name, speakerUsername: user.username, feedbackStatus: speechFeedback.status,
  }).from(speechFeedbackRequests)
    .innerJoin(speechLogs, eq(speechLogs.id, speechFeedbackRequests.logId))
    .innerJoin(user, eq(user.id, speechLogs.speakerId))
    .leftJoin(speechFeedback, and(eq(speechFeedback.requestId, speechFeedbackRequests.id), feedbackHasWords))
    .where(and(eq(speechFeedbackRequests.reviewerId, actor.id), isNull(speechFeedbackRequests.revokedAt), eq(speechLogs.status, "published")))
    .orderBy(desc(speechFeedbackRequests.updatedAt)).limit(100);
}
export type ReviewInvitation = Awaited<ReturnType<typeof listReviewInvitations>>[number];

export type SpeechSummary = {
  totalSpeeches: number;
  totalDurationSec: number;
  publishedFeedbackReceived: number;
  openFeedbackRequests: number;
  latestSpeech: { id: string; title: string; spokenAt: Date } | null;
};

/**
 * Private hub contract. Server-only callers must pass the authenticated user's own ID,
 * never a URL/form value. No speech progress is exposed through a public route or leaderboard.
 */
export async function getSpeechSummary(userId: string): Promise<SpeechSummary> {
  const actor = await activeAccount(userId);
  if (!actor) return { totalSpeeches: 0, totalDurationSec: 0, publishedFeedbackReceived: 0, openFeedbackRequests: 0, latestSpeech: null };
  const [[total], [received], [requests], [latestSpeech]] = await Promise.all([
    db.select({ totalSpeeches: count(), totalDurationSec: sql<number>`coalesce(sum(${speechLogs.durationSec}), 0)::int` })
      .from(speechLogs).where(eq(speechLogs.speakerId, userId)),
    db.select({ value: count() }).from(speechFeedback)
      .innerJoin(speechFeedbackRequests, eq(speechFeedbackRequests.id, speechFeedback.requestId))
      .innerJoin(speechLogs, eq(speechLogs.id, speechFeedbackRequests.logId))
      .where(and(eq(speechLogs.speakerId, userId), eq(speechFeedback.status, "published"))),
    db.select({ value: count() }).from(speechFeedbackRequests)
      .innerJoin(speechLogs, eq(speechLogs.id, speechFeedbackRequests.logId))
      .leftJoin(speechFeedback, and(eq(speechFeedback.requestId, speechFeedbackRequests.id), feedbackHasWords))
      .where(and(eq(speechFeedbackRequests.reviewerId, userId), isNull(speechFeedbackRequests.revokedAt),
        eq(speechLogs.status, "published"), isNull(speechFeedback.id))),
    db.select({ id: speechLogs.id, title: speechLogs.title, spokenAt: speechLogs.spokenAt })
      .from(speechLogs).where(eq(speechLogs.speakerId, userId)).orderBy(desc(speechLogs.spokenAt), desc(speechLogs.createdAt)).limit(1),
  ]);
  return {
    ...total, totalDurationSec: Number(total.totalDurationSec), publishedFeedbackReceived: received.value,
    openFeedbackRequests: can(actor, "content.post") ? requests.value : 0, latestSpeech: latestSpeech ?? null,
  };
}
