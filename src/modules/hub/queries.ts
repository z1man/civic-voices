import "server-only";
import { and, desc, eq, isNull, sql, type SQL } from "drizzle-orm";
import { cache } from "react";
import { db as defaultDb, type Database } from "@/db";
import { ledger, notifications, user } from "@/db/schema";
import { can } from "@/lib/auth/permissions";
import { toAvatar } from "@/lib/auth/session-user";
import { ROLES, type AvatarConfig, type Role, type SessionUser } from "@/lib/auth/types";
import { getUserBadges, type EarnedBadge } from "@/lib/badges";
import { getLedger, getStats, type UserStats } from "@/lib/economy";
import { getUnreadCount, listNotifications, type NotificationItem } from "@/lib/notifications";
import { getSetting } from "@/lib/settings";
import { clubDayKey } from "@/lib/time";
import { getNextMeetingOverview, hasMeetings } from "@/modules/meetings/queries";
import { NOTIFICATIONS_PAGE_SIZE, XP_HISTORY_LIMIT } from "./config";
import {
  ledgerEvents,
  listedEvents,
  normalizeUsernameParam,
  summarizeNextMeeting,
  type MeetingSummary,
  type NotificationFilter,
  type XpEvent,
} from "./service";

/**
 * Hub Data Access Layer. Every read that touches private data takes the viewer and decides what
 * they may see here (not in the page): stats, coins, streaks and XP history are visible only to the
 * member themselves and to admins (`users.manage`). Emails are never selected.
 */

type DbOpts = { db?: Database };

/** Newest first (`getUserBadges` returns oldest first). */
function newestFirst(badges: EarnedBadge[]): EarnedBadge[] {
  return [...badges].sort((a, b) => b.awardedAt.getTime() - a.awardedAt.getTime());
}

// ---------------------------------------------------------------------------------------------
// Daily check-in
// ---------------------------------------------------------------------------------------------

/** True once today's (club day) hub check-in reward has been granted. */
export async function hasClaimedDailyVisit(userId: string, opts: DbOpts & { now?: Date } = {}): Promise<boolean> {
  const database = opts.db ?? defaultDb;
  const rows = await database
    .select({ id: ledger.id })
    .from(ledger)
    .where(
      and(
        eq(ledger.userId, userId),
        eq(ledger.reason, "daily_login"),
        eq(ledger.refType, "club_day"),
        eq(ledger.refId, clubDayKey(opts.now ?? new Date())),
      ),
    )
    .limit(1);
  return rows.length > 0;
}

// ---------------------------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------------------------

export type HubDashboard = {
  stats: UserStats;
  /** Earned badges, newest first. */
  badges: EarnedBadge[];
  notifications: NotificationItem[];
  unreadCount: number;
  /** Show the once-a-day check-in reward (members who earn rewards and haven't claimed today). */
  canClaimDaily: boolean;
  /** The meeting the greeting mentions ("Club meets today at …"). */
  taglineMeeting: TaglineMeeting | null;
};

export async function getHubDashboard(viewer: SessionUser, opts: DbOpts & { now?: Date } = {}): Promise<HubDashboard> {
  const earns = can(viewer, "rewards.earn");
  const [stats, badges, recent, unreadCount, claimed, taglineMeeting] = await Promise.all([
    getStats(viewer.id, { db: opts.db, now: opts.now }),
    getUserBadges(viewer.id, { db: opts.db }),
    listNotifications(viewer.id, { limit: 3, db: opts.db }),
    getUnreadCount(viewer.id, { db: opts.db }),
    earns ? hasClaimedDailyVisit(viewer.id, opts) : Promise.resolve(true),
    getTaglineMeeting(opts.now ?? new Date(), opts),
  ]);
  return { stats, badges: newestFirst(badges), notifications: recent, unreadCount, canClaimDaily: earns && !claimed, taglineMeeting };
}

export type TaglineMeeting = Pick<MeetingSummary, "status" | "start">;

/**
 * The meeting the hub greeting mentions: the next scheduled meeting from the meetings module, so a
 * cancelled club day or a special meeting reads right. Falls back to the `CLUB` schedule before the
 * meetings table has rows or when it can't be read (like `NextMeetingCard`). Never throws.
 */
