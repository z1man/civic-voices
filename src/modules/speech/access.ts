import "server-only";
import { eq, ne } from "drizzle-orm";
import { db, type Database } from "@/db";
import { user } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { can } from "@/lib/auth/permissions";
import { toSessionUser } from "@/lib/auth/session-user";
import type { SessionUser } from "@/lib/auth/types";
import { assertCanPost } from "@/lib/moderation";
import { speechFeedback } from "./schema";

export const accountColumns = {
  id: user.id, name: user.name, username: user.username, role: user.role, grade: user.grade,
  ageBand: user.ageBand, consentStatus: user.consentStatus, avatar: user.avatar,
  banned: user.banned, banExpires: user.banExpires, mustChangePassword: user.mustChangePassword,
};

/** Reload permissions: a stale session or service caller must not bypass a revoked consent/ban. */
export async function activeAccount(id: string, database: Database = db): Promise<SessionUser | null> {
  const [row] = await database.select(accountColumns).from(user).where(eq(user.id, id)).limit(1);
  if (!row) return null;
  const account = toSessionUser(row);
  return can(account, "learn.use") && !account.mustChangePassword ? account : null;
}

export async function requireSpeechActor(viewer: Pick<SessionUser, "id">, database: Database, posting = false): Promise<SessionUser> {
  const actor = await activeAccount(viewer.id, database);
  if (!actor) throw new UserFacingError("Your account can't use this speech right now. Please sign in again or talk to the advisor.");
  if (posting) assertCanPost(actor);
  return actor;
}

/** Leaders moderate neither what `personId` (they themselves) wrote nor feedback about their own speech. */
export function canModerateSpeech(actor: SessionUser, personId: string): boolean {
  return can(actor, "content.moderate") && (actor.id !== personId || can(actor, "users.manage"));
}

export function assertSpeechModerator(actor: SessionUser, personId: string): void {
  if (!can(actor, "content.moderate")) throw new UserFacingError("Only moderators can do that.");
  if (!canModerateSpeech(actor, personId)) throw new UserFacingError("You can't moderate your own posts — the advisor will review them.");
}

/** SQL: real feedback, not the empty row that deleting feedback nobody approved leaves behind (`deleteSpeechFeedback`). */
export const feedbackHasWords = ne(speechFeedback.glow, "");
