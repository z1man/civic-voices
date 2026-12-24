import "server-only";
import { and, asc, count, desc, eq, ilike, isNull, or, sql, type SQL } from "drizzle-orm";
import { db as defaultDb, type Database } from "@/db";
import { invites, session, user, userStats } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { audit } from "@/lib/audit";
import { inviteCode } from "@/lib/codes";
import { levelForXp } from "@/lib/levels";
import { notify } from "@/lib/notifications";
import { ACCOUNT_HOOKS } from "@/modules/account-hooks";
import type { AccountChange } from "./account-hooks";
import { assertCleanName, setUserPassword } from "./accounts";
import { inviteStatus, type InviteRow, type InviteStatus } from "./invites";
import { can } from "./permissions";
import { ROLE_LABELS, ROLES, type AgeBand, type AvatarConfig, type ConsentStatus, type Role, type SessionUser } from "./types";
import { displayNameSchema, GRADES } from "./validation";

/**
 * Admin console services (members + invites). Every function takes the acting `SessionUser`,
 * checks `can()`, and writes an audit entry. They throw `UserFacingError` for expected problems —
 * convert with `fail(err.message)` in your Server Actions. Never returns emails or password data.
 */

type DbOpts = { db?: Database };

function assertCan(actor: SessionUser, permission: "users.manage" | "invites.manage"): void {
  if (!can(actor, permission)) throw new UserFacingError("Only the club advisor can do that.");
}

// ---------------------------------------------------------------------------------------------
// Members
// ---------------------------------------------------------------------------------------------

export type AdminUserRow = {
  id: string;
  username: string;
  displayName: string;
  role: Role;
  grade: number | null;
  ageBand: AgeBand;
  consentStatus: ConsentStatus;
  avatar: AvatarConfig;
  banned: boolean;
  banReason: string | null;
  banExpires: Date | null;
  mustChangePassword: boolean;
  createdAt: Date;
  /** Last time any session was refreshed (approximate "last seen"). */
  lastSeenAt: Date | null;
  xp: number;
  level: number;
};

export type UserFilters = {
  /** Matches display name or username (case-insensitive). */
  q?: string;
  role?: Role;
  consentStatus?: ConsentStatus;
  banned?: boolean;
  sort?: "newest" | "oldest" | "name";
  limit?: number;
  offset?: number;
};

/** Members list for the admin console (filters + paging). Requires `users.manage`. */
export async function listUsers(actor: SessionUser, filters: UserFilters = {}, opts: DbOpts = {}): Promise<{ users: AdminUserRow[]; total: number }> {
  assertCan(actor, "users.manage");
  const database = opts.db ?? defaultDb;
  const conditions: SQL[] = [];
  const q = filters.q?.trim();
  if (q) {
    const pattern = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    conditions.push(or(ilike(user.name, pattern), ilike(user.username, pattern))!);
  }
  if (filters.role) conditions.push(eq(user.role, filters.role));
  if (filters.consentStatus) conditions.push(eq(user.consentStatus, filters.consentStatus));
  if (filters.banned !== undefined) conditions.push(eq(user.banned, filters.banned));
  const where = conditions.length ? and(...conditions) : undefined;

  const lastSeen = database
    .select({ userId: session.userId, lastSeenAt: sql<Date>`max(${session.updatedAt})`.as("last_seen_at") })
    .from(session)
    .groupBy(session.userId)
    .as("last_seen");

  const order =
    filters.sort === "oldest" ? [asc(user.createdAt)] : filters.sort === "name" ? [asc(user.name), asc(user.username)] : [desc(user.createdAt)];

  const [rows, [{ total }]] = await Promise.all([
    database
      .select({
        id: user.id,
        username: user.username,
        displayName: user.name,
        role: user.role,
        grade: user.grade,
        ageBand: user.ageBand,
        consentStatus: user.consentStatus,
        avatar: user.avatar,
        banned: user.banned,
        banReason: user.banReason,
        banExpires: user.banExpires,
        mustChangePassword: user.mustChangePassword,
        createdAt: user.createdAt,
        lastSeenAt: lastSeen.lastSeenAt,
        xp: userStats.xp,
      })
      .from(user)
      .leftJoin(userStats, eq(userStats.userId, user.id))
      .leftJoin(lastSeen, eq(lastSeen.userId, user.id))
      .where(where)
      .orderBy(...order)
      .limit(Math.min(Math.max(filters.limit ?? 50, 1), 200))
      .offset(Math.max(filters.offset ?? 0, 0)),
    database.select({ total: count() }).from(user).where(where),
  ]);

  return {
    total: Number(total),
    users: rows.map((row) => ({
      ...row,
      lastSeenAt: row.lastSeenAt ? new Date(row.lastSeenAt) : null,
      xp: row.xp ?? 0,
      level: levelForXp(row.xp ?? 0).level,
    })),
  };
}

