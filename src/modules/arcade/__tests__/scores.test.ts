import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { userBadges } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { setLeaderboardOptIn } from "@/lib/economy";
import { getLeaderboard, getPersonalBest, getPersonalBests, recordScore } from "@/modules/arcade/scores";
import { isBetterScore, validateGameResult } from "@/modules/arcade/score-rules";
import { setupTestDb } from "@/test/db";
import { createTestUser } from "@/test/factories";

const t = setupTestDb();

describe("validateGameResult", () => {
  it("accepts in-range scores and rounds to 2 decimals", () => {
    const result = validateGameResult("typing", { score: 61.236, meta: { durationMs: 60_000, accuracy: 0.97 } });
    expect(result).toEqual({ ok: true, value: { gameId: "typing", score: 61.24, won: false, meta: { durationMs: 60_000, accuracy: 0.97 } } });
  });

  it("rejects unknown games, out-of-range or non-numeric scores, and odd meta", () => {
    const bad = [
      validateGameResult("pong", { score: 1 }),
      validateGameResult("civicle", { score: 7 }),
      validateGameResult("2048", { score: -5 }),
      validateGameResult("snake", { score: Number.NaN }),
      validateGameResult("snake", { score: "10" as unknown as number }),
      validateGameResult("snake", { score: 10, meta: { nested: { a: 1 } as unknown as number } }),
      validateGameResult("snake", { score: 10, meta: { durationMs: 10 } }),
    ];
    expect(bad.every((r) => !r.ok)).toBe(true);
  });

  it("knows which direction is better", () => {
    expect(isBetterScore("2048", 500, 400)).toBe(true);
    expect(isBetterScore("minesweeper", 40, 55)).toBe(true);
    expect(isBetterScore("minesweeper", 60, 55)).toBe(false);
  });
});

describe("recordScore", () => {
  it("tracks personal bests for lower-is-better games using won runs only", async () => {
    const player = await createTestUser(t.db);
    const first = await recordScore(player, "minesweeper", { score: 120, won: true });
    expect(first).toMatchObject({ isPersonalBest: true, best: 120, xpAwarded: 2 });
    const lost = await recordScore(player, "minesweeper", { score: 30, won: false });
    expect(lost).toMatchObject({ isPersonalBest: false, best: 120 });
    const better = await recordScore(player, "minesweeper", { score: 95, won: true });
    expect(better).toMatchObject({ isPersonalBest: true, best: 95 });
    expect(await getPersonalBest(player.id, "minesweeper")).toBe(95);
    expect(await getPersonalBests(player.id)).toEqual({ minesweeper: 95 });
    const badges = await t.db.select().from(userBadges).where(eq(userBadges.userId, player.id));
    expect(badges.map((b) => b.badgeId)).toEqual(["arcade-high-score"]);
  });

  it("caps game XP per day and rejects invalid runs", async () => {
    const player = await createTestUser(t.db);
    let xp = 0;
    for (let i = 0; i < 12; i++) xp += (await recordScore(player, "snake", { score: 10 + i })).xpAwarded;
    expect(xp).toBe(20);
    await expect(recordScore(player, "snake", { score: 99_999 })).rejects.toBeInstanceOf(UserFacingError);
  });

  it("builds a leaderboard of opted-in players' best runs", async () => {
    const alice = await createTestUser(t.db, { displayName: "Alice A." });
    const bo = await createTestUser(t.db, { displayName: "Bo B." });
    const shy = await createTestUser(t.db, { displayName: "Shy S." });
    await setLeaderboardOptIn(alice.id, true);
    await setLeaderboardOptIn(bo.id, true);
    await recordScore(alice, "2048", { score: 1200 });
    await recordScore(alice, "2048", { score: 3000 });
    await recordScore(bo, "2048", { score: 2500 });
    await recordScore(shy, "2048", { score: 9000 });
    const board = await getLeaderboard("2048", 10);
    expect(board.map((r) => [r.rank, r.displayName, r.score])).toEqual([
      [1, "Alice A.", 3000],
      [2, "Bo B.", 2500],
    ]);
  });
});
