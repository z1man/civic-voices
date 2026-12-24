import "server-only";
import { eq } from "drizzle-orm";
import { db, type Database } from "@/db";
import { user } from "@/db/schema";
import { CLUB } from "@/config/club";
import { UserFacingError } from "@/lib/actions";
import { can } from "@/lib/auth/permissions";
import { toSessionUser } from "@/lib/auth/session-user";
import type { SessionUser } from "@/lib/auth/types";
import { assertCanPost } from "@/lib/moderation";

export type Viewer = Pick<SessionUser, "id">;
type Account = Pick<SessionUser, "id" | "role" | "banned" | "consentStatus">;

const accountColumns = {
  id: user.id,
  name: user.name,
  username: user.username,
  role: user.role,
  grade: user.grade,
  ageBand: user.ageBand,
  consentStatus: user.consentStatus,
  avatar: user.avatar,
  banned: user.banned,
  banExpires: user.banExpires,
  mustChangePassword: user.mustChangePassword,
};

/**
 * Reload the account, so a stale session can't get around a new pause, role or consent change. Null when it is
 * missing, paused, has to change its password, or can't use the learning tools.
 */
export async function loadWriter(id: string, database: Database = db): Promise<SessionUser | null> {
  const [row] = await database.select(accountColumns).from(user).where(eq(user.id, id)).limit(1);
  if (!row) return null;
  const account = toSessionUser(row);
  return can(account, "learn.use") && !account.mustChangePassword ? account : null;
}

/**
 * The acting account inside a write. Writing privately needs `learn.use` (guests and members waiting for parent
 * permission can). With `posting`, also require `content.post`: sharing a piece and giving feedback.
 */
export async function requireWriter(viewer: Viewer, database: Database, posting = false): Promise<SessionUser> {
  const account = await loadWriter(viewer.id, database);
  if (!account) throw new UserFacingError("Your account can't use the Writing Lab right now. Please sign in again or talk to the club advisor.");
  if (posting) assertCanPost(account);
  return account;
}

/** May this member's words be shown to others right now? False while the account is paused or waiting for parent permission. */
export async function isPostingAccount(id: string, database: Database = db): Promise<boolean> {
  const [row] = await database.select(accountColumns).from(user).where(eq(user.id, id)).limit(1);
  return !!row && can(toSessionUser(row), "content.post");
}

/**
 * Who may read members' shared pieces: club members, including those waiting for parent permission (reading is
 * always open to them). `rewards.earn` is the permission every member role has and guests don't.
 */
export function canReadShared(account: Account | null | undefined): boolean {
  return can(account, "rewards.earn");
}

/** Why this account can write here but not share or review (null when it can). Shown next to the buttons. */
export function sharingBlockedReason(account: Account): string | null {
  if (can(account, "content.post")) return null;
  if (account.consentStatus === "pending") {
    return `Asking for feedback and reviewing drafts open once ${CLUB.advisor.name} confirms your parent's permission. Until then everything you write here stays private to you.`;
  }
  return "Guest accounts can write here privately. Asking for feedback and reviewing drafts are for club members.";
}

/** Moderator tools on one item. Student leaders never decide about their own words; the advisor does. */
export function canModerateItem(account: Account, authorId: string): boolean {
  return can(account, "content.moderate") && (account.role === "admin" || account.id !== authorId);
}

export function assertCanModerate(account: SessionUser, authorId: string): void {
  if (!can(account, "content.moderate")) throw new UserFacingError("Only moderators can do that.");
  if (!canModerateItem(account, authorId)) throw new UserFacingError("You can't moderate your own posts — the advisor will review them.");
}
