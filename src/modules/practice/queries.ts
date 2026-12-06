import "server-only";
import { and, asc, desc, eq, getTableColumns, ilike, isNotNull, sql, type SQL } from "drizzle-orm";
import { db as defaultDb, type Database } from "@/db";
import { UserFacingError } from "@/lib/actions";
import { can } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/types";
import { clubDayKey } from "@/lib/time";
import { dailyQuizIndex, toPublicQuestion } from "./grading";
import { practiceAttempts, practiceDailyChallenges, practiceDailyCompletions, practiceQuestions, practiceQuizzes } from "./schema";
import type { DailyChallengeStatus, HostQuiz, PracticeAttemptView, PracticeSummary, QuizCategory, QuizSummary } from "./types";

async function summaries(where: SQL | undefined, database: Database = defaultDb) {
  return database.select({
    id: practiceQuizzes.id,
    slug: practiceQuizzes.slug,
    title: practiceQuizzes.title,
    description: practiceQuizzes.description,
    category: practiceQuizzes.category,
    difficulty: practiceQuizzes.difficulty,
    emoji: practiceQuizzes.emoji,
    published: practiceQuizzes.published,
    questionCount: sql<number>`count(${practiceQuestions.id})::int`,
  }).from(practiceQuizzes)
    .leftJoin(practiceQuestions, eq(practiceQuestions.quizId, practiceQuizzes.id))
    .where(where)
    .groupBy(practiceQuizzes.id)
    .orderBy(asc(practiceQuizzes.title), asc(practiceQuizzes.id));
}

export async function listQuizzes(
  viewer: SessionUser,
  filters: { category?: QuizCategory; query?: string } = {},
): Promise<QuizSummary[]> {
  if (!can(viewer, "learn.use")) throw new UserFacingError("Sign in with an active account to practice.");
  const conditions: SQL[] = [eq(practiceQuizzes.published, true)];
  if (filters.category) conditions.push(eq(practiceQuizzes.category, filters.category));
  if (filters.query?.trim()) conditions.push(ilike(practiceQuizzes.title, `%${filters.query.trim().slice(0, 100)}%`));
  return summaries(and(...conditions));
}

export async function getQuizSummary(viewer: SessionUser, slug: string): Promise<QuizSummary | null> {
  if (!can(viewer, "learn.use")) throw new UserFacingError("Sign in with an active account to practice.");
  const rows = await summaries(and(eq(practiceQuizzes.published, true), eq(practiceQuizzes.slug, slug)));
  return rows[0] ?? null;
}

export async function listEditorQuizzes(viewer: SessionUser): Promise<(QuizSummary & { published: boolean })[]> {
  if (!can(viewer, "quizzes.manage")) throw new UserFacingError("Only quiz editors can manage the question bank.");
  return summaries(undefined);
}

/** Internal snapshot read; callers must authorize before requesting answer keys. */
export async function getStoredQuiz(
  quizId: string,
  options: { db?: Database; publishedOnly?: boolean } = {},
): Promise<(HostQuiz & { published: boolean }) | null> {
  const database = options.db ?? defaultDb;
  const rows = await database.select({
    quiz: getTableColumns(practiceQuizzes),
    question: getTableColumns(practiceQuestions),
  }).from(practiceQuizzes)
    .leftJoin(practiceQuestions, eq(practiceQuestions.quizId, practiceQuizzes.id))
    .where(and(
      eq(practiceQuizzes.id, quizId),
      options.publishedOnly === false ? undefined : eq(practiceQuizzes.published, true),
    ))
    .orderBy(asc(practiceQuestions.position));
  const first = rows[0];
  if (!first) return null;
  return {
    id: first.quiz.id,
    slug: first.quiz.slug,
    title: first.quiz.title,
    description: first.quiz.description,
    category: first.quiz.category,
    difficulty: first.quiz.difficulty,
    emoji: first.quiz.emoji,
    published: first.quiz.published,
    questions: rows.flatMap(({ question }) => question ? [{ ...question.content, id: question.id }] : []),
  };
}

export async function getQuizForEditor(viewer: SessionUser, quizId: string) {
  if (!can(viewer, "quizzes.manage")) throw new UserFacingError("Only quiz editors can manage the question bank.");
  return getStoredQuiz(quizId, { publishedOnly: false });
}

export async function listHostQuizzes(viewer: SessionUser): Promise<QuizSummary[]> {
  if (!can(viewer, "live.host")) throw new UserFacingError("Only a club host can choose a live quiz.");
  return listQuizzes(viewer);
}

export async function getQuizForHost(viewer: SessionUser, quizId: string): Promise<HostQuiz | null> {
  if (!can(viewer, "live.host")) throw new UserFacingError("Only a club host can open a live quiz.");
  return getStoredQuiz(quizId);
}

/** Freeze each club day's selection so publishing another quiz cannot change today's challenge. */
export async function ensureDailyChallenge(now: Date = new Date(), database: Database = defaultDb) {
  const dayKey = clubDayKey(now);
  const [existing] = await database.select().from(practiceDailyChallenges)
    .where(eq(practiceDailyChallenges.dayKey, dayKey)).limit(1);
  if (existing) return { dayKey, quizId: existing.quizId };
  const choices = await database.select({ id: practiceQuizzes.id }).from(practiceQuizzes)
    .where(eq(practiceQuizzes.published, true)).orderBy(asc(practiceQuizzes.slug));
  if (choices.length === 0) return { dayKey, quizId: null };
  await database.insert(practiceDailyChallenges).values({
    dayKey,
    quizId: choices[dailyQuizIndex(dayKey, choices.length)].id,
  }).onConflictDoNothing();
  const [selected] = await database.select().from(practiceDailyChallenges)
    .where(eq(practiceDailyChallenges.dayKey, dayKey)).limit(1);
  if (!selected) throw new Error("The daily challenge was not persisted.");
  return { dayKey, quizId: selected.quizId };
}