/** Tell the modules about a change that already happened (see `account-hooks.ts`). */
async function accountChanged(change: Omit<AccountChange, "now">): Promise<void> {
  const now = new Date();
  for (const hook of ACCOUNT_HOOKS) {
    try {
      await hook.changed?.({ ...change, now });
    } catch (error) {
      console.error(`[accounts] ${hook.module} couldn't react to a changed account`, error);
    }
  }
}

async function loadTarget(database: Database, userId: string) {
  const [target] = await database
    .select({ id: user.id, username: user.username, name: user.name, role: user.role, consentStatus: user.consentStatus, banned: user.banned })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  if (!target) throw new UserFacingError("That member no longer exists.");
  return target;
}

async function adminCount(database: Database): Promise<number> {
  const [row] = await database.select({ n: count() }).from(user).where(and(eq(user.role, "admin"), eq(user.banned, false)));
  return Number(row?.n ?? 0);
}

/** Change a member's role. Admins can't change their own role, and the last admin can't be demoted. */
export async function setUserRole(actor: SessionUser, userId: string, role: Role, opts: DbOpts = {}): Promise<void> {
  assertCan(actor, "users.manage");
  if (!(ROLES as readonly string[]).includes(role)) throw new UserFacingError("Unknown role.");
  if (userId === actor.id) throw new UserFacingError("You can't change your own role.");
  const database = opts.db ?? defaultDb;
  const target = await loadTarget(database, userId);
  if (target.role === role) return;
  if (target.role === "admin" && (await adminCount(database)) <= 1) {
    throw new UserFacingError("Civic Voices needs at least one advisor/admin account.");
  }
  await database.update(user).set({ role }).where(eq(user.id, userId));
  await audit(actor.id, "user.role_changed", { targetType: "user", targetId: userId, meta: { from: target.role, to: role, username: target.username } }, { db: database });
  await notify(userId, { type: "role", title: `You're now: ${ROLE_LABELS[role]}`, body: "Your role in Civic Voices was updated by the advisor.", emoji: "sparkles" }, { db: database });
  await accountChanged({ userId, actorId: actor.id });
}

/** Record parental consent for an under-13 member ("granted") or put it back to "pending". */
export async function setConsentStatus(actor: SessionUser, userId: string, status: ConsentStatus, opts: DbOpts = {}): Promise<void> {
  assertCan(actor, "users.manage");
  if (!["not_required", "pending", "granted"].includes(status)) throw new UserFacingError("Unknown consent status.");
  const database = opts.db ?? defaultDb;
  const target = await loadTarget(database, userId);
  if (target.consentStatus === status) return;
  await database.update(user).set({ consentStatus: status }).where(eq(user.id, userId));
  await audit(actor.id, "user.consent_changed", { targetType: "user", targetId: userId, meta: { from: target.consentStatus, to: status, username: target.username } }, { db: database });
  if (status === "granted") {
    await notify(
      userId,
      { type: "consent", title: "You're all set to post!", body: "Your parent's permission was confirmed. Jump into the forum, Q&A, and more.", href: "/hub", emoji: "party-popper" },
      { db: database },
    );
  }
  await accountChanged({ userId, actorId: actor.id });
}

