import "server-only";
import { and, desc, eq, gt, gte, ne, sql } from "drizzle-orm";
import { db as defaultDb, type Database } from "@/db";
import { ledger, user, userStats } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { can } from "@/lib/auth/permissions";
import type { AvatarConfig, SessionUser } from "@/lib/auth/types";
import { awardBadge } from "@/lib/badges";
import { LEVEL_BADGES, STREAK_BADGES } from "@/lib/badges/catalog";
import { notify } from "@/lib/notifications";
import { getSetting } from "@/lib/settings";
import { audit } from "@/lib/audit";
import { levelForXp } from "@/lib/levels";
import { clubDayStart, clubWeekKey, weeksBetween } from "@/lib/time";

/**
 * XP / coins economy. Healthy-gamification rules (docs/ARCHITECTURE.md § Safety):
 * rewards are encouraging and never punitive, streaks are weekly and forgiving, guests earn nothing,
 * progress is private, and leaderboards are opt-in.
 */

export type RewardReason =
  | "lesson_complete"
  | "course_complete"
  | "quiz_complete"
  | "quiz_perfect"
  | "daily_challenge"
  | "live_quiz"
  | "meeting_rsvp"
  | "meeting_attend"
  | "forum_post"
  | "forum_reply"
  | "qa_question"
  | "qa_answer"
  | "qa_answer_accepted"
  | "blog_published"
  | "speech_logged"
  | "feedback_given"
  | "writing_submitted"
  | "peer_review"
  | "volunteer_hours"
  | "class_attend"
  | "assignment_submitted"
  | "event_register"
  | "event_attend"
  | "resource_shared"
  | "yearbook_signature"
  | "game_played"
  | "farm_harvest"
  | "farm_help"
  | "farm_sell"
  | "kitchen_cook"
  | "kitchen_order"
  | "daily_login"
  | "badge"
  | "admin_grant"
  | "shop_purchase";

export type RewardAmounts = { xp?: number; coins?: number };
export type DailyCap = { xp?: number; coins?: number };

export type RewardRule = {
  xp: number;
  coins: number;
  /** Max earned per club day for this reason (applied automatically by `award`). */
  dailyCap?: DailyCap;
  note: string;
};

/**
 * Recommended amounts per reason. Usage: `award(user.id, REWARDS.forum_post, "forum_post", { refType, refId })`.
 * `award` applies `dailyCap` automatically (override with `opts.dailyCap`, or `null` for none).
 *
 * Reasons that trade items for coins (`farm_sell`, `kitchen_order`) and admin-approved rewards
 * (`volunteer_hours`, `admin_grant`) have no cap — compute the amount and pass it explicitly.
 * Use `once: true` + `refType`/`refId` for one-time rewards (e.g. each lesson only rewards once).
 */