/** Private dashboard data: callers pass the authenticated member's own ID. */
export async function getDailyChallengeStatus(userId: string, now: Date = new Date()): Promise<DailyChallengeStatus> {
  const daily = await ensureDailyChallenge(now);
  const [completed] = await defaultDb.select({ attemptId: practiceDailyCompletions.attemptId })
    .from(practiceDailyCompletions)
    .where(and(eq(practiceDailyCompletions.userId, userId), eq(practiceDailyCompletions.dayKey, daily.dayKey))).limit(1);
  const quiz = daily.quizId
    ? (await summaries(and(eq(practiceQuizzes.id, daily.quizId), eq(practiceQuizzes.published, true))))[0] ?? null
    : null;
  return { dayKey: daily.dayKey, quiz, completed: !!completed, attemptId: completed?.attemptId ?? null };
}

export function presentAttempt(row: typeof practiceAttempts.$inferSelect, dailyCompleted: boolean): PracticeAttemptView {
  return {
    id: row.id,
    quizId: row.quizId,
    quizSlug: row.quizSlug,
    title: row.title,
    mode: row.mode,
    dayKey: row.dayKey,
    questions: row.questions.map(toPublicQuestion),
    feedback: row.answers.map((submitted) => {
      const question = row.questions.find((item) => item.id === submitted.questionId);
      if (!question) throw new Error("A saved answer has no corresponding question snapshot.");
      return { ...submitted, expected: question.answer, explanation: question.explanation, source: question.source };
    }),
    startedAt: row.startedAt.toISOString(),
    completedAt: row.completedAt?.toISOString() ?? null,
    correct: row.correct,
    total: row.total,
    rewardXp: row.rewardXp,
    rewardCoins: row.rewardCoins,
    dailyCompleted,
  };
}

export async function getAttempt(viewer: SessionUser, attemptId: string): Promise<PracticeAttemptView | null> {
  if (!can(viewer, "learn.use")) throw new UserFacingError("Sign in with an active account to practice.");
  const [row] = await defaultDb.select().from(practiceAttempts)
    .where(and(eq(practiceAttempts.id, attemptId), eq(practiceAttempts.userId, viewer.id))).limit(1);
  if (!row) return null;
  if (!row.completedAt) {
    if (!row.quizId) return null;
    const [quiz] = await defaultDb.select({ id: practiceQuizzes.id }).from(practiceQuizzes)
      .where(and(eq(practiceQuizzes.id, row.quizId), eq(practiceQuizzes.published, true))).limit(1);
    if (!quiz) return null;
  }
  const [daily] = await defaultDb.select({ attemptId: practiceDailyCompletions.attemptId })
    .from(practiceDailyCompletions).where(eq(practiceDailyCompletions.attemptId, row.id)).limit(1);
  return presentAttempt(row, !!daily);
}

export async function getAttemptHistory(viewer: SessionUser, requestedPage = 1) {
  if (!can(viewer, "learn.use")) throw new UserFacingError("Sign in with an active account to practice.");
  if (!Number.isInteger(requestedPage) || requestedPage < 1) throw new UserFacingError("Choose a valid history page.");
  const where = and(eq(practiceAttempts.userId, viewer.id), isNotNull(practiceAttempts.completedAt));
  const [count] = await defaultDb.select({ total: sql<number>`count(*)::int` }).from(practiceAttempts).where(where);
  const total = count.total;
  const pages = Math.max(1, Math.ceil(total / 20));
  const page = Math.min(requestedPage, pages);
  const attempts = await defaultDb.select({
    id: practiceAttempts.id,
    title: practiceAttempts.title,
    correct: practiceAttempts.correct,
    total: practiceAttempts.total,
    completedAt: practiceAttempts.completedAt,
    mode: practiceAttempts.mode,
    rewardXp: practiceAttempts.rewardXp,
  }).from(practiceAttempts).where(where)
    .orderBy(desc(practiceAttempts.completedAt), desc(practiceAttempts.id)).limit(20).offset((page - 1) * 20);
  return { attempts, total, page, pages };
}

/** Private dashboard aggregates, never a leaderboard. */
export async function getPracticeSummary(userId: string): Promise<PracticeSummary> {
  const [attempts] = await defaultDb.select({
    attemptsCompleted: sql<number>`count(*)::int`,
    quizzesCompleted: sql<number>`count(distinct ${practiceAttempts.quizSlug})::int`,
    correct: sql<number>`coalesce(sum(${practiceAttempts.correct}), 0)::int`,
    total: sql<number>`coalesce(sum(${practiceAttempts.total}), 0)::int`,
  }).from(practiceAttempts).where(and(eq(practiceAttempts.userId, userId), isNotNull(practiceAttempts.completedAt)));
  const [daily] = await defaultDb.select({ total: sql<number>`count(*)::int` }).from(practiceDailyCompletions)
    .where(eq(practiceDailyCompletions.userId, userId));
  return { ...attempts, dailyChallengesCompleted: daily.total };
}