/** Fix a member's display name or grade (e.g. an inappropriate name). */
export async function updateUserProfile(
  actor: SessionUser,
  userId: string,
  patch: { displayName?: string; grade?: number | null; ageBand?: AgeBand },
  opts: DbOpts = {},
): Promise<void> {
  assertCan(actor, "users.manage");
  const database = opts.db ?? defaultDb;
  const target = await loadTarget(database, userId);
  const values: { name?: string; grade?: number | null; ageBand?: AgeBand } = {};
  if (patch.displayName !== undefined) {
    const parsed = displayNameSchema.safeParse(patch.displayName);
    if (!parsed.success) throw new UserFacingError(parsed.error.issues[0]?.message ?? "Please check the display name.");
    assertCleanName(parsed.data, "display name");
    values.name = parsed.data;
  }
  if (patch.grade !== undefined) {
    if (patch.grade !== null && !(GRADES as readonly number[]).includes(patch.grade)) throw new UserFacingError("Grade must be 6–12 (or none).");
    values.grade = patch.grade;
  }
  if (patch.ageBand !== undefined) {
    if (!["under13", "teen", "adult"].includes(patch.ageBand)) throw new UserFacingError("Unknown age group.");
    values.ageBand = patch.ageBand;
  }
  if (Object.keys(values).length === 0) return;
  await database.update(user).set(values).where(eq(user.id, userId));
  await audit(actor.id, "user.profile_updated", { targetType: "user", targetId: userId, meta: { ...values, username: target.username } }, { db: database });
}

const PASSWORD_WORDS = [
  "acorn", "amber", "anchor", "apple", "arrow", "aspen", "badge", "bamboo", "banjo", "basil", "beacon", "berry",
  "birch", "bison", "blaze", "bloom", "breeze", "brook", "cactus", "candle", "canyon", "cedar", "cello", "cherry",
  "cider", "cliff", "clover", "cobalt", "comet", "coral", "cosmos", "cotton", "crane", "creek", "daisy", "delta",
  "dune", "eagle", "ember", "fable", "falcon", "fern", "fjord", "flint", "forest", "fossil", "galaxy", "garnet",
  "ginger", "glacier", "harbor", "hazel", "heron", "honey", "island", "ivory", "jade", "jasmine", "jungle", "kayak",
  "kettle", "kiwi", "lagoon", "lantern", "lemon", "lilac", "lotus", "lunar", "maple", "marble", "meadow", "melon",
  "meteor", "mint", "mosaic", "nectar", "nova", "oasis", "ocean", "olive", "orbit", "orchid", "otter", "panda",
  "pebble", "pepper", "pine", "planet", "plum", "prairie", "quartz", "quill", "radar", "raven", "reef", "ridge",
  "river", "robin", "rocket", "saffron", "sage", "sequoia", "shell", "sierra", "sparrow", "spruce", "summit", "sunny",
  "tango", "thistle", "thunder", "tiger", "topaz", "tulip", "tundra", "velvet", "violet", "walnut", "willow", "zephyr",
];

/** A readable temporary password like "maple-otter-river-482" (≈31 bits; must be changed on first sign-in). */
export function generateTemporaryPassword(): string {
  const random = new Uint32Array(4);
  crypto.getRandomValues(random);
  const words = Array.from(random.slice(0, 3), (n) => PASSWORD_WORDS[n % PASSWORD_WORDS.length]);
  const digits = String(random[3] % 1000).padStart(3, "0");
  return `${words.join("-")}-${digits}`;
}

/**
 * Reset a member's password to a readable temporary one. Signs them out everywhere and sets
 * `mustChangePassword`, so they pick a new password at their next sign-in.
 * Returns the temporary password ONCE — show it to the advisor; it is never stored in plain text.
 */
export async function resetPasswordToTemporary(actor: SessionUser, userId: string, opts: DbOpts = {}): Promise<{ tempPassword: string }> {
  assertCan(actor, "users.manage");
  const database = opts.db ?? defaultDb;
  const target = await loadTarget(database, userId);
  const tempPassword = generateTemporaryPassword();
  await setUserPassword(userId, tempPassword, { db: database });
  await database.update(user).set({ mustChangePassword: true }).where(eq(user.id, userId));
  await database.delete(session).where(eq(session.userId, userId));
  await audit(actor.id, "user.password_reset", { targetType: "user", targetId: userId, meta: { username: target.username } }, { db: database });
  return { tempPassword };
}

