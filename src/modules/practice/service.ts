import "server-only";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db as defaultDb, type Database } from "@/db";
import { isUniqueViolation } from "@/db/errors";
import { user } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { can } from "@/lib/auth/permissions";
import type { Permission, SessionUser } from "@/lib/auth/types";
import { awardBadge } from "@/lib/badges";
import { award, quizCompleteXp, REWARDS } from "@/lib/economy";
import { assertCanPost, checkText } from "@/lib/moderation";
import { clubDayKey } from "@/lib/time";
import { gradeQuestion, validateAnswer } from "./grading";
import { ensureDailyChallenge, getStoredQuiz, presentAttempt } from "./queries";
import { practiceAttempts, practiceDailyCompletions, practiceQuestions, practiceQuizzes } from "./schema";
import type { PracticeAttemptView, QuizAnswer, SubmittedAnswer } from "./types";
import type { QuizDefinition } from "./validation";

type ServiceOptions = { db?: Database; now?: Date };

async function currentActor(viewer: SessionUser, database: Database, permission: Permission) {
  const [account] = await database.select({
    id: user.id,
    role: user.role,
    banned: user.banned,
    consentStatus: user.consentStatus,
    mustChangePassword: user.mustChangePassword,
  }).from(user).where(eq(user.id, viewer.id)).limit(1);
  if (!account || !can(account, permission)) throw new UserFacingError("Your account cannot do that right now.");
  if (account.mustChangePassword) throw new UserFacingError("Change your temporary password before continuing.");
  return account;
}

export async function startAttempt(
  viewer: SessionUser,
  input: { quizId?: string; mode?: "practice" | "daily" },
  options: ServiceOptions = {},
): Promise<{ attemptId: string }> {
  const database = options.db ?? defaultDb;
  await currentActor(viewer, database, "learn.use");
  const now = options.now ?? new Date();
  const dayKey = clubDayKey(now);
  const mode = input.mode ?? "practice";
  return database.transaction(async (tx) => {
    let quizId = input.quizId;
    if (mode === "daily") {
      const [completed] = await tx.select({ attemptId: practiceDailyCompletions.attemptId })
        .from(practiceDailyCompletions)
        .where(and(eq(practiceDailyCompletions.userId, viewer.id), eq(practiceDailyCompletions.dayKey, dayKey))).limit(1);
      if (completed) return { attemptId: completed.attemptId };
      const daily = await ensureDailyChallenge(now, tx);
      if (!daily.quizId) throw new UserFacingError("There is no daily challenge ready yet.");
      if (quizId && quizId !== daily.quizId) throw new UserFacingError("Refresh the daily challenge before starting.");
      quizId = daily.quizId;
    }
    if (!quizId) throw new UserFacingError("Choose a quiz to begin.");
    const quiz = await getStoredQuiz(quizId, { db: tx });
    if (!quiz || quiz.questions.length === 0) throw new UserFacingError("That quiz is not available right now.");
    const active = and(
      eq(practiceAttempts.userId, viewer.id),
      eq(practiceAttempts.quizId, quizId),
      eq(practiceAttempts.mode, mode),
      eq(practiceAttempts.dayKey, dayKey),
      isNull(practiceAttempts.completedAt),
    );
    const [existing] = await tx.select({ id: practiceAttempts.id }).from(practiceAttempts).where(active).limit(1);
    if (existing) return { attemptId: existing.id };
    const [created] = await tx.insert(practiceAttempts).values({
      userId: viewer.id,
      quizId,
      quizSlug: quiz.slug,
      title: quiz.title,
      mode,
      dayKey,
      questions: quiz.questions,
      total: quiz.questions.length,
      startedAt: now,
    }).onConflictDoNothing().returning({ id: practiceAttempts.id });
    if (created) return { attemptId: created.id };
    const [concurrent] = await tx.select({ id: practiceAttempts.id }).from(practiceAttempts).where(active).limit(1);
    if (!concurrent) throw new UserFacingError("Your practice run just changed. Please try starting again.");
    return { attemptId: concurrent.id };
  });
}

