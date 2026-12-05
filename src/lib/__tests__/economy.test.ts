import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { ledger, notifications, userBadges } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { award, getLedger, getStats, getXpLeaderboard, levelForXp, nextWeeklyStreak, quizCompleteXp, REWARDS, setLeaderboardOptIn, spendCoins } from "@/lib/economy";
import { setupTestDb } from "@/test/db";
import { createTestUser, getTestStats, setTestSetting } from "@/test/factories";

const t = setupTestDb();

describe("levels and streak rules (pure)", () => {
  it("keeps the level curve", () => {
    expect(levelForXp(0).level).toBe(1);
    expect(levelForXp(99).level).toBe(1);
    expect(levelForXp(100).level).toBe(2);
    expect(levelForXp(1000)).toMatchObject({ level: 5, xpIntoLevel: 0, xpForNextLevel: 500 });
  });

  it("forgives one missed week but restarts after a longer gap", () => {
    expect(nextWeeklyStreak({ weeklyStreak: 0, lastActiveWeek: null }, "2027-W03")).toEqual({ weeklyStreak: 1, lastActiveWeek: "2027-W03" });
    expect(nextWeeklyStreak({ weeklyStreak: 3, lastActiveWeek: "2027-W03" }, "2027-W03").weeklyStreak).toBe(3);
    expect(nextWeeklyStreak({ weeklyStreak: 3, lastActiveWeek: "2027-W03" }, "2027-W04").weeklyStreak).toBe(4);
    expect(nextWeeklyStreak({ weeklyStreak: 3, lastActiveWeek: "2027-W03" }, "2027-W05").weeklyStreak).toBe(4);
    expect(nextWeeklyStreak({ weeklyStreak: 3, lastActiveWeek: "2027-W03" }, "2027-W06").weeklyStreak).toBe(1);
  });

  it("scales quiz XP by score", () => {
    expect(quizCompleteXp(0, 10)).toBe(5);
    expect(quizCompleteXp(5, 10)).toBe(18);
    expect(quizCompleteXp(10, 10)).toBe(30);
  });
});

describe("award", () => {
  it("writes the ledger and stats", async () => {
    const u = await createTestUser(t.db);
    const result = await award(u.id, { xp: 20, coins: 10 }, "lesson_complete", { refType: "lesson", refId: "l1" });
    expect(result).toEqual({ xp: 20, coins: 10, levelUp: false, newLevel: 1 });
    expect(await getStats(u.id)).toMatchObject({ xp: 20, coins: 10, level: 1, weeklyStreak: 1 });
    const entries = await getLedger(u.id);
    expect(entries.map((e) => [e.currency, e.amount, e.reason, e.refId]).sort()).toEqual([
      ["coins", 10, "lesson_complete", "l1"],
      ["xp", 20, "lesson_complete", "l1"],
    ]);
  });

  it("applies the reason's daily cap from REWARDS (per club day)", async () => {
    const u = await createTestUser(t.db);
    const cap = REWARDS.forum_post.dailyCap!.xp!; // 15 XP / day
    const now = new Date("2027-02-02T20:00:00Z");
    let total = 0;
    for (let i = 0; i < 7; i++) total += (await award(u.id, REWARDS.forum_post, "forum_post", { now })).xp;
    expect(total).toBe(cap);
    // The next club day starts fresh.
    const tomorrow = new Date("2027-02-03T20:00:00Z");
    expect((await award(u.id, REWARDS.forum_post, "forum_post", { now: tomorrow })).xp).toBe(REWARDS.forum_post.xp);
  });

  it("supports explicit caps, no caps, and one-time rewards", async () => {
    const u = await createTestUser(t.db);
    expect((await award(u.id, { xp: 50 }, "game_played", { dailyCap: { xp: 30 } })).xp).toBe(30);
    expect((await award(u.id, { coins: 999 }, "farm_sell", { dailyCap: null })).coins).toBe(999);
    const once = { refType: "lesson", refId: "intro", once: true } as const;
    expect((await award(u.id, REWARDS.lesson_complete, "lesson_complete", once)).xp).toBe(20);
    expect((await award(u.id, REWARDS.lesson_complete, "lesson_complete", once)).xp).toBe(0);
  });

  it("gives guests and banned users nothing", async () => {
    const guest = await createTestUser(t.db, { role: "guest" });
    const banned = await createTestUser(t.db, { banned: true });
    expect((await award(guest.id, { xp: 50, coins: 5 }, "lesson_complete")).xp).toBe(0);
    expect((await award(banned.id, { xp: 50, coins: 5 }, "lesson_complete")).coins).toBe(0);
    expect(await t.db.select().from(ledger)).toHaveLength(0);
  });

  it("levels up with a notification and milestone badge (+ its coin bonus)", async () => {
    const u = await createTestUser(t.db, { xp: 990 });
    const result = await award(u.id, { xp: 20 }, "admin_grant");
    expect(result).toMatchObject({ xp: 20, levelUp: true, newLevel: 5 });
    const badges = await t.db.select().from(userBadges).where(eq(userBadges.userId, u.id));
    expect(badges.map((b) => b.badgeId)).toEqual(["level-5"]);
    const notes = await t.db.select().from(notifications).where(eq(notifications.userId, u.id));
    expect(notes.map((n) => n.type).sort()).toEqual(["badge", "level_up"]);
    expect((await getStats(u.id)).coins).toBe(25); // level-5 badge bonus
  });

  it("awards the 4-week streak badge", async () => {
    const u = await createTestUser(t.db);
    for (const day of ["2027-01-05", "2027-01-12", "2027-01-26", "2027-02-02"]) {
      await award(u.id, { xp: 1 }, "daily_login", { now: new Date(`${day}T20:00:00Z`) });
    }
    const stats = await getTestStats(t.db, u.id);
    expect(stats?.weeklyStreak).toBe(4);
    const [badge] = await t.db
      .select()
      .from(userBadges)
      .where(and(eq(userBadges.userId, u.id), eq(userBadges.badgeId, "streak-4")));
    expect(badge).toBeDefined();
  });
});

describe("spendCoins", () => {
  it("spends atomically and refuses to go negative", async () => {
    const u = await createTestUser(t.db, { coins: 30 });
    expect(await spendCoins(u.id, 20, "shop_purchase", { refType: "item", refId: "seed-carrot" })).toEqual({ coins: 10 });
    await expect(spendCoins(u.id, 11, "shop_purchase")).rejects.toBeInstanceOf(UserFacingError);
    await expect(spendCoins(u.id, 11, "shop_purchase")).rejects.toThrow(/Not enough coins/);
    expect((await getStats(u.id)).coins).toBe(10);
    const spent = await t.db.select().from(ledger).where(eq(ledger.userId, u.id));
    expect(spent.map((e) => e.amount)).toEqual([-20]);
  });
});

describe("leaderboard", () => {
  it("only lists members who opted in, and only while enabled", async () => {
    const shy = await createTestUser(t.db, { xp: 500 });
    const proud = await createTestUser(t.db, { xp: 300 });
    await setLeaderboardOptIn(proud.id, true);
    const rows = await getXpLeaderboard(10);
    expect(rows.map((r) => r.userId)).toEqual([proud.id]);
    expect(rows[0]).toMatchObject({ rank: 1, xp: 300, level: 3 });
    expect(rows.some((r) => r.userId === shy.id)).toBe(false);
    await setTestSetting(t.db, "leaderboardsEnabled", false);
    expect(await getXpLeaderboard(10, { db: t.db })).toEqual([]);
  });
});
