/**
 * Shared Civic Voices tables (invites, stats/ledger, badges, inventory, notifications, reports,
 * audit log, settings, rate limits). Services in `src/lib/**` own the writes — modules should call
 * those services instead of writing these tables directly.
 *
 * Relative imports only: drizzle-kit loads this file outside Next.js.
 */
import { sql } from "drizzle-orm";
import { boolean, index, integer, jsonb, pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import type { Role } from "../../lib/auth/types";
import type { ReportSnapshot } from "../../lib/moderation/types";
import { user } from "./auth";

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());
const createdAt = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();

/** Invite codes — the only way to create an account. See `src/lib/auth/invites.ts`. */
export const invites = pgTable(
  "invites",
  {
    id: id(),
    /** Canonical form, e.g. "CIVIC-7KQ2-M9XP" (see `@/lib/codes`). */
    code: text("code").notNull().unique(),
    /** Role granted on sign-up (never "admin"). */
    role: text("role").$type<Role>().notNull().default("member"),
    maxUses: integer("max_uses").notNull().default(1),
    uses: integer("uses").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    /** Admin-only note, e.g. "Spring 2027 cohort". */
    note: text("note"),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("invites_created_by_idx").on(t.createdBy)],
);

/** One row per user: XP/coin balances and the weekly streak. Written by `@/lib/economy`. */
export const userStats = pgTable("user_stats", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  xp: integer("xp").notNull().default(0),
  coins: integer("coins").notNull().default(0),
  /** Consecutive active club weeks (forgiving: one missed week does not reset it). */
  weeklyStreak: integer("weekly_streak").notNull().default(0),
  /** Last active club week, e.g. "2027-W02" (see `clubWeekKey`). */
  lastActiveWeek: text("last_active_week"),
  /** Leaderboards are opt-in (default false). */
  leaderboardOptIn: boolean("leaderboard_opt_in").notNull().default(false),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

/** Append-only XP/coin ledger. One row per currency per award/spend. */
export const ledger = pgTable(
  "ledger",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    currency: text("currency").$type<"xp" | "coins">().notNull(),
    /** Positive for awards, negative for spending. */
    amount: integer("amount").notNull(),
    /** A `RewardReason` from `@/lib/economy`. */
    reason: text("reason").notNull(),
    /** Optional pointer to what caused the entry, e.g. refType "lesson", refId "<lessonId>". */
    refType: text("ref_type"),
    refId: text("ref_id"),
    createdAt: createdAt(),
  },
  (t) => [
    index("ledger_user_reason_created_idx").on(t.userId, t.reason, t.createdAt),
    index("ledger_user_created_idx").on(t.userId, t.createdAt),
  ],
);

/** Badges a user has earned (catalog in `@/lib/badges/catalog`). */
export const userBadges = pgTable(
  "user_badges",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    badgeId: text("badge_id").notNull(),
    awardedAt: timestamp("awarded_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [primaryKey({ name: "user_badges_pk", columns: [t.userId, t.badgeId] }), index("user_badges_badge_idx").on(t.badgeId)],
);

/** Item quantities (catalog in `@/lib/items/catalog`). Rows with qty 0 are deleted. */
export const inventory = pgTable(
  "inventory",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    itemId: text("item_id").notNull(),
    qty: integer("qty").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [primaryKey({ name: "inventory_pk", columns: [t.userId, t.itemId] })],
);

/** In-app notifications (the bell). No email/push. */
export const notifications = pgTable(
  "notifications",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Machine-readable kind, e.g. "badge", "level_up", "report", "reply". */
    type: text("type").notNull(),
    title: text("title").notNull(),
    body: text("body"),
    /** Relative link inside the app, e.g. "/forum/t/123". */
    href: text("href"),
    /** Fluent emoji key (see `@/lib/emoji-manifest`). */
    emoji: text("emoji"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index("notifications_user_created_idx").on(t.userId, t.createdAt),
    index("notifications_user_unread_idx").on(t.userId).where(sql`${t.readAt} is null`),
  ],
);

/** Confidential reports from members about UGC (or users). Visible to moderators only. */
export const reports = pgTable(
  "reports",
  {
    id: id(),
    /** Null if the reporter's account was later deleted (the report itself is kept). */
    reporterId: text("reporter_id").references(() => user.id, { onDelete: "set null" }),
    /** A ModerationSource.type (e.g. "forum_post") or "user". */
    targetType: text("target_type").notNull(),
    targetId: text("target_id").notNull(),
    /** A ReportReason id from `@/lib/moderation/types`. */
    reason: text("reason").notNull(),
    details: text("details"),
    /** What the item said when it was reported, so changing or deleting it doesn't hide it. Closing the report clears the words. */
    snapshot: jsonb("snapshot").$type<ReportSnapshot>(),
    status: text("status").$type<"open" | "resolved" | "dismissed">().notNull().default("open"),
    resolvedBy: text("resolved_by").references(() => user.id, { onDelete: "set null" }),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    /** Moderator's note about how it was handled (never shown to the reporter). */
    resolution: text("resolution"),
    createdAt: createdAt(),
  },
  (t) => [
    index("reports_status_created_idx").on(t.status, t.createdAt),
    index("reports_target_idx").on(t.targetType, t.targetId),
    index("reports_reporter_idx").on(t.reporterId),
    index("reports_resolved_by_idx").on(t.resolvedBy),
  ],
);

/** Who changed what, and when (admin + moderation actions). Written by `@/lib/audit`. */
export const auditLog = pgTable(
  "audit_log",
  {
    id: id(),
    /** Null for system actions or if the actor's account was deleted. */
    actorId: text("actor_id").references(() => user.id, { onDelete: "set null" }),
    /** Dotted verb, e.g. "user.role_changed", "invite.created", "content.status_changed". */
    action: text("action").notNull(),
    targetType: text("target_type"),
    targetId: text("target_id"),
    meta: jsonb("meta").$type<Record<string, unknown>>(),
    createdAt: createdAt(),
  },
  (t) => [
    index("audit_log_created_idx").on(t.createdAt),
    index("audit_log_actor_idx").on(t.actorId),
    index("audit_log_target_idx").on(t.targetType, t.targetId),
  ],
);

/** Key/value site settings (typed + defaulted in `@/lib/settings`). SQL NULL stores a `null` value. */
export const siteSettings = pgTable("site_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<unknown>(),
  updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

/** Fixed-window rate-limit counters (see `@/lib/rate-limit`). Safe to truncate at any time. */
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull().default(0),
  windowStart: timestamp("window_start", { withTimezone: true }).defaultNow().notNull(),
});
