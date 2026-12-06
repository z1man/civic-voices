import "server-only";
import { asc, count, eq } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";
import type { ModerationItem, ModerationSource } from "@/lib/moderation/types";
import { moderateSpeechFeedback, moderateSpeechLog } from "./mutations";
import { speechFeedback, speechFeedbackRequests, speechLogs } from "./schema";

function safeLimit(limit = 50) {
  return Number.isFinite(limit) ? Math.min(Math.max(Math.floor(limit), 1), 500) : 50;
}

async function logItems(id?: string, limit?: number): Promise<ModerationItem[]> {
  const rows = await db.select({
    id: speechLogs.id, title: speechLogs.title, excerpt: speechLogs.reflection,
    authorId: speechLogs.speakerId, authorName: user.name, createdAt: speechLogs.createdAt,
    status: speechLogs.status, flags: speechLogs.flags,
  }).from(speechLogs).innerJoin(user, eq(user.id, speechLogs.speakerId))
    .where(id ? eq(speechLogs.id, id) : eq(speechLogs.status, "pending"))
    .orderBy(asc(speechLogs.createdAt)).limit(id ? 1 : safeLimit(limit));
  return rows.map((row) => ({ ...row, excerpt: row.excerpt.slice(0, 500), type: "speech_log", href: `/speech/log/${row.id}` }));
}

async function feedbackItems(id?: string, limit?: number): Promise<ModerationItem[]> {
  const rows = await db.select({
    id: speechFeedback.id, authorId: speechFeedback.authorId, authorName: user.name,
    createdAt: speechFeedback.createdAt, status: speechFeedback.status, flags: speechFeedback.flags,
    glow: speechFeedback.glow, grow: speechFeedback.grow, example: speechFeedback.example,
    logId: speechFeedbackRequests.logId,
  }).from(speechFeedback)
    .innerJoin(speechFeedbackRequests, eq(speechFeedbackRequests.id, speechFeedback.requestId))
    .innerJoin(user, eq(user.id, speechFeedback.authorId))
    .where(id ? eq(speechFeedback.id, id) : eq(speechFeedback.status, "pending"))
    .orderBy(asc(speechFeedback.createdAt)).limit(id ? 1 : safeLimit(limit));
  return rows.map(({ glow, grow, example, logId, ...row }) => ({
    ...row, type: "speech_feedback", title: "Private speech feedback",
    excerpt: `Glow: ${glow}\nGrow: ${grow}\nExample: ${example}`.slice(0, 500),
    href: `/speech/log/${logId}#feedback-${row.id}`,
  }));
}

/** Trusted, server-only adapters consumed by the authorized shared moderation queue. */
export const moderationSources: ModerationSource[] = [
  {
    type: "speech_log", label: "Private speech logs",
    listPending: (limit) => logItems(undefined, limit),
    countPending: async () => {
      const [row] = await db.select({ value: count() }).from(speechLogs).where(eq(speechLogs.status, "pending"));
      return row.value;
    },
    getItem: async (id) => (await logItems(id))[0] ?? null,
    setStatus: moderateSpeechLog,
  },
  {
    type: "speech_feedback", label: "Private speech feedback",
    listPending: (limit) => feedbackItems(undefined, limit),
    countPending: async () => {
      const [row] = await db.select({ value: count() }).from(speechFeedback).where(eq(speechFeedback.status, "pending"));
      return row.value;
    },
    getItem: async (id) => (await feedbackItems(id))[0] ?? null,
    setStatus: moderateSpeechFeedback,
  },
];
