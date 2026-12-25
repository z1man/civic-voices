import "server-only";
import { and, count, eq, gt, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { db as defaultDb, type Database } from "@/db";
import { invites, siteSettings, user } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { listAuditLog } from "@/lib/audit";
import type { InviteView } from "@/lib/auth/admin";
import { inviteStatus } from "@/lib/auth/invites";
import { can } from "@/lib/auth/permissions";
import { ROLES, type AvatarConfig, type Permission, type Role, type SessionUser } from "@/lib/auth/types";
import { countOpenReports, countQueue, type QueueCount } from "@/lib/moderation/queue";
import { getSettings } from "@/lib/settings";
import { MODERATION_SOURCES } from "@/modules/moderation-sources";
import { actorWithoutAccount, describeAuditEntry, type AuditDescription, type AuditFilters } from "./service";

/**
 * Admin console reads (Data Access Layer). Every function takes the acting user and re-checks
 * `can()` — pages must not rely on the nav or layout for authorization. Never returns emails or
 * password data.
 */

type DbOpts = { db?: Database };

function assertCan(actor: SessionUser, ...permissions: Permission[]): void {
  if (!permissions.some((permission) => can(actor, permission))) {
    throw new UserFacingError("You don't have access to that part of the console.");
  }
}

// ---------------------------------------------------------------------------------------------
// Overview
// ---------------------------------------------------------------------------------------------

export type MemberSummary = {
  total: number;
  byRole: Record<Role, number>;
  consentPending: number;
  paused: number;
  newThisWeek: number;
  mustChangePassword: number;
};

/** Member counts for the overview and the Members filter chips. Requires `users.manage`. */
export async function getMemberSummary(actor: SessionUser, opts: DbOpts = {}): Promise<MemberSummary> {
  assertCan(actor, "users.manage");
  const database = opts.db ?? defaultDb;
  const pausedNow = sql`${user.banned} and (${user.banExpires} is null or ${user.banExpires} > now())`;
  const [roleRows, [totals]] = await Promise.all([
    database.select({ role: user.role, n: count() }).from(user).groupBy(user.role),
    database
      .select({
        total: count(),
        consentPending: sql<number>`count(*) filter (where ${user.consentStatus} = 'pending')::int`,
        paused: sql<number>`count(*) filter (where ${pausedNow})::int`,
        newThisWeek: sql<number>`count(*) filter (where ${user.createdAt} > now() - interval '7 days')::int`,
        mustChangePassword: sql<number>`count(*) filter (where ${user.mustChangePassword})::int`,
      })
      .from(user),
  ]);
  const byRole = Object.fromEntries(ROLES.map((role) => [role, 0])) as Record<Role, number>;
  for (const row of roleRows) if (row.role in byRole) byRole[row.role] = Number(row.n);
  return {
    total: Number(totals?.total ?? 0),
    byRole,
    consentPending: Number(totals?.consentPending ?? 0),
    paused: Number(totals?.paused ?? 0),
    newThisWeek: Number(totals?.newThisWeek ?? 0),
    mustChangePassword: Number(totals?.mustChangePassword ?? 0),
  };
}

/** Invites that can still be redeemed. Requires `invites.manage`. */
export async function countActiveInvites(actor: SessionUser, opts: DbOpts = {}): Promise<number> {
  assertCan(actor, "invites.manage");
  const database = opts.db ?? defaultDb;
  const [row] = await database
    .select({ n: count() })
    .from(invites)
    .where(
      and(
        isNull(invites.revokedAt),
        or(isNull(invites.expiresAt), gt(invites.expiresAt, sql`now()`)),
        lt(invites.uses, invites.maxUses),
      ),
    );
  return Number(row?.n ?? 0);
}

export type ModerationSummary = {
  queue: QueueCount;
  openReports: number;
  /** How many content types are connected to the queue (0 until community modules ship). */
  sourcesConnected: number;
};

/** Pending queue + open reports. Requires `content.moderate`. */
export async function getModerationSummary(actor: SessionUser, opts: DbOpts = {}): Promise<ModerationSummary> {
  assertCan(actor, "content.moderate");
  const [queue, openReports] = await Promise.all([countQueue(actor), countOpenReports(actor, { db: opts.db })]);
  return { queue, openReports, sourcesConnected: MODERATION_SOURCES.length };
}

export type AdminOverview = {
  moderation: ModerationSummary | null;
  members: MemberSummary | null;
  activeInvites: number | null;
  settings: { registrationOpen: boolean; premoderation: boolean; hasAnnouncement: boolean } | null;
};

/** Everything the overview shows, limited to what `actor` may see (leaders: moderation only). */
export async function getAdminOverview(actor: SessionUser, opts: DbOpts = {}): Promise<AdminOverview> {
  const [moderation, members, activeInvites, settings] = await Promise.all([
    can(actor, "content.moderate") ? getModerationSummary(actor, opts) : null,
    can(actor, "users.manage") ? getMemberSummary(actor, opts) : null,
    can(actor, "invites.manage") ? countActiveInvites(actor, opts) : null,
    can(actor, "settings.manage") ? getSettings(opts) : null,
  ]);
  return {
    moderation,
    members,
    activeInvites,
    settings: settings
      ? { registrationOpen: settings.registrationOpen, premoderation: settings.premoderation, hasAnnouncement: !!settings.announcement }
      : null,
  };
}

// ---------------------------------------------------------------------------------------------
// Members & invites
// ---------------------------------------------------------------------------------------------

export type UserBasics = {
  id: string;
  username: string;
  displayName: string;
  role: Role;
  avatar: AvatarConfig;
  banned: boolean;
};

/** One member's public basics (for confirmations). Requires `users.manage`. */
export async function getUserBasics(actor: SessionUser, userId: string, opts: DbOpts = {}): Promise<UserBasics | null> {
  assertCan(actor, "users.manage");
  const database = opts.db ?? defaultDb;
  const [row] = await database
    .select({ id: user.id, username: user.username, displayName: user.name, role: user.role, avatar: user.avatar, banned: user.banned })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  return row ?? null;
}

/**
 * Basics for several members, keyed by id (reported members on the Reports page, target names in
 * the audit log). Requires `content.moderate` or `audit.view`.
 */
export async function lookupUsers(actor: SessionUser, ids: readonly string[], opts: DbOpts = {}): Promise<Record<string, UserBasics>> {
  assertCan(actor, "content.moderate", "audit.view");
  const unique = [...new Set(ids)].filter(Boolean).slice(0, 500);
  if (unique.length === 0) return {};
  const database = opts.db ?? defaultDb;
  const rows = await database
    .select({ id: user.id, username: user.username, displayName: user.name, role: user.role, avatar: user.avatar, banned: user.banned })
    .from(user)
    .where(inArray(user.id, unique));
  return Object.fromEntries(rows.map((row) => [row.id, row]));
}

/** A single invite for the printable card. Requires `invites.manage`. */
export async function getInviteById(actor: SessionUser, inviteId: string, opts: DbOpts = {}): Promise<InviteView | null> {
  assertCan(actor, "invites.manage");
  const database = opts.db ?? defaultDb;
  const [row] = await database
    .select({ invite: invites, creatorId: user.id, creatorName: user.name })
    .from(invites)
    .leftJoin(user, eq(user.id, invites.createdBy))
    .where(eq(invites.id, inviteId))
    .limit(1);
  if (!row) return null;
  const invite = row.invite;
  return {
    id: invite.id,
    code: invite.code,
    role: invite.role,
    maxUses: invite.maxUses,
    uses: invite.uses,
    expiresAt: invite.expiresAt,
    revokedAt: invite.revokedAt,
    note: invite.note,
    createdAt: invite.createdAt,
    status: inviteStatus(invite),
    createdBy: row.creatorId ? { id: row.creatorId, displayName: row.creatorName ?? "" } : null,
  };
}

// ---------------------------------------------------------------------------------------------
// Audit log
// ---------------------------------------------------------------------------------------------

export type StaffMember = { id: string; username: string; displayName: string; role: Role };

/** Advisors and student leaders (actor filter on the audit page). Requires `audit.view`. */
export async function listStaff(actor: SessionUser, opts: DbOpts = {}): Promise<StaffMember[]> {
  assertCan(actor, "audit.view");
  const database = opts.db ?? defaultDb;
  return database
    .select({ id: user.id, username: user.username, displayName: user.name, role: user.role })
    .from(user)
    .where(inArray(user.role, ["admin", "leader"]))
    .orderBy(user.role, user.name)
    .limit(100);
}

export type AuditRow = {
  id: string;
  action: string;
  createdAt: Date;
  /** A text when no account did it. */
  actor: { id: string; username: string; displayName: string; avatar: AvatarConfig | null; role: Role | null } | string;
  description: AuditDescription;
  targetUser: { id: string; username: string; displayName: string } | null;
};

/** Labels of every registered moderation source, e.g. `{ forum_post: "Forum replies" }`. */
export function moderationSourceLabels(): Record<string, string> {
  return Object.fromEntries(MODERATION_SOURCES.map((source) => [source.type, source.label]));
}

/**
 * Newest-first audit entries with readable descriptions (invite codes masked). Fetches one extra
 * row to tell whether an older page exists. Requires `audit.view`.
 */
export async function listAuditEntries(
  actor: SessionUser,
  filters: AuditFilters,
  opts: DbOpts & { limit?: number } = {},
): Promise<{ rows: AuditRow[]; hasMore: boolean }> {
  assertCan(actor, "audit.view");
  const limit = Math.min(Math.max(opts.limit ?? 30, 1), 100);
  const entries = await listAuditLog(
    { limit: limit + 1, before: filters.before, actorId: filters.actorId, action: filters.action, targetType: filters.targetType, targetId: filters.targetId },
    { db: opts.db },
  );
  const page = entries.slice(0, limit);
  const userIds = page.flatMap((entry) => [
    ...(entry.actor ? [entry.actor.id] : []),
    ...(entry.targetType === "user" && entry.targetId ? [entry.targetId] : []),
  ]);
  const users = await lookupUsers(actor, userIds, opts);
  const sourceLabels = moderationSourceLabels();

  return {
    hasMore: entries.length > limit,
    rows: page.map((entry) => {
      const actorInfo = entry.actor ? users[entry.actor.id] : undefined;
      const target = entry.targetType === "user" && entry.targetId ? users[entry.targetId] : undefined;
      return {
        id: entry.id,
        action: entry.action,
        createdAt: entry.createdAt,
        actor: entry.actor
          ? {
              id: entry.actor.id,
              username: entry.actor.username,
              displayName: entry.actor.displayName,
              avatar: actorInfo?.avatar ?? null,
              role: actorInfo?.role ?? null,
            }
          : actorWithoutAccount(entry),
        description: describeAuditEntry(entry, { sourceLabels, users }),
        targetUser: target ? { id: target.id, username: target.username, displayName: target.displayName } : null,
      };
    }),
  };
}

/** The most recent audit entries (overview widget). Requires `audit.view`. */
export async function recentAuditEntries(actor: SessionUser, limit = 6, opts: DbOpts = {}): Promise<AuditRow[]> {
  return (await listAuditEntries(actor, {}, { ...opts, limit })).rows;
}

// ---------------------------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------------------------

export type SettingChange = { updatedAt: Date; updatedBy: string | null };

/** When each site setting last changed and who changed it (null = default/seed). Requires `settings.manage`. */
export async function getSettingChanges(actor: SessionUser, opts: DbOpts = {}): Promise<Record<string, SettingChange>> {
  assertCan(actor, "settings.manage");
  const database = opts.db ?? defaultDb;
  const rows = await database
    .select({ key: siteSettings.key, updatedAt: siteSettings.updatedAt, name: user.name })
    .from(siteSettings)
    .leftJoin(user, eq(user.id, siteSettings.updatedBy));
  return Object.fromEntries(rows.map((row) => [row.key, { updatedAt: row.updatedAt, updatedBy: row.name ?? null }]));
}

// ---------------------------------------------------------------------------------------------
// Site origin (for sign-up links and QR codes)
// ---------------------------------------------------------------------------------------------

/**
 * Public origin for invite links: `NEXT_PUBLIC_SITE_URL` when configured, else the request's host.
 */
export async function getSiteOrigin(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      // fall through to the request host
    }
  }
  const h = await headers();
  const host = h.get("x-forwarded-host")?.split(",")[0]?.trim() || h.get("host");
  if (!host) return "http://localhost:3000";
  const proto = h.get("x-forwarded-proto")?.split(",")[0]?.trim() || (/^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? "http" : "https");
  return `${proto}://${host}`;
}
