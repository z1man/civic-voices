import "server-only";
import { eq } from "drizzle-orm";
import { db as defaultDb, type Database } from "@/db";
import { user } from "@/db/schema";
import { CLUB } from "@/config/club";
import { UserFacingError } from "@/lib/actions";
import { can } from "@/lib/auth/permissions";
import { toSessionUser } from "@/lib/auth/session-user";
import type { SessionUser } from "@/lib/auth/types";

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
 * Reload an account from the database: services must not trust a stale session (a new ban or a
 * consent change applies immediately). Banned or missing accounts → null.
 */
export async function loadAccount(id: string, database: Database = defaultDb): Promise<SessionUser | null> {
  const [row] = await database.select(accountColumns).from(user).where(eq(user.id, id)).limit(1);
  if (!row) return null;
  const account = toSessionUser(row);
  return account.banned ? null : account;
}

export async function requireAccount(viewer: Pick<SessionUser, "id">, database: Database): Promise<SessionUser> {
  const account = await loadAccount(viewer.id, database);
  if (!account) throw new UserFacingError("Your account can't do that right now. Please sign in again or talk to the advisor.");
  return account;
}

/** Friendly reason why `user` can't write blog posts (null when they can). */
export function writeDeniedReason(user: Pick<SessionUser, "role" | "banned" | "consentStatus"> | null | undefined): string | null {
  if (can(user, "blog.write")) return null;
  if (!user) return "Please sign in to write for the blog.";
  if (user.banned) return `Your account can't post right now. Please talk to ${CLUB.advisor.name}.`;
  if (user.consentStatus === "pending") {
    return `You can write for the blog once ${CLUB.advisor.name} confirms your parent's permission. You can still read, learn, and play in the meantime!`;
  }
  return "Your account can read the blog, but can't write posts.";
}

export function assertCanWrite(user: SessionUser | null | undefined): asserts user is SessionUser {
  const reason = writeDeniedReason(user);
  if (reason) throw new UserFacingError(reason);
}

export const OWN_POST_MESSAGE = `You wrote this post, so ${CLUB.advisor.name} or another student leader will review it.`;

/**
 * Reviewers (`blog.publish`) may act on any post except their own — the advisor (admin) can also
 * publish their own posts. Student leaders never review or moderate their own writing.
 */
export function canReviewPost(actor: Pick<SessionUser, "id" | "role" | "banned" | "consentStatus">, post: { authorId: string }): boolean {
  return can(actor, "blog.publish") && (actor.role === "admin" || actor.id !== post.authorId);
}

export function assertCanReview(actor: SessionUser, post: { authorId: string }): void {
  if (!can(actor, "blog.publish")) throw new UserFacingError("Only student leaders and the advisor can review blog posts.");
  if (!canReviewPost(actor, post)) throw new UserFacingError(OWN_POST_MESSAGE);
}
