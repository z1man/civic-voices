import "server-only";
import { and, asc, eq, gt, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { UserFacingError } from "@/lib/actions";
import { audit } from "@/lib/audit";
import type { SessionUser } from "@/lib/auth/types";
import { awardBadge } from "@/lib/badges";
import { numericPin } from "@/lib/codes";
import { award, REWARDS } from "@/lib/economy";
import { gradeQuestion, validateAnswer } from "@/modules/practice/grading";
import { getQuizForHost } from "@/modules/practice/queries";
import type { HostQuiz } from "@/modules/practice/types";
import { assertLiveHost, assertLiveLearner, LiveAccessError } from "./access";
import { roomClock } from "./clock";
import { liveAnswers, liveParticipants, liveSessions } from "./schema";
import { scoreAnswer } from "./service";
import type { RoomReference } from "./types";
import { createSessionSchema, hostCommandSchema, joinSessionSchema, submitAnswerSchema } from "./validation";

function validated<S extends z.ZodType>(schema: S, input: unknown): z.infer<S> {
  const result = schema.safeParse(input);
  if (!result.success) throw new UserFacingError(result.error.issues[0]?.message ?? "Check your quiz request.");
  return result.data;
}

export async function createSession(viewer: SessionUser, input: unknown): Promise<RoomReference> {
  assertLiveHost(viewer);
  const { quizId, timeLimitSeconds } = validated(createSessionSchema, input);
  const quiz = await getQuizForHost(viewer, quizId);
  if (!quiz) throw new UserFacingError("Choose a quiz that is still published.");
  if (quiz.questions.length === 0) throw new UserFacingError("This quiz has no questions yet. Choose another quiz.");
  if (new Set(quiz.questions.map((question) => question.id)).size !== quiz.questions.length) {
    throw new UserFacingError("This quiz has duplicate question IDs. Ask an editor to fix it first.");
  }
  for (const question of quiz.questions) validateAnswer(question, question.answer);
  const snapshot: HostQuiz = {
    id: quiz.id,
    slug: quiz.slug,
    title: quiz.title,
    description: quiz.description,
    category: quiz.category,
    difficulty: quiz.difficulty,
    emoji: quiz.emoji,
    questions: structuredClone(quiz.questions),
  };

  return db.transaction(async (tx) => {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const [session] = await tx.insert(liveSessions).values({
        pin: numericPin(6),
        hostId: viewer.id,
        quizId,
        snapshot,
        timeLimitSeconds,
      }).onConflictDoNothing({ target: liveSessions.pin }).returning({ id: liveSessions.id });
      if (!session) continue;
      await audit(viewer.id, "live.created", {
        targetType: "live_session",
        targetId: session.id,
        meta: { quizId, questionCount: snapshot.questions.length, timeLimitSeconds },
      }, { db: tx });
      return { sessionId: session.id };
    }
    throw new UserFacingError("We couldn't reserve a room PIN. Please try creating the room again.");
  });
}

export async function joinSession(viewer: SessionUser, input: unknown): Promise<RoomReference> {
  assertLiveLearner(viewer);
  const { pin } = validated(joinSessionSchema, input);
  return db.transaction(async (tx) => {
    const [session] = await tx.select().from(liveSessions).where(eq(liveSessions.pin, pin)).for("update");
    if (!session) throw new UserFacingError("That PIN wasn't found. Check the six digits with your host.");
    if (session.hostId === viewer.id) {
      assertLiveHost(viewer, session.hostId);
      return { sessionId: session.id };
    }
    const [existing] = await tx.select({ id: liveParticipants.id }).from(liveParticipants)
      .where(and(eq(liveParticipants.sessionId, session.id), eq(liveParticipants.userId, viewer.id))).limit(1);
    if (existing) return { sessionId: session.id };
    if (session.state !== "lobby") {
      throw new UserFacingError("This lobby is closed. Existing players can reconnect; new players can join the next quiz.");
    }
    const [count] = await tx.select({ total: sql<number>`count(*)::int` }).from(liveParticipants)
      .where(eq(liveParticipants.sessionId, session.id));
    if (count.total >= 100) throw new UserFacingError("This room has reached its 100-player limit.");
    await tx.insert(liveParticipants).values({ sessionId: session.id, userId: viewer.id });
    return { sessionId: session.id };
  });
}

