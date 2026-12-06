import "server-only";
import { eq } from "drizzle-orm";
import { db, type Database } from "@/db";
import { user } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { can } from "@/lib/auth/permissions";
import { toSessionUser } from "@/lib/auth/session-user";
import type { SessionUser } from "@/lib/auth/types";

const accountColumns = {
  id: user.id, name: user.name, username: user.username, role: user.role, grade: user.grade,
  ageBand: user.ageBand, consentStatus: user.consentStatus, avatar: user.avatar,
  banned: user.banned, banExpires: user.banExpires, mustChangePassword: user.mustChangePassword,
};

/** Reload the account so a stale session can't bypass a new ban or role change. */
export async function reloadAccount(id: string, database: Database = db): Promise<SessionUser | null> {
  const [row] = await database.select(accountColumns).from(user).where(eq(user.id, id)).limit(1);
  return row ? toSessionUser(row) : null;
}

/**
 * Members, leaders, alumni and admins (`rewards.earn`) can log service hours — including under-13
 * members awaiting parent consent, because logs are private and not shared content. Guests can't.
 */
export async function requireVolunteer(viewer: Pick<SessionUser, "id">, database: Database = db): Promise<SessionUser> {
  const account = await reloadAccount(viewer.id, database);
  if (!account || account.mustChangePassword) throw new UserFacingError("Please sign in again to log service hours.");
  if (can(account, "rewards.earn")) return account;
  if (account.banned) throw new UserFacingError("Your account can't log hours right now. Please talk to the club advisor.");
  throw new UserFacingError("Guest accounts can browse opportunities, but only club members can log service hours.");
}

/** Only the club advisor (`volunteer.approve`, admins) reviews hours and manages listings. */
export async function requireApprover(viewer: Pick<SessionUser, "id">, database: Database = db): Promise<SessionUser> {
  const account = await reloadAccount(viewer.id, database);
  if (!account || account.mustChangePassword || !can(account, "volunteer.approve")) {
    throw new UserFacingError("Only the club advisor can review volunteer hours and listings.");
  }
  return account;
}

/** Cheap check for read paths that already hold a fresh session user. */
export function assertApprover(viewer: Pick<SessionUser, "role" | "banned" | "consentStatus"> | null | undefined): void {
  if (!can(viewer, "volunteer.approve")) throw new UserFacingError("Only the club advisor can review volunteer hours and listings.");
}
