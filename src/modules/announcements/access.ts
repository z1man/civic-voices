import "server-only";
import { eq } from "drizzle-orm";
import { CLUB } from "@/config/club";
import { db, type Database } from "@/db";
import { user } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { can, rolesWith } from "@/lib/auth/permissions";
import { toSessionUser } from "@/lib/auth/session-user";
import { ROLES, type Role, type SessionUser } from "@/lib/auth/types";
import { ANNOUNCEMENT_AUDIENCES, type AnnouncementAudience } from "./constants";

/**
 * Who may read and who may write announcements. Services reload the acting account inside their transaction, so
 * a stale session can't outlive a new pause, role or consent change.
 *
 * - Reading: `public` is for everyone, `members` for anyone signed in, `leaders` for `announcements.publish`.
 * - Writing needs `announcements.publish` (student leaders and the advisor). Public news is an official statement
 *   of the club, so anything that is or becomes public also needs `announcements.publish_public` (the advisor).
 */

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

type Viewer = Pick<SessionUser, "id">;
type Account = Pick<SessionUser, "role" | "banned" | "consentStatus">;

export const STAFF_ONLY = "Only student leaders and the advisor can manage announcements.";
const PUBLIC_ONLY_ADVISOR = `Public news speaks for the whole club, so only ${CLUB.advisor.name} can post or change it.`;
/** Shown to a leader who opens a public post in the console. */
export const PUBLIC_LOCKED = `${PUBLIC_ONLY_ADVISOR} Tell ${CLUB.advisor.name} if something in it needs to change.`;

/** Signed-in roles in an audience. A public post is on every member's notice board too. */
export function audienceRoles(audience: AnnouncementAudience): readonly Role[] {
  return audience === "leaders" ? rolesWith("announcements.publish") : ROLES;
}

/** The audiences this viewer belongs to (null = a visitor who isn't signed in). */
export function audiencesOf(viewer: Account | null | undefined): AnnouncementAudience[] {
  return ANNOUNCEMENT_AUDIENCES.filter(
    (audience) => audience === "public" || (!!viewer && !viewer.banned && audienceRoles(audience).includes(viewer.role)),
  );
}

/** Reload the account (null when it is gone). */
export async function reloadAccount(id: string, database: Database = db): Promise<SessionUser | null> {
  const [row] = await database.select(accountColumns).from(user).where(eq(user.id, id)).limit(1);
  return row ? toSessionUser(row) : null;
}

/** Anyone with an active account can read, mark as read and confirm (none of that is posting). */
export async function requireReader(viewer: Viewer, database: Database = db): Promise<SessionUser> {
  const account = await reloadAccount(viewer.id, database);
  if (!account || account.banned || account.mustChangePassword) throw new UserFacingError("Please sign in again to continue.");
  return account;
}

/** Leaders and the advisor. Pass `writesText` for anything readers will see: that also needs posting permission. */
export async function requirePublisher(viewer: Viewer, database: Database = db, opts: { writesText?: boolean } = {}): Promise<SessionUser> {
  const account = await requireReader(viewer, database);
  if (!can(account, "announcements.publish")) throw new UserFacingError(STAFF_ONLY);
  if (opts.writesText && !can(account, "content.post")) {
    throw new UserFacingError(`You can write announcements once ${CLUB.advisor.name} confirms your parent's permission.`);
  }
  return account;
}

/** Cheap check for staff read paths that already hold a fresh session user. */
export function assertPublisher(viewer: Account | null | undefined): void {
  if (!can(viewer, "announcements.publish")) throw new UserFacingError(STAFF_ONLY);
}

/** May the actor write, publish or take down a post with this audience? */
export function canManageAudience(actor: Account | null | undefined, audience: AnnouncementAudience): boolean {
  return can(actor, "announcements.publish") && (audience !== "public" || can(actor, "announcements.publish_public"));
}

export function assertCanManage(actor: Account, ...audiences: AnnouncementAudience[]): void {
  if (audiences.some((audience) => !canManageAudience(actor, audience))) throw new UserFacingError(PUBLIC_ONLY_ADVISOR);
}

/**
 * Deleting is final. The writer may delete a draft nobody has seen; once a post has been out, its confirmations
 * are part of the club's records, so only the advisor can delete it.
 */
export function canDelete(actor: SessionUser, post: { authorId: string | null; audience: AnnouncementAudience }, seen: boolean): boolean {
  if (!canManageAudience(actor, post.audience)) return false;
  return can(actor, "announcements.publish_public") || (!seen && post.authorId === actor.id);
}

/** Why this leader can't write right now (null when they can). */
export function writeDeniedReason(viewer: Account): string | null {
  if (!can(viewer, "announcements.publish")) return STAFF_ONLY;
  return can(viewer, "content.post") ? null : `You can write announcements once ${CLUB.advisor.name} confirms your parent's permission.`;
}