export const REWARDS: Record<RewardReason, RewardRule> = {
  lesson_complete: { xp: 20, coins: 10, dailyCap: { xp: 200, coins: 100 }, note: "Finish a lesson. Use once: true with refType 'lesson'." },
  course_complete: { xp: 100, coins: 50, note: "Finish every lesson in a course. Use once: true with refType 'course'." },
  quiz_complete: { xp: 5, coins: 5, dailyCap: { xp: 150, coins: 50 }, note: "Use quizCompleteXp(correct, total) for 5–30 XP by score." },
  quiz_perfect: { xp: 10, coins: 10, dailyCap: { xp: 50, coins: 50 }, note: "Bonus on top of quiz_complete for 100%." },
  daily_challenge: { xp: 15, coins: 10, dailyCap: { xp: 15, coins: 10 }, note: "Once per club day." },
  live_quiz: { xp: 10, coins: 5, dailyCap: { xp: 60, coins: 30 }, note: "For playing a live quiz (everyone, not just winners)." },
  meeting_rsvp: { xp: 2, coins: 0, dailyCap: { xp: 10 }, note: "RSVP to a meeting. Use once: true with refType 'meeting'." },
  meeting_attend: { xp: 30, coins: 20, dailyCap: { xp: 30, coins: 20 }, note: "Checked in at a meeting. Use once: true with refType 'meeting'." },
  forum_post: { xp: 3, coins: 1, dailyCap: { xp: 15, coins: 5 }, note: "Start a thread." },
  forum_reply: { xp: 2, coins: 1, dailyCap: { xp: 10, coins: 5 }, note: "Reply in a thread." },
  qa_question: { xp: 3, coins: 1, dailyCap: { xp: 9, coins: 3 }, note: "Ask a question." },
  qa_answer: { xp: 5, coins: 2, dailyCap: { xp: 25, coins: 10 }, note: "Answer a question." },
  qa_answer_accepted: { xp: 20, coins: 15, dailyCap: { xp: 60, coins: 45 }, note: "Your answer was accepted. Use once: true with refType 'qa_answer'." },
  blog_published: { xp: 50, coins: 30, note: "A post you wrote was published. Use once: true with refType 'blog_post'." },
  speech_logged: { xp: 15, coins: 10, dailyCap: { xp: 45, coins: 30 }, note: "Log a practice speech." },
  feedback_given: { xp: 5, coins: 3, dailyCap: { xp: 25, coins: 15 }, note: "Give kind feedback on a speech." },
  writing_submitted: { xp: 15, coins: 10, dailyCap: { xp: 45, coins: 30 }, note: "Share a draft in the Writing Lab." },
  peer_review: { xp: 5, coins: 3, dailyCap: { xp: 25, coins: 15 }, note: "Review a classmate's draft." },
  volunteer_hours: { xp: 10, coins: 5, note: "Per approved hour — multiply by hours. Use once: true with refType 'volunteer_log'." },
  class_attend: { xp: 25, coins: 15, dailyCap: { xp: 50, coins: 30 }, note: "Marked present (or late) in a class session. Use once: true with refType 'class_session'." },
  assignment_submitted: { xp: 20, coins: 10, dailyCap: { xp: 60, coins: 30 }, note: "First time you turn in an assignment. Use once: true with refType 'assignment'." },
  event_register: { xp: 2, coins: 0, dailyCap: { xp: 10 }, note: "Sign up for an event. Use once: true with refType 'event'." },
  event_attend: { xp: 30, coins: 20, dailyCap: { xp: 60, coins: 40 }, note: "Attended an event. Use once: true with refType 'event'." },
  resource_shared: { xp: 8, coins: 4, dailyCap: { xp: 24, coins: 12 }, note: "A resource you shared was approved. Use once: true with refType 'resource'." },
  yearbook_signature: { xp: 2, coins: 1, dailyCap: { xp: 10, coins: 5 }, note: "Sign a yearbook page." },
  game_played: { xp: 2, coins: 0, dailyCap: { xp: 20 }, note: "Finish an arcade run (awarded by the arcade backend)." },
  farm_harvest: { xp: 3, coins: 0, dailyCap: { xp: 100 }, note: "XP per harvest — use the crop's `xp` from FARM_CROPS." },
  farm_help: { xp: 3, coins: 2, dailyCap: { xp: 15, coins: 10 }, note: "Water a classmate's plot." },
  farm_sell: { xp: 0, coins: 0, note: "Coins = sellPrice × qty (no cap: it is a trade)." },
  kitchen_cook: { xp: 5, coins: 0, dailyCap: { xp: 100 }, note: "XP per dish — use the recipe's `xp` from KITCHEN_RECIPES." },
  kitchen_order: { xp: 10, coins: 0, note: "Fill an order — coins = order reward (no cap: it is a trade)." },
  daily_login: { xp: 5, coins: 5, dailyCap: { xp: 5, coins: 5 }, note: "First visit to the hub each club day." },
  badge: { xp: 0, coins: 10, note: "Badge coin bonus (automatic, from the badge catalog)." },
  admin_grant: { xp: 0, coins: 0, note: "Advisor-entered amounts (see adminGrant)." },
  shop_purchase: { xp: 0, coins: 0, note: "Reason for spendCoins in shops." },
};

/** XP for finishing a quiz: 5 (any score) up to 30 (perfect). */
export function quizCompleteXp(correct: number, total: number): number {
  if (total <= 0) return 5;
  const ratio = Math.min(1, Math.max(0, correct / total));
  return 5 + Math.round(25 * ratio);
}

export type UserStats = {
  userId: string;
  xp: number;
  coins: number;
  level: number;
  /** XP earned inside the current level. */
  xpIntoLevel: number;
  /** XP needed to go from the current level to the next. */
  xpForNextLevel: number;
  /** 0..1 progress toward the next level. */
  levelProgress: number;
  /** Consecutive club weeks with activity (forgiving: one missed week does not reset). */
  weeklyStreak: number;
  leaderboardOptIn: boolean;
};

