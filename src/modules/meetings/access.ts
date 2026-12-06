import "server-only";
import { eq } from "drizzle-orm";
import { db, type Database } from "@/db";
import { user } from "@/db/schema";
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

/** Reload the account so a stale session can't bypass a new ban, role or consent change. */
export async function reloadAccount(id: string, database: Database = db): Promise<SessionUser | null> {
  const [row] = await database.select(accountColumns).from(user).where(eq(user.id, id)).limit(1);
  return row ? toSessionUser(row) : null;
}

async function signedIn(viewer: Pick<SessionUser, "id">, database: Database): Promise<SessionUser> {
  const account = await reloadAccount(viewer.id, database);
  if (!account || account.mustChangePassword) throw new UserFacingError("Please sign in again to continue.");
  return account;
}

/**
 * Members, leaders, alumni and the advisor can RSVP and check in (`rewards.earn`). Consent-pending
 * members can too (it isn't posting). Guests and paused accounts can't.
 */
export async function requireAttendee(viewer: Pick<SessionUser, "id">, database: Database = db): Promise<SessionUser> {
  const account = await signedIn(viewer, database);
  if (can(account, "rewards.earn")) return account;
  if (account.banned) throw new UserFacingError("Your account can't do that right now. Please talk to the club advisor.");
  throw new UserFacingError("Guests can follow the schedule, but RSVPs and check-ins are for club members.");
}

/**
 * Leaders and the advisor (`meetings.manage`). Pass `writesText` for edits members will read (titles,
 * agendas, minutes, reasons): those also need posting permission, like other staff-written content.
 */
export async function requireMeetingStaff(
  viewer: Pick<SessionUser, "id">,
  database: Database = db,
  opts: { writesText?: boolean } = {},
): Promise<SessionUser> {
  const account = await signedIn(viewer, database);
  if (!can(account, "meetings.manage")) throw new UserFacingError("Only club leaders and the advisor can manage meetings.");
  if (opts.writesText && !can(account, "content.post")) {
    throw new UserFacingError("You can edit meeting notes once the advisor confirms your parent's permission.");
  }
  return account;
}

/** Cheap check for read paths that already hold a fresh session user. */
export function assertMeetingStaff(viewer: Pick<SessionUser, "role" | "banned" | "consentStatus"> | null | undefined): void {
  if (!can(viewer, "meetings.manage")) throw new UserFacingError("Only club leaders and the advisor can manage meetings.");
}
