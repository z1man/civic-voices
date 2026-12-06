import { and, eq } from "drizzle-orm";
import { afterEach, describe, expect, it, vi } from "vitest";
import { auditLog, ledger, user, userBadges, userStats } from "@/db/schema";
import type { SessionUser } from "@/lib/auth/types";
import * as codes from "@/lib/codes";
import * as economy from "@/lib/economy";
import { practiceQuestions, practiceQuizzes } from "@/modules/practice/schema";
import type { QuestionContent } from "@/modules/practice/types";
import { setupTestDb } from "@/test/db";
import { createTestUser, getTestStats, setTestSetting } from "@/test/factories";
import { controlSession, createSession, joinSession, submitAnswer } from "../mutations";
import { getLiveSession, getRecentSessions } from "../queries";
import { liveAnswers, liveParticipants, liveSessions } from "../schema";
import { answerFor, commandFor, createQuiz, move, playerView, questions } from "./fixtures";

const t = setupTestDb();
afterEach(() => vi.restoreAllMocks());

async function room(content: QuestionContent[] = [questions[0]]) {
  const host = await createTestUser(t.db, { role: "leader" });
  const player = await createTestUser(t.db);
  const quiz = await createQuiz(t.db, host, content);
  const { sessionId } = await createSession(host, { quizId: quiz.id, timeLimitSeconds: 30 });
  const lobby = await getLiveSession(host, sessionId);
  if (lobby.role !== "host" || !lobby.pin) throw new Error("Expected a host lobby.");
  await joinSession(player, { pin: lobby.pin });
  return { host, player, quiz, sessionId, pin: lobby.pin };
}

async function addPlayer(pin: string, options: Parameters<typeof createTestUser>[1] = {}) {
  const player = await createTestUser(t.db, options);
  await joinSession(player, { pin });
  return player;
}

async function finish(host: SessionUser, sessionId: string) {
  await move(host, sessionId, "reveal");
  return move(host, sessionId, "finish");
}

