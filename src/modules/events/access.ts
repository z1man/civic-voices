import "server-only";
import { eq, lte, or, and, inArray, type SQL } from "drizzle-orm";
import { db, type Database } from "@/db";
import { user } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { can, rolesWith } from "@/lib/auth/permissions";
import { toSessionUser } from "@/lib/auth/session-user";
import type { SessionUser } from "@/lib/auth/types";

/**
 * Who may do what with events. Every write starts here, inside its transaction.
 *
 * - Everyone signed in can read published events (guests included).
 * - Members, leaders, alumni and the advisor (`rewards.earn`) sign up, help, check in and vote for ideas.
 *   Members waiting for a parent's permission can too: none of that is posting. Suggesting an idea is posting.
 * - Leaders and the advisor (`events.manage`) run events.
 * - Only the advisor (`announcements.publish_public`) puts an event on the public website, and only the advisor
 *   changes the text of one that is already there. Leaders still run its sign-ups, helpers, check-in and recap.
 */

type Viewer = Pick<SessionUser, "id">;
type Account = Pick<SessionUser, "role" | "banned" | "consentStatus"> | null | undefined;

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

/** The account as stored right now: a stale session can't bypass a new ban, role or consent change. */
export async function reloadAccount(id: string, database: Database = db): Promise<SessionUser | null> {
  const [row] = await database.select(accountColumns).from(user).where(eq(user.id, id)).limit(1);
  return row ? toSessionUser(row) : null;
}

/** A signed-in account that isn't paused (for removing your own sign-ups and ideas). */
export async function requireAccount(viewer: Viewer, database: Database = db): Promise<SessionUser> {
  const account = await reloadAccount(viewer.id, database);
  if (!account || account.mustChangePassword) throw new UserFacingError("Please sign in again to continue.");
  if (account.banned) throw new UserFacingError("Your account can't do that right now. Please talk to the club advisor.");
  return account;
}

/** Someone who can take part: sign up, help, check in, vote. */
export async function requireParticipant(viewer: Viewer, database: Database = db): Promise<SessionUser> {
  const account = await requireAccount(viewer, database);
  if (!can(account, "rewards.earn")) {
    throw new UserFacingError("Guests can look around, but signing up and checking in are for club members.");
  }
  return account;
}

export const STAFF_ONLY = "Only club leaders and the advisor can manage events.";

/**
 * Leaders and the advisor. Pass `writesText` for anything members will read (titles, notes, reasons, recaps):
 * that also needs posting permission, like other staff-written content.
 */
export async function requireEventStaff(
  viewer: Viewer,
  database: Database = db,
  opts: { writesText?: boolean } = {},
): Promise<SessionUser> {
  const account = await requireAccount(viewer, database);
  if (!can(account, "events.manage")) throw new UserFacingError(STAFF_ONLY);
  if (opts.writesText && !can(account, "content.post")) {
    throw new UserFacingError("You can edit events once the advisor confirms your parent's permission.");
  }
  return account;
}

/** Cheap check for staff reads that already hold a fresh session user. */
export function assertEventStaff(viewer: Account): void {
  if (!can(viewer, "events.manage")) throw new UserFacingError(STAFF_ONLY);
}

/** May put events on the public website and edit the ones that are there. */
export function canPublishPublicly(account: Account): boolean {
  return can(account, "events.manage") && can(account, "announcements.publish_public");
}

export function assertCanPublishPublicly(account: Account, message: string): void {
  if (!canPublishPublicly(account)) throw new UserFacingError(message);
}

/** SQL: the joined `user` row belongs to someone who takes part (not a guest), even while the account is paused. */
export function participant(): SQL {
  return inArray(user.role, [...rolesWith("rewards.earn")]);
}

/** SQL: the joined `user` row can take part right now (not paused, not a guest). */
export function activeParticipant(now: Date): SQL {
  return and(participant(), or(eq(user.banned, false), lte(user.banExpires, now)))!;
}

/** Guests don't take part. A paused account can't either, but a pause that ends before the event keeps its place. */
export function cannotCome(account: Pick<typeof user.$inferSelect, "role" | "banned" | "banExpires">, startsAt: Date): boolean {
  if (!(rolesWith("rewards.earn") as readonly string[]).includes(account.role)) return true;
  return account.banned && (!account.banExpires || account.banExpires > startsAt);
}
