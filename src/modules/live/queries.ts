import "server-only";
import { and, asc, desc, eq, gt, inArray, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { user, userStats } from "@/db/schema";
import { can, rolesWith } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/types";
import { getSetting } from "@/lib/settings";
import { toPublicQuestion } from "@/modules/practice/grading";
import { assertLiveHost, assertLiveLearner, LiveAccessError } from "./access";
import { roomClock } from "./clock";
import { liveAnswers, liveParticipants, liveSessions } from "./schema";
import type { LiveSessionView, OwnProgress, PodiumEntry, RecentSession } from "./types";

export async function getRecentSessions(viewer: SessionUser): Promise<RecentSession[]> {
  assertLiveLearner(viewer);
  const sessions = await db.select({
    id: liveSessions.id,
    snapshot: liveSessions.snapshot,
    state: liveSessions.state,
    hostId: liveSessions.hostId,
    createdAt: liveSessions.createdAt,
  }).from(liveSessions)
    .leftJoin(liveParticipants, and(
      eq(liveParticipants.sessionId, liveSessions.id), eq(liveParticipants.userId, viewer.id),
    ))
    .where(or(
      can(viewer, "live.host") ? eq(liveSessions.hostId, viewer.id) : undefined,
      eq(liveParticipants.userId, viewer.id),
    ))
    .orderBy(desc(liveSessions.createdAt), desc(liveSessions.id)).limit(8);
  return sessions.map((session) => ({
    id: session.id,
    title: session.snapshot.title,
    emoji: session.snapshot.emoji,
    state: session.state,
    hosting: session.hostId === viewer.id,
    createdAt: session.createdAt.toISOString(),
  }));
}

export async function getLiveSession(
  viewer: SessionUser,
  sessionId: string,
  options: { projector?: boolean } = {},
): Promise<LiveSessionView> {
  assertLiveLearner(viewer);
  return db.transaction(async (tx) => {
    // A shared lock keeps the state, answers and totals in one coherent read while hosts/players write.
    const [session] = await tx.select().from(liveSessions).where(eq(liveSessions.id, sessionId)).for("share");
    if (!session) throw new LiveAccessError("This live room wasn't found.", 404);
    const isHost = session.hostId === viewer.id;
    if (isHost || options.projector) assertLiveHost(viewer, session.hostId);
    const [participant] = isHost ? [] : await tx.select().from(liveParticipants).where(and(
      eq(liveParticipants.sessionId, session.id), eq(liveParticipants.userId, viewer.id),
    )).limit(1);
    if (!isHost && !participant) throw new LiveAccessError("Join this room with its PIN before opening it.");

    const current = session.snapshot.questions[session.questionIndex];
    const showingQuestion = session.state === "question" || session.state === "reveal";
    const currentRevealed = session.questionIndex <= session.revealedQuestionIndex;
    const [counts] = await tx.select({
      participants: sql<number>`count(${liveParticipants.id})::int`,
      answers: sql<number>`count(${liveAnswers.id})::int`,
    }).from(liveParticipants).leftJoin(liveAnswers, and(
      eq(liveAnswers.participantId, liveParticipants.id), eq(liveAnswers.questionIndex, session.questionIndex),
    )).where(eq(liveParticipants.sessionId, session.id));
    const leaderboardEnabled = await getSetting("leaderboardsEnabled", { db: tx });
    let podium: PodiumEntry[] = [];
    if (session.state === "finished" && leaderboardEnabled) {
      const optedIn = await tx.select({
        displayName: user.name,
        username: user.username,
        score: liveParticipants.score,
      }).from(liveParticipants)
        .innerJoin(user, eq(user.id, liveParticipants.userId))
        .innerJoin(userStats, eq(userStats.userId, liveParticipants.userId))
        .where(and(
          eq(liveParticipants.sessionId, session.id),
          gt(liveParticipants.answeredCount, 0),
          eq(userStats.leaderboardOptIn, true),
          eq(user.banned, false),
          eq(user.mustChangePassword, false),
          inArray(user.role, [...rolesWith("rewards.earn")]),
        ))
        .orderBy(desc(liveParticipants.score), asc(liveParticipants.joinedAt), asc(liveParticipants.id))
        .limit(3);
      podium = optedIn.map((entry, index) => ({
        rank: index + 1,
        displayName: entry.displayName,
        username: entry.username,
        score: entry.score,
      }));
    }

    const common = {
      id: session.id,
      title: session.snapshot.title,
      emoji: session.snapshot.emoji,
      state: session.state,
      version: session.version,
      questionIndex: session.questionIndex,
      questionId: current?.id ?? null,
      questionCount: session.snapshot.questions.length,
      timeLimitSeconds: session.timeLimitSeconds,
      question: showingQuestion && current ? toPublicQuestion(current) : null,
      reveal: session.state === "reveal" && current && currentRevealed ? {
        answer: current.answer,
        explanation: current.explanation,
        source: current.source,
      } : null,
      questionStartedAt: showingQuestion ? session.questionStartedAt?.toISOString() ?? null : null,
      deadline: showingQuestion ? session.deadline?.toISOString() ?? null : null,
      participantCount: counts.participants,
      answeredCount: showingQuestion ? counts.answers : 0,
      leaderboardEnabled,
      podium,
    };
    const pin = session.state === "lobby" ? session.pin : null;
    if (options.projector) {
      return { ...common, role: "projector", pin, serverTime: (await roomClock(tx, session.id)).toISOString() };
    }
    if (isHost) {
      const rows = await tx.select({
        participant: liveParticipants,
        displayName: user.name,
        username: user.username,
        currentAnswerId: liveAnswers.id,
        currentCorrect: liveAnswers.correct,
        currentScore: liveAnswers.score,
      }).from(liveParticipants)
        .innerJoin(user, eq(user.id, liveParticipants.userId))
        .leftJoin(liveAnswers, and(
          eq(liveAnswers.participantId, liveParticipants.id), eq(liveAnswers.questionIndex, session.questionIndex),
        ))
        .where(eq(liveParticipants.sessionId, session.id)).orderBy(asc(user.name), asc(user.id));
      return {
        ...common,
        role: "host",
        pin,
        participants: rows.map((row) => ({
          id: row.participant.id,
          displayName: row.displayName,
          username: row.username,
          answeredCount: row.participant.answeredCount,
          correctCount: row.participant.correctCount - (!currentRevealed && row.currentCorrect ? 1 : 0),
          score: row.participant.score - (!currentRevealed ? row.currentScore ?? 0 : 0),
          answeredCurrent: !!row.currentAnswerId,
        })),
        serverTime: (await roomClock(tx, session.id)).toISOString(),
      };
    }

    if (!participant) throw new Error("An authorized player has no participant record.");
    const [answer] = await tx.select().from(liveAnswers).where(and(
      eq(liveAnswers.participantId, participant.id), eq(liveAnswers.questionIndex, session.questionIndex),
    )).limit(1);
    const own: OwnProgress = {
      answeredCount: participant.answeredCount,
      correctCount: participant.correctCount - (!currentRevealed && answer?.correct ? 1 : 0),
      score: participant.score - (!currentRevealed ? answer?.score ?? 0 : 0),
      currentAnswer: showingQuestion && answer ? {
        answer: answer.answer,
        correct: currentRevealed ? answer.correct : null,
        points: currentRevealed ? answer.score : null,
      } : null,
      reward: participant.rewardProcessedAt ? {
        xp: participant.rewardXp,
        coins: participant.rewardCoins,
        badgeAwarded: participant.badgeAwarded,
      } : null,
    };
    return { ...common, role: "player", own, serverTime: (await roomClock(tx, session.id)).toISOString() };
  });
}