export async function answerQuestion(
  viewer: SessionUser,
  input: { attemptId: string; questionId: string; answer: QuizAnswer },
  options: ServiceOptions = {},
): Promise<PracticeAttemptView> {
  const database = options.db ?? defaultDb;
  await currentActor(viewer, database, "learn.use");
  const now = options.now ?? new Date();
  return database.transaction(async (tx) => {
    const [attempt] = await tx.select().from(practiceAttempts)
      .where(and(eq(practiceAttempts.id, input.attemptId), eq(practiceAttempts.userId, viewer.id))).for("update");
    if (!attempt) throw new UserFacingError("That practice run is not available.");
    if (!attempt.completedAt) {
      const [available] = attempt.quizId
        ? await tx.select({ id: practiceQuizzes.id }).from(practiceQuizzes)
          .where(and(eq(practiceQuizzes.id, attempt.quizId), eq(practiceQuizzes.published, true))).limit(1)
        : [];
      if (!available) throw new UserFacingError("This quiz is no longer available. Choose another from the library.");
    }
    const question = attempt.questions.find((item) => item.id === input.questionId);
    if (!question) throw new UserFacingError("Choose a question from this practice run.");
    const answer = validateAnswer(question, input.answer);
    const previous = attempt.answers.find((item) => item.questionId === question.id);
    if (previous) {
      if (JSON.stringify(previous.answer) !== JSON.stringify(answer)) {
        throw new UserFacingError("That answer is already saved. Start a new practice run to try a different answer.");
      }
      const [daily] = await tx.select({ attemptId: practiceDailyCompletions.attemptId }).from(practiceDailyCompletions)
        .where(eq(practiceDailyCompletions.attemptId, attempt.id)).limit(1);
      return presentAttempt(attempt, !!daily);
    }
    if (attempt.completedAt) throw new UserFacingError("This practice run is already complete.");
    if (attempt.questions[attempt.answers.length]?.id !== question.id) {
      throw new UserFacingError("Answer the current question before moving to the next one.");
    }
    const answers: SubmittedAnswer[] = [...attempt.answers, {
      questionId: question.id,
      answer,
      correct: gradeQuestion(question, answer),
      answeredAt: now.toISOString(),
    }];
    const correct = answers.filter((item) => item.correct).length;
    const complete = answers.length === attempt.total;
    let rewardXp = 0;
    let rewardCoins = 0;
    let dailyCompleted = false;
    if (complete) {
      const reference = { db: tx, refType: "practice_attempt", refId: attempt.id, once: true, now };
      const result = await award(viewer.id, {
        xp: quizCompleteXp(correct, attempt.total),
        coins: REWARDS.quiz_complete.coins,
      }, "quiz_complete", reference);
      rewardXp += result.xp;
      rewardCoins += result.coins;
      await awardBadge(viewer.id, "first-quiz", { db: tx });
      if (correct === attempt.total) {
        const perfect = await award(viewer.id, REWARDS.quiz_perfect, "quiz_perfect", reference);
        rewardXp += perfect.xp;
        rewardCoins += perfect.coins;
        await awardBadge(viewer.id, "perfect-quiz", { db: tx });
      }
      if (attempt.mode === "daily" && attempt.dayKey === clubDayKey(now)) {
        const [credit] = await tx.insert(practiceDailyCompletions).values({
          userId: viewer.id,
          dayKey: attempt.dayKey,
          attemptId: attempt.id,
          completedAt: now,
        }).onConflictDoNothing().returning({ attemptId: practiceDailyCompletions.attemptId });
        dailyCompleted = !!credit;
        if (credit) {
          const daily = await award(viewer.id, REWARDS.daily_challenge, "daily_challenge", {
            db: tx, once: true, refType: "practice_day", refId: attempt.dayKey, now,
          });
          rewardXp += daily.xp;
          rewardCoins += daily.coins;
          const [days] = await tx.select({ total: sql<number>`count(*)::int` }).from(practiceDailyCompletions)
            .where(eq(practiceDailyCompletions.userId, viewer.id));
          if (days.total >= 7) await awardBadge(viewer.id, "daily-challenge-7", { db: tx });
        }
      }
    }
    const [saved] = await tx.update(practiceAttempts).set({
      answers,
      correct,
      completedAt: complete ? now : null,
      rewardXp,
      rewardCoins,
    }).where(eq(practiceAttempts.id, attempt.id)).returning();
    if (!saved) throw new Error("The practice answer was not persisted.");
    return presentAttempt(saved, dailyCompleted);
  });
}

export async function saveQuiz(
  viewer: SessionUser,
  definition: QuizDefinition,
  options: ServiceOptions = {},
): Promise<{ id: string; slug: string }> {
  const database = options.db ?? defaultDb;
  const actor = await currentActor(viewer, database, "quizzes.manage");
  assertCanPost(actor);
  const screening = checkText([
    definition.title,
    definition.description,
    ...definition.questions.flatMap((question) => [
      question.prompt,
      question.explanation,
      ...question.choices.map((choice) => choice.text),
      typeof question.answer === "string" ? question.answer : "",
      ...question.acceptable,
      question.source ?? "",
    ]),
  ].join("\n"));
  if (!screening.ok) throw new UserFacingError("Remove personal contact details or flagged language before saving this quiz.");
  try {
    return await database.transaction(async (tx) => {
      const values = {
        slug: definition.slug,
        title: definition.title,
        description: definition.description,
        category: definition.category,
        difficulty: definition.difficulty,
        emoji: definition.emoji,
        published: definition.published,
        updatedAt: options.now ?? new Date(),
      };
      let quizId: string;
      if (definition.id) {
        const [existing] = await tx.select({ id: practiceQuizzes.id }).from(practiceQuizzes)
          .where(eq(practiceQuizzes.id, definition.id)).for("update");
        if (!existing) throw new UserFacingError("That quiz no longer exists.");
        quizId = existing.id;
        await tx.update(practiceQuizzes).set(values).where(eq(practiceQuizzes.id, quizId));
        await tx.delete(practiceQuestions).where(eq(practiceQuestions.quizId, quizId));
      } else {
        const [created] = await tx.insert(practiceQuizzes).values({ ...values, createdBy: viewer.id })
          .returning({ id: practiceQuizzes.id });
        if (!created) throw new Error("The quiz was not created.");
        quizId = created.id;
      }
      await tx.insert(practiceQuestions).values(definition.questions.map((content, position) => ({
        quizId,
        position,
        content,
      })));
      await audit(viewer.id, definition.id ? "practice.quiz_updated" : "practice.quiz_created", {
        targetType: "practice_quiz",
        targetId: quizId,
        meta: { title: definition.title, published: definition.published, questionCount: definition.questions.length },
      }, { db: tx });
      return { id: quizId, slug: definition.slug };
    });
  } catch (error) {
    if (isUniqueViolation(error, "practice_quizzes_slug_idx")) {
      throw new UserFacingError("That quiz address is already in use. Choose another slug.");
    }
    throw error;
  }
}