export async function controlSession(viewer: SessionUser, input: unknown): Promise<RoomReference> {
  assertLiveHost(viewer);
  const command = validated(hostCommandSchema, input);
  return db.transaction(async (tx) => {
    const [session] = await tx.select().from(liveSessions)
      .where(eq(liveSessions.id, command.sessionId)).for("update");
    if (!session) throw new LiveAccessError("This live room wasn't found.", 404);
    assertLiveHost(viewer, session.hostId);
    const current = session.snapshot.questions[session.questionIndex];
    if (command.expectedQuestionIndex !== session.questionIndex || command.expectedQuestionId !== (current?.id ?? null)) {
      throw new UserFacingError("The room has moved to another question. Refresh before trying again.");
    }
    if (
      (session.state === "finished" && command.command === "finish") ||
      (session.state === "cancelled" && command.command === "cancel")
    ) return { sessionId: session.id };
    if (command.expectedVersion !== session.version) {
      throw new UserFacingError("The room has changed. Refresh before trying that control again.");
    }
    if (session.state === "finished" || session.state === "cancelled") {
      throw new UserFacingError("This room is already closed.");
    }
    const now = await roomClock(tx, session.id);
    const update: Partial<typeof liveSessions.$inferInsert> = { version: session.version + 1 };
    let event: string;

    switch (command.command) {
      case "start": {
        if (session.state !== "lobby") throw new UserFacingError("Only a lobby can be started.");
        const [player] = await tx.select({ id: liveParticipants.id }).from(liveParticipants)
          .where(eq(liveParticipants.sessionId, session.id)).limit(1);
        if (!player) throw new UserFacingError("Wait for at least one player to join before starting.");
        update.state = "question";
        update.questionIndex = 0;
        update.questionStartedAt = now;
        update.deadline = new Date(now.getTime() + session.timeLimitSeconds * 1000);
        event = "live.started";
        break;
      }
      case "reveal":
        if (session.state !== "question") throw new UserFacingError("There isn't an open question to reveal.");
        update.state = "reveal";
        update.revealedQuestionIndex = session.questionIndex;
        event = "live.revealed";
        break;
      case "next":
        if (session.state !== "reveal") throw new UserFacingError("Reveal this answer before moving on.");
        if (session.questionIndex + 1 >= session.snapshot.questions.length) {
          throw new UserFacingError("That was the last question. Finish the quiz to see the results.");
        }
        update.state = "question";
        update.questionIndex = session.questionIndex + 1;
        update.questionStartedAt = now;
        update.deadline = new Date(now.getTime() + session.timeLimitSeconds * 1000);
        event = "live.next_question";
        break;
      case "finish":
        if (session.state !== "reveal" || session.questionIndex !== session.snapshot.questions.length - 1) {
          throw new UserFacingError("Reveal the final answer before finishing. To end early, close the room instead.");
        }
        update.state = "finished";
        update.endedAt = now;
        event = "live.finished";
        break;
      case "cancel":
        update.state = "cancelled";
        update.endedAt = now;
        event = "live.cancelled";
        break;
    }

    await tx.update(liveSessions).set(update).where(eq(liveSessions.id, session.id));
    if (command.command === "finish") {
      const players = await tx.select({ id: liveParticipants.id, userId: liveParticipants.userId })
        .from(liveParticipants).where(and(
          eq(liveParticipants.sessionId, session.id),
          gt(liveParticipants.answeredCount, 0),
          isNull(liveParticipants.rewardProcessedAt),
        )).orderBy(asc(liveParticipants.userId));
      // Stable ordering also avoids cross-room reward transactions locking the same users in reverse order.
      for (const player of players) {
        const reward = await award(player.userId, REWARDS.live_quiz, "live_quiz", {
          db: tx, refType: "live_session", refId: session.id, once: true, now,
        });
        const badgeAwarded = await awardBadge(player.userId, "live-quiz-player", { db: tx });
        await tx.update(liveParticipants).set({
          rewardProcessedAt: now,
          rewardXp: reward.xp,
          rewardCoins: reward.coins,
          badgeAwarded,
        }).where(eq(liveParticipants.id, player.id));
      }
    }
    await audit(viewer.id, event, {
      targetType: "live_session",
      targetId: session.id,
      meta: { questionIndex: update.questionIndex ?? session.questionIndex },
    }, { db: tx });
    return { sessionId: session.id };
  });
}

export async function submitAnswer(viewer: SessionUser, input: unknown): Promise<{ accepted: true; questionId: string }> {
  assertLiveLearner(viewer);
  const submitted = validated(submitAnswerSchema, input);
  return db.transaction(async (tx) => {
    const [session] = await tx.select().from(liveSessions)
      .where(eq(liveSessions.id, submitted.sessionId)).for("update");
    if (!session) throw new LiveAccessError("This live room wasn't found.", 404);
    if (session.hostId === viewer.id) throw new LiveAccessError("Hosts guide the quiz instead of competing.");
    const [participant] = await tx.select().from(liveParticipants).where(and(
      eq(liveParticipants.sessionId, session.id), eq(liveParticipants.userId, viewer.id),
    )).limit(1);
    if (!participant) throw new LiveAccessError("Join this room with its PIN before answering.");
    const question = session.snapshot.questions[session.questionIndex];
    if (!question || submitted.questionIndex !== session.questionIndex || submitted.questionId !== question.id) {
      throw new UserFacingError("This answer belongs to a different round.");
    }
    const now = await roomClock(tx, session.id);
    if (
      session.state !== "question" || !session.deadline || !session.questionStartedAt ||
      now.getTime() >= session.deadline.getTime()
    ) throw new UserFacingError("Answer time has ended for this question.");
    const [existing] = await tx.select({ id: liveAnswers.id }).from(liveAnswers).where(and(
      eq(liveAnswers.participantId, participant.id), eq(liveAnswers.questionIndex, session.questionIndex),
    )).limit(1);
    if (existing) throw new UserFacingError("Your answer is already locked in.");
    const answer = validateAnswer(question, submitted.answer);
    const correct = gradeQuestion(question, answer);
    const elapsedMs = Math.max(0, now.getTime() - session.questionStartedAt.getTime());
    const score = scoreAnswer(correct, elapsedMs, session.timeLimitSeconds * 1000);
    await tx.insert(liveAnswers).values({
      participantId: participant.id,
      questionIndex: session.questionIndex,
      questionId: question.id,
      answer,
      correct,
      score,
      elapsedMs,
      answeredAt: now,
    });
    await tx.update(liveParticipants).set({
      answeredCount: sql`${liveParticipants.answeredCount} + 1`,
      correctCount: sql`${liveParticipants.correctCount} + ${correct ? 1 : 0}`,
      score: sql`${liveParticipants.score} + ${score}`,
    }).where(eq(liveParticipants.id, participant.id));
    return { accepted: true, questionId: question.id };
  });
}