/** Level n starts at 50 * (n-1) * n XP: L1=0, L2=100, L3=300, L4=600, L5=1000, ... (client-safe copy: `@/lib/levels`) */
export { levelForXp, xpForLevel } from "./levels";

/**
 * Weekly streak after activity in `week` (a `clubWeekKey`). Consecutive weeks add one; a single
 * missed week is forgiven (still adds one); a longer gap restarts at 1.
 */
export function nextWeeklyStreak(
  prev: { weeklyStreak: number; lastActiveWeek: string | null },
  week: string,
): { weeklyStreak: number; lastActiveWeek: string } {
  if (!prev.lastActiveWeek) return { weeklyStreak: 1, lastActiveWeek: week };
  const gap = weeksBetween(prev.lastActiveWeek, week);
  if (!Number.isFinite(gap) || gap < 0) return { weeklyStreak: Math.max(1, prev.weeklyStreak), lastActiveWeek: prev.lastActiveWeek };
  if (gap === 0) return { weeklyStreak: Math.max(1, prev.weeklyStreak), lastActiveWeek: week };
  if (gap <= 2) return { weeklyStreak: prev.weeklyStreak + 1, lastActiveWeek: week };
  return { weeklyStreak: 1, lastActiveWeek: week };
}

/** The streak to display "now": 0 once more than one week has been missed. */
export function currentWeeklyStreak(stats: { weeklyStreak: number; lastActiveWeek: string | null }, now: Date = new Date()): number {
  if (!stats.lastActiveWeek) return 0;
  const gap = weeksBetween(stats.lastActiveWeek, clubWeekKey(now));
  return Number.isFinite(gap) && gap <= 2 ? stats.weeklyStreak : 0;
}

export type AwardOptions = {
  /** What caused the reward, e.g. refType "lesson", refId "<lessonId>" (stored on the ledger). */
  refType?: string;
  refId?: string;
  /** Override the per-day cap for this reason (defaults to `REWARDS[reason].dailyCap`; `null` = no cap). */
  dailyCap?: DailyCap | null;
  /** Only reward once per (user, reason, refType, refId). Requires refType + refId. */
  once?: boolean;
  /** Run inside this transaction/database (e.g. your module's `tx`). */
  db?: Database;
  /** Skip notifications/badges for level-ups and streaks (used internally). */
  quiet?: boolean;
  /** Clock override for tests. */
  now?: Date;
};

export type AwardResult = {
  /** XP actually granted (after caps). */
  xp: number;
  /** Coins actually granted (after caps). */
  coins: number;
  levelUp: boolean;
  newLevel: number;
};

function positiveInt(value: number | undefined): number {
  if (!value || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.floor(value));
}

/**
 * Grant XP and/or coins. Writes the ledger and `user_stats` in one transaction, applies daily caps
 * (club timezone), updates the weekly streak, and — after a level-up or streak milestone — sends a
 * notification and awards milestone badges. Guests and banned users get nothing (returns zeros).
 *
 * ```ts
 * const r = await award(user.id, REWARDS.lesson_complete, "lesson_complete", { refType: "lesson", refId: lesson.id, once: true });
 * if (r.levelUp) toast(`Level ${r.newLevel}!`)
 * ```
 */