describe("live room authority", () => {
  it("only lets active hosts snapshot published, non-empty quizzes", async () => {
    const host = await createTestUser(t.db, { role: "leader" });
    const player = await createTestUser(t.db);
    const quiz = await createQuiz(t.db, host);
    const input = { quizId: quiz.id, timeLimitSeconds: 30 };
    await expect(createSession(player, input)).rejects.toThrow("Only this room's host");
    await expect(createSession({ ...host, banned: true }, input)).rejects.toThrow("active club account");
    await expect(createSession({ ...host, mustChangePassword: true }, input)).rejects.toThrow("password");
    const unpublished = await createQuiz(t.db, host, questions, false);
    const empty = await createQuiz(t.db, host, []);
    await expect(createSession(host, { ...input, quizId: unpublished.id })).rejects.toThrow("still published");
    await expect(createSession(host, { ...input, quizId: empty.id })).rejects.toThrow("no questions");
    await expect(createSession(host, { ...input, timeLimitSeconds: 1 })).rejects.toThrow("time limits");
    expect(await t.db.select().from(liveSessions)).toHaveLength(0);
    expect(await createSession(host, input)).toHaveProperty("sessionId");
  });

  it("handles PIN collisions with bounded retries, preserving leading zeroes", async () => {
    const host = await createTestUser(t.db, { role: "admin" });
    const quiz = await createQuiz(t.db, host);
    const input = { quizId: quiz.id, timeLimitSeconds: 30 };
    const pin = vi.spyOn(codes, "numericPin").mockReturnValue("000042");
    await createSession(host, input);
    pin.mockReturnValueOnce("000042").mockReturnValueOnce("000043");
    const second = await createSession(host, input);
    const secondView = await getLiveSession(host, second.sessionId);
    expect(secondView).toMatchObject({ pin: "000043", role: "host" });
    pin.mockClear();
    await expect(createSession(host, input)).rejects.toThrow("reserve a room PIN");
    expect(pin).toHaveBeenCalledTimes(8);
    expect(pin).toHaveBeenCalledWith(6);
    expect(await t.db.select().from(liveSessions)).toHaveLength(2);
  });

  it("requires membership, rejects other hosts and keeps the host out of competition", async () => {
    const r = await room();
    const outsider = await createTestUser(t.db);
    const otherHost = await createTestUser(t.db, { role: "admin" });
    await expect(getLiveSession(outsider, r.sessionId)).rejects.toMatchObject({ status: 403 });
    await expect(getLiveSession(otherHost, r.sessionId)).rejects.toMatchObject({ status: 403 });
    await expect(getLiveSession(r.player, r.sessionId, { projector: true })).rejects.toMatchObject({ status: 403 });
    await joinSession(r.host, { pin: r.pin });
    await joinSession(r.player, { pin: r.pin });
    expect(await t.db.select().from(liveParticipants)).toHaveLength(1);
    const lobby = await getLiveSession(r.host, r.sessionId);
    await expect(controlSession(otherHost, commandFor(lobby, "start"))).rejects.toMatchObject({ status: 403 });
    const active = await move(r.host, r.sessionId, "start");
    await expect(submitAnswer(r.host, answerFor(active, "a"))).rejects.toThrow("instead of competing");
    await expect(submitAnswer(outsider, answerFor(active, "a"))).rejects.toMatchObject({ status: 403 });
    await expect(getLiveSession({ ...r.player, banned: true }, r.sessionId)).rejects.toMatchObject({ status: 403 });
    await expect(joinSession({ ...r.player, mustChangePassword: true }, { pin: r.pin })).rejects.toThrow("password");
    expect(await getRecentSessions(outsider)).toEqual([]);
    expect(await getRecentSessions(r.player)).toMatchObject([{ id: r.sessionId, hosting: false }]);
  });

  it("freezes all four question types and only reconnects existing players after the lobby", async () => {
    const r = await room(questions);
    await t.db.update(practiceQuestions).set({ content: { ...questions[0], prompt: "Edited after the room opened" } })
      .where(eq(practiceQuestions.quizId, r.quiz.id));
    const active = await move(r.host, r.sessionId, "start");
    expect(active.question?.prompt).toBe(questions[0].prompt);
    await expect(joinSession(r.player, { pin: r.pin })).resolves.toEqual({ sessionId: r.sessionId });
    const late = await createTestUser(t.db);
    await expect(joinSession(late, { pin: r.pin })).rejects.toThrow("lobby is closed");
    await t.db.delete(practiceQuizzes).where(eq(practiceQuizzes.id, r.quiz.id));
    const [saved] = await t.db.select().from(liveSessions);
    expect(saved.quizId).toBeNull();
    expect(saved.snapshot.questions.map((question) => question.type)).toEqual(["single", "multi", "truefalse", "short"]);
    expect((await getLiveSession(r.player, r.sessionId)).question?.prompt).toBe(questions[0].prompt);
    expect(await t.db.select().from(liveParticipants)).toHaveLength(1);
  });

  it("serializes transitions and rejects stale versions, question IDs and skipped reveals", async () => {
    const r = await room(questions.slice(0, 2));
    const lobby = await getLiveSession(r.host, r.sessionId);
    const starts = await Promise.allSettled([
      controlSession(r.host, commandFor(lobby, "start")),
      controlSession(r.host, commandFor(lobby, "start")),
    ]);
    expect(starts.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const active = await getLiveSession(r.host, r.sessionId);
    expect(active).toMatchObject({ version: 1, questionIndex: 0, state: "question" });
    await expect(controlSession(r.host, commandFor(active, "next"))).rejects.toThrow("Reveal this answer");
    await expect(controlSession(r.host, {
      ...commandFor(active, "reveal"), expectedQuestionId: crypto.randomUUID(),
    })).rejects.toThrow("another question");
    const revealed = await move(r.host, r.sessionId, "reveal");
    await expect(controlSession(r.host, commandFor(active, "reveal"))).rejects.toThrow("room has changed");
    await expect(controlSession(r.host, commandFor(revealed, "finish"))).rejects.toThrow("final answer");
    await move(r.host, r.sessionId, "next");
    await expect(controlSession(r.host, commandFor(revealed, "cancel"))).rejects.toThrow("another question");
    await expect(submitAnswer(r.player, answerFor(active, "a"))).rejects.toThrow("different round");
    expect(await t.db.select().from(liveAnswers)).toHaveLength(0);
  });

  it("uses server timing, rejects forged fields, late answers and duplicate submissions", async () => {
    const r = await room();
    const second = await addPlayer(r.pin);
    const active = await move(r.host, r.sessionId, "start");
    await t.db.update(liveSessions).set({
      questionStartedAt: new Date(Date.now() - 15_000),
      deadline: new Date(Date.now() + 15_000),
    }).where(eq(liveSessions.id, r.sessionId));
    await expect(submitAnswer(r.player, {
      ...answerFor(active, "a"), score: 10_000, elapsedMs: 0, participantId: second.id,
    })).rejects.toThrow();
    await expect(submitAnswer(r.player, answerFor(active, "not-a-choice"))).rejects.toThrow("available answers");
    const submissions = await Promise.allSettled([
      submitAnswer(r.player, answerFor(active, "a")),
      submitAnswer(r.player, answerFor(active, "a")),
    ]);
    expect(submissions.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const [answer] = await t.db.select().from(liveAnswers);
    expect(answer.elapsedMs).toBeGreaterThanOrEqual(15_000);
    expect(answer.score).toBeLessThanOrEqual(750);
    expect(answer.score).toBeGreaterThan(500);
    expect((await playerView(r.player, r.sessionId)).own).toMatchObject({
      score: 0, correctCount: 0, currentAnswer: { correct: null, points: null },
    });
    await t.db.update(liveSessions).set({ deadline: new Date(0) }).where(eq(liveSessions.id, r.sessionId));
    await expect(submitAnswer(second, answerFor(active, "b"))).rejects.toThrow("Answer time has ended");
    await move(r.host, r.sessionId, "reveal");
    await expect(submitAnswer(second, answerFor(active, "b"))).rejects.toThrow("Answer time has ended");
    expect(await t.db.select().from(liveAnswers)).toHaveLength(1);
  });
});

describe("live grading, private payloads and rewards", () => {
  it("grades every practice question type, exact multi-answer sets and normalized short answers", async () => {
    const r = await room(questions);
    const extraChoice = await addPlayer(r.pin);
    await move(r.host, r.sessionId, "start");
    for (let index = 0; index < questions.length; index += 1) {
      const active = await getLiveSession(r.player, r.sessionId);
      const answer = index === 3 ? "  ＣＩＴＹ　ＣＯＵＮＣＩＬ!!!  " : questions[index].answer;
      await submitAnswer(r.player, answerFor(active, answer));
      if (index === 1) {
        await submitAnswer(extraChoice, answerFor(active, ["a", "b", "c"]));
      }
      await move(r.host, r.sessionId, "reveal");
      const revealed = await playerView(r.player, r.sessionId);
      expect(revealed.own.currentAnswer?.correct).toBe(true);
      expect(revealed.reveal?.explanation).toBe(questions[index].explanation);
      if (index < questions.length - 1) await move(r.host, r.sessionId, "next");
    }
    await move(r.host, r.sessionId, "finish");
    expect((await playerView(r.player, r.sessionId)).own).toMatchObject({ answeredCount: 4, correctCount: 4 });
    expect((await playerView(extraChoice, r.sessionId)).own).toMatchObject({ answeredCount: 1, correctCount: 0, score: 0 });
    const rows = await t.db.select().from(liveAnswers);
    expect(rows.filter((answer) => answer.correct)).toHaveLength(4);
  });

  it("never discloses future keys, unrevealed correctness or another player's progress", async () => {
    const r = await room(questions);
    const hidden = await addPlayer(r.pin, { username: "private_player", displayName: "Private display name" });
    const lobby = await playerView(r.player, r.sessionId);
    expect(lobby.question).toBeNull();
    expect(lobby).not.toHaveProperty("pin");
    const active = await move(r.host, r.sessionId, "start");
    await submitAnswer(r.player, answerFor(active, "a"));
    await submitAnswer(hidden, answerFor(active, "a"));
    const player = await playerView(r.player, r.sessionId);
    expect(Object.keys(player.question!)).toEqual(["id", "type", "prompt", "choices"]);
    expect(player.reveal).toBeNull();
    expect(player.own.correctCount).toBe(0);
    expect(player.own.score).toBe(0);
    const payload = JSON.stringify(player);
    for (const secret of [questions[0].explanation, questions[1].prompt, questions[3].explanation, hidden.username, hidden.id]) {
      expect(payload).not.toContain(secret);
    }
    expect(player).not.toHaveProperty("participants");
    expect(player).not.toHaveProperty("snapshot");
    expect(player).not.toHaveProperty("email");
    await move(r.host, r.sessionId, "reveal");
    const revealed = await playerView(r.player, r.sessionId);
    expect(revealed.own.currentAnswer).toMatchObject({ correct: true });
    expect(revealed.own.score).toBeGreaterThan(0);
    expect(JSON.stringify(revealed)).not.toContain(questions[1].explanation);
    const projector = await getLiveSession(r.host, r.sessionId, { projector: true });
    expect(projector.role).toBe("projector");
    expect(projector).not.toHaveProperty("participants");
    expect(projector).not.toHaveProperty("own");
    expect(JSON.stringify(projector)).not.toContain(hidden.username);
  });

  it("filters the final podium before serialization by both consent and the global setting", async () => {
    const r = await room();
    const optedIn = await addPlayer(r.pin, { leaderboardOptIn: true });
    const banned = await addPlayer(r.pin, { leaderboardOptIn: true });
    const guest = await addPlayer(r.pin, { role: "guest", leaderboardOptIn: true });
    await addPlayer(r.pin, { leaderboardOptIn: true });
    const active = await move(r.host, r.sessionId, "start");
    for (const player of [r.player, optedIn, banned, guest]) await submitAnswer(player, answerFor(active, "a"));
    await t.db.update(user).set({ banned: true }).where(eq(user.id, banned.id));
    await finish(r.host, r.sessionId);
    const player = await playerView(r.player, r.sessionId);
    expect(player.podium.map((entry) => entry.username)).toEqual([optedIn.username]);
    expect(player.own.score).toBeGreaterThan(0);
    const projection = await getLiveSession(r.host, r.sessionId, { projector: true });
    expect(JSON.stringify(projection)).not.toContain(r.player.username);
    expect(JSON.stringify(projection)).not.toContain(banned.username);
    expect(JSON.stringify(projection)).not.toContain(guest.username);
    await setTestSetting(t.db, "leaderboardsEnabled", false);
    const disabled = await getLiveSession(r.host, r.sessionId, { projector: true });
    expect(disabled.podium).toEqual([]);
    expect(JSON.stringify(disabled)).not.toContain(optedIn.username);
    await setTestSetting(t.db, "leaderboardsEnabled", true);
    await t.db.update(userStats).set({ leaderboardOptIn: false }).where(eq(userStats.userId, optedIn.id));
    expect((await playerView(r.player, r.sessionId)).podium).toEqual([]);
  });

  it("rewards each eligible participant who answered once, regardless of accuracy", async () => {
    const r = await room();
    const wrong = await addPlayer(r.pin);
    const guest = await addPlayer(r.pin, { role: "guest" });
    const banned = await addPlayer(r.pin);
    const idle = await addPlayer(r.pin);
    const active = await move(r.host, r.sessionId, "start");
    for (const player of [r.player, wrong, guest, banned]) {
      await submitAnswer(player, answerFor(active, player.id === wrong.id ? "b" : "a"));
    }
    await t.db.update(user).set({ banned: true }).where(eq(user.id, banned.id));
    const reveal = await move(r.host, r.sessionId, "reveal");
    const finishInput = commandFor(reveal, "finish");
    await Promise.all([
      controlSession(r.host, finishInput),
      controlSession(r.host, finishInput),
    ]);
    await joinSession(r.player, { pin: r.pin });
    const entries = await t.db.select().from(ledger).where(eq(ledger.reason, "live_quiz"));
    expect(entries).toHaveLength(4);
    expect(new Set(entries.map((entry) => entry.userId))).toEqual(new Set([r.player.id, wrong.id]));
    expect(entries.filter((entry) => entry.currency === "xp").map((entry) => entry.amount)).toEqual([10, 10]);
    const badges = await t.db.select().from(userBadges).where(eq(userBadges.badgeId, "live-quiz-player"));
    expect(new Set(badges.map((badge) => badge.userId))).toEqual(new Set([r.player.id, wrong.id]));
    for (const noReward of [r.host, guest, banned, idle]) {
      expect((await getTestStats(t.db, noReward.id))?.xp).toBe(0);
    }
    const own = (await playerView(r.player, r.sessionId)).own;
    expect(own.reward).toEqual({ xp: 10, coins: 5, badgeAwarded: true });
    const events = await t.db.select().from(auditLog).where(eq(auditLog.action, "live.finished"));
    expect(events).toHaveLength(1);
    expect(events[0].actorId).toBe(r.host.id);
  });

  it("rolls back finishing if a reward fails, then permits a safe retry", async () => {
    const r = await room();
    const active = await move(r.host, r.sessionId, "start");
    await submitAnswer(r.player, answerFor(active, "a"));
    const reveal = await move(r.host, r.sessionId, "reveal");
    const award = vi.spyOn(economy, "award").mockRejectedValueOnce(new Error("database unavailable"));
    await expect(controlSession(r.host, commandFor(reveal, "finish"))).rejects.toThrow("database unavailable");
    expect((await getLiveSession(r.host, r.sessionId)).state).toBe("reveal");
    expect(await t.db.select().from(ledger)).toHaveLength(0);
    award.mockRestore();
    await controlSession(r.host, commandFor(reveal, "finish"));
    expect((await playerView(r.player, r.sessionId)).own.reward?.xp).toBe(10);
  });

  it("does not reward a cancelled room or disclose its never-revealed answer", async () => {
    const r = await room();
    const active = await move(r.host, r.sessionId, "start");
    await submitAnswer(r.player, answerFor(active, "a"));
    await move(r.host, r.sessionId, "cancel");
    const cancelled = await playerView(r.player, r.sessionId);
    expect(cancelled).toMatchObject({ state: "cancelled", reveal: null, question: null, podium: [] });
    expect(cancelled.own).toMatchObject({ score: 0, correctCount: 0, currentAnswer: null, reward: null });
    expect(await t.db.select().from(ledger)).toHaveLength(0);
    await expect(joinSession(r.player, { pin: r.pin })).resolves.toEqual({ sessionId: r.sessionId });
  });

  it("cascades deleted users' participation and host-owned rooms", async () => {
    const r = await room();
    const active = await move(r.host, r.sessionId, "start");
    await submitAnswer(r.player, answerFor(active, "a"));
    await t.db.delete(user).where(eq(user.id, r.player.id));
    expect(await t.db.select().from(liveParticipants)).toHaveLength(0);
    expect(await t.db.select().from(liveAnswers)).toHaveLength(0);
    await t.db.delete(user).where(eq(user.id, r.host.id));
    expect(await t.db.select().from(liveSessions)).toHaveLength(0);
    expect(await t.db.select().from(auditLog).where(and(
      eq(auditLog.targetType, "live_session"), eq(auditLog.targetId, r.sessionId),
    ))).not.toHaveLength(0);
  });
});