export async function getTaglineMeeting(now: Date = new Date(), opts: DbOpts = {}): Promise<TaglineMeeting | null> {
  try {
    const next = await getNextMeetingOverview(now, opts);
    if (next) return { status: next.phase === "live" || next.phase === "today" ? next.phase : "upcoming", start: next.meeting.startsAt };
    if (await hasMeetings(opts)) return null;
  } catch (error) {
    console.error("[hub] couldn't load the next meeting for the greeting; using the club schedule", error);
  }
  return summarizeNextMeeting(now);
}

// ---------------------------------------------------------------------------------------------
// Achievements (always the viewer's own data)
// ---------------------------------------------------------------------------------------------

export type HubAchievements = {
  stats: UserStats;
  badges: EarnedBadge[];
  /** Private XP history: one event per award, newest first. */
  history: XpEvent[];
  /** True when the ledger had more rows than were loaded. */
  historyTruncated: boolean;
};

export async function getAchievements(viewer: SessionUser, opts: DbOpts = {}): Promise<HubAchievements> {
  const [stats, badges, rows] = await Promise.all([
    getStats(viewer.id, { db: opts.db }),
    getUserBadges(viewer.id, { db: opts.db }),
    getLedger(viewer.id, XP_HISTORY_LIMIT + 1, { db: opts.db }),
  ]);
  const truncated = rows.length > XP_HISTORY_LIMIT;
  let history = ledgerEvents(truncated ? rows.slice(0, XP_HISTORY_LIMIT) : rows);
  // The oldest loaded award may be missing its other currency row — drop it rather than show half.
  if (truncated && history.length > 1) history = history.slice(0, -1);
  return { stats, badges: newestFirst(badges), history: listedEvents(history), historyTruncated: truncated };
}

// ---------------------------------------------------------------------------------------------
// Notifications page
// ---------------------------------------------------------------------------------------------

export type NotificationsPage = {
  items: NotificationItem[];
  unreadCount: number;
  /** Cursor (a notification id) for the next, older page — null on the last page. */
  nextCursor: string | null;
};

/**
 * One page of the member's notifications, newest first. Keyset pagination on (created_at, id) so
 * rows written in the same transaction (identical timestamps) are never skipped; the cursor row's
 * timestamp is compared inside Postgres to keep microsecond precision.
 */
export async function listNotificationsPage(
  userId: string,
  opts: DbOpts & { filter?: NotificationFilter; before?: string | null; limit?: number } = {},
): Promise<NotificationsPage> {
  const database = opts.db ?? defaultDb;
  const limit = Math.min(Math.max(opts.limit ?? NOTIFICATIONS_PAGE_SIZE, 1), 100);
  const conditions: SQL[] = [eq(notifications.userId, userId)];
  if (opts.filter === "unread") conditions.push(isNull(notifications.readAt));
  if (opts.before) {
    conditions.push(
      sql`(${notifications.createdAt}, ${notifications.id}) < (select c.created_at, c.id from notifications c where c.id = ${opts.before} and c.user_id = ${userId})`,
    );
  }
  const [rows, unreadCount] = await Promise.all([
    database
      .select({
        id: notifications.id,
        type: notifications.type,
        title: notifications.title,
        body: notifications.body,
        href: notifications.href,
        emoji: notifications.emoji,
        readAt: notifications.readAt,
        createdAt: notifications.createdAt,
      })
      .from(notifications)
      .where(and(...conditions))
      .orderBy(desc(notifications.createdAt), desc(notifications.id))
      .limit(limit + 1),
    getUnreadCount(userId, { db: database }),
  ]);
  const items = rows.slice(0, limit);
  return { items, unreadCount, nextCursor: rows.length > limit ? items[items.length - 1].id : null };
}

// ---------------------------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------------------------

export type HubSettings = {
  joinedAt: Date | null;
  leaderboardOptIn: boolean;
  /** The club-wide switch (admins can pause all leaderboards). */
  leaderboardsEnabled: boolean;
};