export async function award(userId: string, amounts: RewardAmounts, reason: RewardReason, opts: AwardOptions = {}): Promise<AwardResult> {
  const database = opts.db ?? defaultDb;
  const now = opts.now ?? new Date();
  if (opts.once && (!opts.refType || !opts.refId)) throw new Error("award(): `once` needs both refType and refId");
  const requested = { xp: positiveInt(amounts.xp), coins: positiveInt(amounts.coins) };

  const [account] = await database
    .select({ role: user.role, banned: user.banned, consentStatus: user.consentStatus })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  if (!account || !can(account, "rewards.earn")) {
    return { xp: 0, coins: 0, levelUp: false, newLevel: 1 };
  }

  const cap = opts.dailyCap === undefined ? REWARDS[reason]?.dailyCap : opts.dailyCap;
  const dayStart = clubDayStart(now);
  const week = clubWeekKey(now);

  const outcome = await database.transaction(async (tx) => {
    await tx.insert(userStats).values({ userId }).onConflictDoNothing();
    // Lock the stats row: serializes concurrent awards for this user (caps stay exact).
    const [stats] = await tx.select().from(userStats).where(eq(userStats.userId, userId)).for("update");

    if (opts.once && opts.refType && opts.refId) {
      const [existing] = await tx
        .select({ id: ledger.id })
        .from(ledger)
        .where(and(eq(ledger.userId, userId), eq(ledger.reason, reason), eq(ledger.refType, opts.refType), eq(ledger.refId, opts.refId)))
        .limit(1);
      if (existing) return { granted: { xp: 0, coins: 0 }, stats, streak: { weeklyStreak: stats.weeklyStreak, lastActiveWeek: stats.lastActiveWeek } };
    }

    const granted = { ...requested };
    for (const currency of ["xp", "coins"] as const) {
      const limit = cap?.[currency];
      if (limit === undefined || granted[currency] === 0) continue;
      const [row] = await tx
        .select({ total: sql<number>`coalesce(sum(${ledger.amount}), 0)::int` })
        .from(ledger)
        .where(
          and(
            eq(ledger.userId, userId),
            eq(ledger.reason, reason),
            eq(ledger.currency, currency),
            gte(ledger.createdAt, dayStart),
            gt(ledger.amount, 0),
          ),
        );
      granted[currency] = Math.max(0, Math.min(granted[currency], limit - Number(row?.total ?? 0)));
    }

    const entries = (["xp", "coins"] as const)
      .filter((currency) => granted[currency] > 0)
      .map((currency) => ({
        userId,
        currency,
        amount: granted[currency],
        reason,
        refType: opts.refType ?? null,
        refId: opts.refId ?? null,
        createdAt: now,
      }));
    if (entries.length) await tx.insert(ledger).values(entries);

    // Any reward attempt counts as activity for the weekly streak (even when capped).
    const streak = nextWeeklyStreak(stats, week);
    await tx
      .update(userStats)
      .set({
        xp: sql`${userStats.xp} + ${granted.xp}`,
        coins: sql`${userStats.coins} + ${granted.coins}`,
        weeklyStreak: streak.weeklyStreak,
        lastActiveWeek: streak.lastActiveWeek,
        updatedAt: now,
      })
      .where(eq(userStats.userId, userId));
    return { granted, stats, streak };
  });

  const before = levelForXp(outcome.stats.xp).level;
  const newLevel = levelForXp(outcome.stats.xp + outcome.granted.xp).level;
  const levelUp = newLevel > before;

  if (!opts.quiet) {
    if (levelUp) {
      await notify(
        userId,
        {
          type: "level_up",
          title: `You reached level ${newLevel}!`,
          body: "Keep learning, speaking up, and helping out — every bit counts.",
          href: "/hub/achievements",
          emoji: "glowing-star",
        },
        { db: database },
      );
      for (const milestone of LEVEL_BADGES) {
        if (before < milestone.level && newLevel >= milestone.level) await awardBadge(userId, milestone.badgeId, { db: database });
      }
    }
    const streakBefore = outcome.stats.weeklyStreak;
    for (const milestone of STREAK_BADGES) {
      if (streakBefore < milestone.weeks && outcome.streak.weeklyStreak >= milestone.weeks) {
        await awardBadge(userId, milestone.badgeId, { db: database });
      }
    }
  }

  return { xp: outcome.granted.xp, coins: outcome.granted.coins, levelUp, newLevel };
}

/**
 * Spend coins (e.g. buying seeds). Atomic: throws `UserFacingError` and changes nothing when the
 * balance is too low. Returns the new balance.
 */
export async function spendCoins(
  userId: string,
  amount: number,
  reason: RewardReason,
  opts: { refType?: string; refId?: string; db?: Database } = {},
): Promise<{ coins: number }> {
  const cost = positiveInt(amount);
  if (cost === 0) throw new UserFacingError("That doesn't cost anything.");
  const database = opts.db ?? defaultDb;
  return database.transaction(async (tx) => {
    await tx.insert(userStats).values({ userId }).onConflictDoNothing();
    const [stats] = await tx.select({ coins: userStats.coins }).from(userStats).where(eq(userStats.userId, userId)).for("update");
    if (stats.coins < cost) {
      throw new UserFacingError(`Not enough coins — this costs ${cost} and you have ${stats.coins}.`);
    }
    await tx.insert(ledger).values({
      userId,
      currency: "coins",
      amount: -cost,
      reason,
      refType: opts.refType ?? null,
      refId: opts.refId ?? null,
    });
    const [updated] = await tx
      .update(userStats)
      .set({ coins: sql`${userStats.coins} - ${cost}`, updatedAt: new Date() })
      .where(eq(userStats.userId, userId))
      .returning({ coins: userStats.coins });
    return { coins: updated.coins };
  });
}

