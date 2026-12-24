import "server-only";
import { and, asc, count, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";
import type { ModerationItem, ModerationSource } from "@/lib/moderation/types";
import { contentVersion } from "@/lib/moderation/version";
import { QA_ANSWER_TYPE, QA_QUESTION_TYPE } from "./constants";
import { setAnswerStatus, setQuestionStatus } from "./mutations";
import { qaAnswers, qaQuestions } from "./schema";

function safeLimit(limit = 50): number {
  return Number.isFinite(limit) ? Math.min(Math.max(Math.floor(limit), 1), 500) : 50;
}

const REMOVED = "Removed by the author";

async function questionItems(id?: string, limit?: number): Promise<ModerationItem[]> {
  const rows = await db.select({
    id: qaQuestions.id, title: qaQuestions.title, body: qaQuestions.body, authorId: qaQuestions.authorId,
    authorName: user.name, createdAt: qaQuestions.createdAt, status: qaQuestions.status, flags: qaQuestions.flags,
    deletedAt: qaQuestions.deletedAt,
  }).from(qaQuestions).innerJoin(user, eq(user.id, qaQuestions.authorId))
    .where(id ? eq(qaQuestions.id, id) : and(eq(qaQuestions.status, "pending"), isNull(qaQuestions.deletedAt)))
    .orderBy(asc(qaQuestions.createdAt))
    .limit(id ? 1 : safeLimit(limit));
  return rows.map(({ body, deletedAt, ...row }) => ({
    ...row,
    type: QA_QUESTION_TYPE,
    title: deletedAt ? REMOVED : row.title,
    excerpt: deletedAt ? "" : body.slice(0, 500),
    fullText: deletedAt ? undefined : body,
    version: contentVersion(row.title, body),
    href: `/qa/${row.id}`,
  }));
}

async function answerItems(id?: string, limit?: number): Promise<ModerationItem[]> {
  const rows = await db.select({
    id: qaAnswers.id, body: qaAnswers.body, authorId: qaAnswers.authorId, authorName: user.name,
    createdAt: qaAnswers.createdAt, status: qaAnswers.status, flags: qaAnswers.flags,
    questionId: qaAnswers.questionId, questionTitle: qaQuestions.title, questionDeletedAt: qaQuestions.deletedAt,
  }).from(qaAnswers)
    .innerJoin(qaQuestions, eq(qaQuestions.id, qaAnswers.questionId))
    .innerJoin(user, eq(user.id, qaAnswers.authorId))
    .where(id ? eq(qaAnswers.id, id) : eq(qaAnswers.status, "pending"))
    .orderBy(asc(qaAnswers.createdAt))
    .limit(id ? 1 : safeLimit(limit));
  return rows.map(({ body, questionId, questionTitle, questionDeletedAt, ...row }) => ({
    ...row,
    type: QA_ANSWER_TYPE,
    title: questionDeletedAt ? "Answer to a question its author removed" : `Answer to “${questionTitle}”`,
    excerpt: body.slice(0, 500),
    fullText: body,
    version: contentVersion(body),
    href: `/qa/${questionId}#answer-${row.id}`,
  }));
}

/**
 * Q&A content in the shared moderation queue and reports (always with the real author id).
 * Registered in `src/modules/moderation-sources.ts`.
 */
export const moderationSources: ModerationSource[] = [
  {
    type: QA_QUESTION_TYPE,
    label: "Q&A questions",
    listPending: (limit) => questionItems(undefined, limit),
    countPending: async () => {
      const [row] = await db.select({ value: count() }).from(qaQuestions)
        .where(and(eq(qaQuestions.status, "pending"), isNull(qaQuestions.deletedAt)));
      return Number(row?.value ?? 0);
    },
    getItem: async (id) => (await questionItems(id))[0] ?? null,
    setStatus: setQuestionStatus,
  },
  {
    type: QA_ANSWER_TYPE,
    label: "Q&A answers",
    listPending: (limit) => answerItems(undefined, limit),
    countPending: async () => {
      const [row] = await db.select({ value: count() }).from(qaAnswers).where(eq(qaAnswers.status, "pending"));
      return Number(row?.value ?? 0);
    },
    getItem: async (id) => (await answerItems(id))[0] ?? null,
    setStatus: setAnswerStatus,
  },
];