export async function getHubSettings(viewer: SessionUser, opts: DbOpts = {}): Promise<HubSettings> {
  const database = opts.db ?? defaultDb;
  const [[account], stats, leaderboardsEnabled] = await Promise.all([
    database.select({ createdAt: user.createdAt }).from(user).where(eq(user.id, viewer.id)).limit(1),
    getStats(viewer.id, { db: opts.db }),
    getSetting("leaderboardsEnabled", { db: opts.db }),
  ]);
  return { joinedAt: account?.createdAt ?? null, leaderboardOptIn: stats.leaderboardOptIn, leaderboardsEnabled };
}

// ---------------------------------------------------------------------------------------------
// Profiles (/u/[username])
// ---------------------------------------------------------------------------------------------

/** What any signed-in member may see about another member. Never contains an email. */
export type PublicProfile = {
  id: string;
  username: string;
  displayName: string;
  avatar: AvatarConfig;
  role: Role;
  grade: number | null;
  joinedAt: Date;
  /** Paused accounts are only shown to admins. */
  paused: boolean;
};

function toRole(value: string | null | undefined): Role {
  return (ROLES as readonly string[]).includes(value ?? "") ? (value as Role) : "guest";
}

/** Look up a profile by a raw route param (uncached). Null for invalid or unknown usernames. */
export async function findPublicProfile(rawUsername: string, opts: DbOpts = {}): Promise<PublicProfile | null> {
  const username = normalizeUsernameParam(rawUsername);
  if (!username) return null;
  const database = opts.db ?? defaultDb;
  const [row] = await database
    .select({
      id: user.id,
      username: user.username,
      name: user.name,
      avatar: user.avatar,
      role: user.role,
      grade: user.grade,
      createdAt: user.createdAt,
      banned: user.banned,
      banExpires: user.banExpires,
    })
    .from(user)
    .where(eq(user.username, username))
    .limit(1);
  if (!row) return null;
  const paused = row.banned && (!row.banExpires || row.banExpires.getTime() > Date.now());
  return {
    id: row.id,
    username: row.username,
    displayName: row.name,
    avatar: toAvatar(row.avatar),
    role: toRole(row.role),
    grade: row.grade ?? null,
    joinedAt: row.createdAt,
    paused,
  };
}

/** Per-request cached lookup (shared by `generateMetadata` and the page). */
export const getPublicProfile = cache((rawUsername: string) => findPublicProfile(rawUsername));

export type ProfileView = {
  profile: PublicProfile;
  isSelf: boolean;
  /** Self or admin: may see level, XP, coins, streak and XP history. */
  canSeePrivate: boolean;
  /** Earned badges (public to members), newest first. */
  badges: EarnedBadge[];
  /** Present only when `canSeePrivate`. The list of recent XP gives away quiz scores, so nobody else gets it, not even the advisor. */
  private: { stats: UserStats; recentXp: XpEvent[] | null } | null;
};

/**
 * Everything the profile page may show to `viewer`. Returns null when the profile doesn't exist or
 * is paused (paused profiles stay visible to admins).
 */
export async function getProfileView(
  viewer: SessionUser,
  rawUsername: string,
  opts: DbOpts & { profile?: PublicProfile | null } = {},
): Promise<ProfileView | null> {
  const profile = opts.profile !== undefined ? opts.profile : await findPublicProfile(rawUsername, opts);
  if (!profile) return null;
  const isSelf = viewer.id === profile.id;
  const isAdmin = can(viewer, "users.manage");
  if (profile.paused && !isAdmin && !isSelf) return null;
  const canSeePrivate = isSelf || isAdmin;

  const [badges, privateData] = await Promise.all([
    getUserBadges(profile.id, { db: opts.db }),
    canSeePrivate
      ? Promise.all([getStats(profile.id, { db: opts.db }), isSelf ? getLedger(profile.id, 24, { db: opts.db }) : null]).then(([stats, rows]) => ({
          stats,
          recentXp: rows && listedEvents(ledgerEvents(rows)).slice(0, 6),
        }))
      : Promise.resolve(null),
  ]);
  return { profile, isSelf, canSeePrivate, badges: newestFirst(badges), private: privateData };
}