/** XP, coins, level and (current) weekly streak. Zeros for users without a stats row. Private data. */
export async function getStats(userId: string, opts: { db?: Database; now?: Date } = {}): Promise<UserStats> {
  const database = opts.db ?? defaultDb;
  const [row] = await database.select().from(userStats).where(eq(userStats.userId, userId)).limit(1);
  const xp = row?.xp ?? 0;
  const l = levelForXp(xp);
  return {
    userId,
    xp,
    coins: row?.coins ?? 0,
    level: l.level,
    xpIntoLevel: l.xpIntoLevel,
    xpForNextLevel: l.xpForNextLevel,
    levelProgress: l.progress,
    weeklyStreak: row ? currentWeeklyStreak(row, opts.now) : 0,
    leaderboardOptIn: row?.leaderboardOptIn ?? false,
  };
}

export type LedgerEntry = {
  id: string;
  currency: "xp" | "coins";
  amount: number;
  reason: string;
  refType: string | null;
  refId: string | null;
  createdAt: Date;
};

/** Newest-first ledger entries for a user (their own history page / admin view). */
export async function getLedger(userId: string, limit = 50, opts: { db?: Database } = {}): Promise<LedgerEntry[]> {
  const database = opts.db ?? defaultDb;
  return database
    .select({
      id: ledger.id,
      currency: ledger.currency,
      amount: ledger.amount,
      reason: ledger.reason,
      refType: ledger.refType,
      refId: ledger.refId,
      createdAt: ledger.createdAt,
    })
    .from(ledger)
    .where(eq(ledger.userId, userId))
    .orderBy(desc(ledger.createdAt))
    .limit(Math.min(Math.max(limit, 1), 500));
}

/** Opt in/out of leaderboards (members choose; default is out). */
export async function setLeaderboardOptIn(userId: string, optIn: boolean, opts: { db?: Database } = {}): Promise<void> {
  const database = opts.db ?? defaultDb;
  await database
    .insert(userStats)
    .values({ userId, leaderboardOptIn: optIn })
    .onConflictDoUpdate({ target: userStats.userId, set: { leaderboardOptIn: optIn, updatedAt: new Date() } });
}

export type XpLeaderboardRow = {
  rank: number;
  userId: string;
  username: string;
  displayName: string;
  avatar: AvatarConfig;
  xp: number;
  level: number;
};

/**
 * XP leaderboard of members who opted in (empty when the `leaderboardsEnabled` setting is off).
 * Guests and banned users are never listed.
 */
export async function getXpLeaderboard(limit = 10, opts: { db?: Database } = {}): Promise<XpLeaderboardRow[]> {
  const database = opts.db ?? defaultDb;
  if (!(await getSetting("leaderboardsEnabled", { db: opts.db }))) return [];
  const rows = await database
    .select({ userId: user.id, username: user.username, displayName: user.name, avatar: user.avatar, xp: userStats.xp })
    .from(userStats)
    .innerJoin(user, eq(user.id, userStats.userId))
    .where(and(eq(userStats.leaderboardOptIn, true), eq(user.banned, false), ne(user.role, "guest"), gt(userStats.xp, 0)))
    .orderBy(desc(userStats.xp), user.username)
    .limit(Math.min(Math.max(limit, 1), 100));
  return rows.map((row, index) => ({ ...row, rank: index + 1, level: levelForXp(row.xp).level }));
}

/**
 * Advisor grant (e.g. for an offline contribution). Requires `users.manage`; audited.
 */
export async function adminGrant(
  actor: SessionUser,
  userId: string,
  amounts: RewardAmounts,
  note: string,
  opts: { db?: Database } = {},
): Promise<AwardResult> {
  if (!can(actor, "users.manage")) throw new UserFacingError("Only the advisor can grant rewards.");
  const result = await award(userId, amounts, "admin_grant", { dailyCap: null, refType: "admin", refId: actor.id, db: opts.db });
  await audit(actor.id, "economy.granted", { targetType: "user", targetId: userId, meta: { ...result, note: note.slice(0, 200) } }, { db: opts.db });
  return result;
}
