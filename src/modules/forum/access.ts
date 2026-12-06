import "server-only";
import { eq } from "drizzle-orm";
import type { Database } from "@/db";
import { user } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { can } from "@/lib/auth/permissions";
import { toSessionUser } from "@/lib/auth/session-user";
import type { SessionUser } from "@/lib/auth/types";
import { assertCanPost } from "@/lib/moderation";
import { canModerateItem } from "./service";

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

/** The account as stored right now — a stale session can't bypass a new ban, role or consent change. */
export async function loadAccount(id: string, database: Database): Promise<SessionUser | null> {
  const [row] = await database.select(accountColumns).from(user).where(eq(user.id, id)).limit(1);
  return row ? toSessionUser(row) : null;
}

/**
 * Reload the acting account for a mutation. `posting` also requires `content.post` (guests, banned
 * and consent-pending accounts get a friendly `UserFacingError`). Owners can still remove their own
 * words after losing posting permission, so deletes pass `posting: false`.
 */
export async function requireForumActor(
  viewer: Pick<SessionUser, "id">,
  database: Database,
  opts: { posting?: boolean } = {},
): Promise<SessionUser> {
  const actor = await loadAccount(viewer.id, database);
  if (!actor) throw new UserFacingError("Please sign in again to continue.");
  if (opts.posting) assertCanPost(actor);
  if (actor.banned) throw new UserFacingError("Your account can't make changes right now. Please talk to the club advisor.");
  return actor;
}

/** Moderator tools: `content.moderate`, and student leaders never act on their own posts. */
export function assertForumModerator(actor: SessionUser, authorId: string): void {
  if (!can(actor, "content.moderate")) throw new UserFacingError("Only moderators can do that.");
  if (!canModerateItem(actor, authorId)) {
    throw new UserFacingError("You can't moderate your own posts — the advisor will review them.");
  }
}