/** Pause an account (optionally temporarily). Signs them out everywhere. */
export async function banUser(
  actor: SessionUser,
  userId: string,
  input: { reason?: string; expiresInDays?: number } = {},
  opts: DbOpts = {},
): Promise<void> {
  assertCan(actor, "users.manage");
  if (userId === actor.id) throw new UserFacingError("You can't pause your own account.");
  const database = opts.db ?? defaultDb;
  const target = await loadTarget(database, userId);
  if (target.role === "admin" && (await adminCount(database)) <= 1) {
    throw new UserFacingError("Civic Voices needs at least one active advisor/admin account.");
  }
  const days = input.expiresInDays && input.expiresInDays > 0 ? Math.min(input.expiresInDays, 365) : null;
  const banExpires = days ? new Date(Date.now() + days * 86_400_000) : null;
  const banReason = input.reason?.trim().slice(0, 300) || null;
  await database.update(user).set({ banned: true, banReason, banExpires }).where(eq(user.id, userId));
  await database.delete(session).where(eq(session.userId, userId));
  await audit(actor.id, "user.banned", { targetType: "user", targetId: userId, meta: { reason: banReason, expiresInDays: days, username: target.username } }, { db: database });
  await accountChanged({ userId, actorId: actor.id });
}

export async function unbanUser(actor: SessionUser, userId: string, opts: DbOpts = {}): Promise<void> {
  assertCan(actor, "users.manage");
  const database = opts.db ?? defaultDb;
  const target = await loadTarget(database, userId);
  if (!target.banned) return;
  await database.update(user).set({ banned: false, banReason: null, banExpires: null }).where(eq(user.id, userId));
  await audit(actor.id, "user.unbanned", { targetType: "user", targetId: userId, meta: { username: target.username } }, { db: database });
  await accountChanged({ userId, actorId: actor.id });
}

