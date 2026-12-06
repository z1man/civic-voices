import "server-only";
import { eq } from "drizzle-orm";
import { db, type Database } from "@/db";
import { user } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { can } from "@/lib/auth/permissions";
import { toSessionUser } from "@/lib/auth/session-user";
import type { SessionUser } from "@/lib/auth/types";
import { assertCanPost } from "@/lib/moderation";

const accountColumns = {
  id: user.id, name: user.name, username: user.username, role: user.role, grade: user.grade,
  ageBand: user.ageBand, consentStatus: user.consentStatus, avatar: user.avatar,
  banned: user.banned, banExpires: user.banExpires, mustChangePassword: user.mustChangePassword,
};

/**
 * Reload the acting account inside the transaction, so a stale session (or a service caller) can't
 * bypass a new ban, consent change or role change. With `posting`, also require `content.post`.
 */
export async function reloadActor(viewer: Pick<SessionUser, "id">, database: Database = db, posting = false): Promise<SessionUser> {
  const [row] = await database.select(accountColumns).from(user).where(eq(user.id, viewer.id)).limit(1);
  const actor = row ? toSessionUser(row) : null;
  if (!actor || actor.mustChangePassword || !can(actor, "learn.use")) {
    throw new UserFacingError("Please sign in again to use Q&A.");
  }
  if (posting) assertCanPost(actor);
  return actor;
}

/** Moderator tools on one item: student leaders never act on their own posts (the advisor does). */
export function canModerateItem(viewer: Pick<SessionUser, "id" | "role" | "banned" | "consentStatus">, authorId: string): boolean {
  return can(viewer, "content.moderate") && (viewer.role === "admin" || viewer.id !== authorId);
}

export function assertCanModerateItem(actor: SessionUser, authorId: string): void {
  if (!can(actor, "content.moderate")) throw new UserFacingError("Only moderators can do that.");
  if (!canModerateItem(actor, authorId)) {
    throw new UserFacingError("You can't moderate your own posts — the advisor will review them.");
  }
}
