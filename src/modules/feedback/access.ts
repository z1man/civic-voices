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

/** Reload the account so a stale session can't bypass a new ban, consent change or role change. */
export async function reloadAccount(id: string, database: Database = db): Promise<SessionUser | null> {
  const [row] = await database.select(accountColumns).from(user).where(eq(user.id, id)).limit(1);
  return row ? toSessionUser(row) : null;
}

export async function requireFeedbackAuthor(viewer: Pick<SessionUser, "id">, database: Database = db): Promise<SessionUser> {
  const account = await reloadAccount(viewer.id, database);
  if (!account || account.mustChangePassword) throw new UserFacingError("Please sign in again to send feedback.");
  if (can(account, "feedback.submit")) return account;
  if (account.consentStatus === "pending" && !account.banned) {
    throw new UserFacingError("You can send feedback once the club advisor confirms your parent's permission. Until then, a club leader can pass your idea along!");
  }
  throw new UserFacingError("Your account can't send feedback right now. Please talk to the club advisor.");
}

export async function requireFeedbackManager(viewer: Pick<SessionUser, "id">, database: Database = db): Promise<SessionUser> {
  const account = await reloadAccount(viewer.id, database);
  if (!account || account.mustChangePassword || !can(account, "feedback.manage")) {
    throw new UserFacingError("Only the club advisor can manage feedback.");
  }
  return account;
}

/** Cheap check for read paths that already hold a fresh session user. */
export function assertFeedbackManager(viewer: Pick<SessionUser, "role" | "banned" | "consentStatus"> | null | undefined): void {
  if (!can(viewer, "feedback.manage")) throw new UserFacingError("Only the club advisor can manage feedback.");
}