/** Permanently delete an account and (via ON DELETE CASCADE) everything it owns. */
export async function deleteUser(actor: SessionUser, userId: string, opts: DbOpts = {}): Promise<void> {
  assertCan(actor, "users.manage");
  if (userId === actor.id) throw new UserFacingError("You can't delete your own account here.");
  const database = opts.db ?? defaultDb;
  const target = await loadTarget(database, userId);
  if (target.role === "admin" && (await adminCount(database)) <= 1) {
    throw new UserFacingError("Civic Voices needs at least one advisor/admin account.");
  }
  const change: AccountChange = { userId, actorId: actor.id, now: new Date() };
  const afterwards: { module: string; run: () => Promise<void> }[] = [];
  for (const hook of ACCOUNT_HOOKS) {
    try {
      const run = await hook.deleting?.(change);
      if (run) afterwards.push({ module: hook.module, run });
    } catch (error) {
      console.error(`[accounts] ${hook.module} couldn't prepare for a deleted account`, error);
    }
  }
  await database.delete(user).where(eq(user.id, userId));
  await audit(actor.id, "user.deleted", { targetType: "user", targetId: userId, meta: { username: target.username, displayName: target.name, role: target.role } }, { db: database });
  for (const { module, run } of afterwards) {
    try {
      await run();
    } catch (error) {
      console.error(`[accounts] ${module} couldn't react to a deleted account`, error);
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Invites
// ---------------------------------------------------------------------------------------------

/** Roles an invite may grant (admins are promoted in the console, never invited). */
export const INVITE_ROLES = ["member", "leader", "alumni", "guest"] as const satisfies readonly Role[];
export type InviteRole = (typeof INVITE_ROLES)[number];

export type InviteView = {
  id: string;
  code: string;
  role: Role;
  maxUses: number;
  uses: number;
  expiresAt: Date | null;
  revokedAt: Date | null;
  note: string | null;
  createdAt: Date;
  status: InviteStatus;
  createdBy: { id: string; displayName: string } | null;
};

function toInviteView(row: InviteRow, creator: { id: string; name: string } | null, now = new Date()): InviteView {
  return {
    id: row.id,
    code: row.code,
    role: row.role,
    maxUses: row.maxUses,
    uses: row.uses,
    expiresAt: row.expiresAt,
    revokedAt: row.revokedAt,
    note: row.note,
    createdAt: row.createdAt,
    status: inviteStatus(row, now),
    createdBy: creator ? { id: creator.id, displayName: creator.name } : null,
  };
}

/**
 * Create an invite code. Requires `invites.manage`; granting leader/alumni/guest is admin-only.
 * `maxUses` 1–500 (default 1); `expiresInDays` 1–365 (default 30; `null` = never).
 */
export async function createInvite(
  actor: SessionUser,
  input: { role?: InviteRole; maxUses?: number; expiresInDays?: number | null; note?: string },
  opts: DbOpts = {},
): Promise<InviteView> {
  assertCan(actor, "invites.manage");
  const role = input.role ?? "member";
  if (!(INVITE_ROLES as readonly string[]).includes(role)) throw new UserFacingError("Invites can grant member, leader, alumni, or guest.");
  if (role !== "member" && actor.role !== "admin") throw new UserFacingError("Only the advisor can invite leaders, alumni, or guests.");
  const maxUses = Math.floor(input.maxUses ?? 1);
  if (!Number.isFinite(maxUses) || maxUses < 1 || maxUses > 500) throw new UserFacingError("Max uses must be between 1 and 500.");
  const days = input.expiresInDays === null ? null : Math.floor(input.expiresInDays ?? 30);
  if (days !== null && (!Number.isFinite(days) || days < 1 || days > 365)) throw new UserFacingError("Expiry must be between 1 and 365 days.");
  const database = opts.db ?? defaultDb;

  for (let attempt = 0; attempt < 5; attempt++) {
    const [row] = await database
      .insert(invites)
      .values({
        code: inviteCode(),
        role,
        maxUses,
        expiresAt: days === null ? null : new Date(Date.now() + days * 86_400_000),
        note: input.note?.trim().slice(0, 200) || null,
        createdBy: actor.id,
      })
      .onConflictDoNothing({ target: invites.code })
      .returning();
    if (!row) continue; // astronomically unlikely code collision — try again
    await audit(actor.id, "invite.created", { targetType: "invite", targetId: row.id, meta: { code: row.code, role, maxUses, expiresInDays: days } }, { db: database });
    return toInviteView(row, { id: actor.id, name: actor.displayName });
  }
  throw new Error("Could not generate a unique invite code");
}

export async function revokeInvite(actor: SessionUser, inviteId: string, opts: DbOpts = {}): Promise<void> {
  assertCan(actor, "invites.manage");
  const database = opts.db ?? defaultDb;
  const [row] = await database
    .update(invites)
    .set({ revokedAt: new Date() })
    .where(and(eq(invites.id, inviteId), isNull(invites.revokedAt)))
    .returning({ code: invites.code });
  if (!row) return;
  await audit(actor.id, "invite.revoked", { targetType: "invite", targetId: inviteId, meta: { code: row.code } }, { db: database });
}

/** Invites, newest first. By default only usable ones; `includeInactive` adds expired/revoked/used-up. */
export async function listInvites(actor: SessionUser, filters: { includeInactive?: boolean; limit?: number } = {}, opts: DbOpts = {}): Promise<InviteView[]> {
  assertCan(actor, "invites.manage");
  const database = opts.db ?? defaultDb;
  const rows = await database
    .select({ invite: invites, creatorId: user.id, creatorName: user.name })
    .from(invites)
    .leftJoin(user, eq(user.id, invites.createdBy))
    .orderBy(desc(invites.createdAt))
    .limit(Math.min(Math.max(filters.limit ?? 100, 1), 500));
  const now = new Date();
  return rows
    .map((row) => toInviteView(row.invite, row.creatorId ? { id: row.creatorId, name: row.creatorName ?? "" } : null, now))
    .filter((invite) => filters.includeInactive || invite.status === "active");
}
