import "server-only";
import { eq } from "drizzle-orm";
import { db, type Database } from "@/db";
import { user } from "@/db/schema";
import { UserFacingError } from "@/lib/actions";
import { can } from "@/lib/auth/permissions";
import { toSessionUser } from "@/lib/auth/session-user";
import type { SessionUser } from "@/lib/auth/types";
import { assertCanPost } from "@/lib/moderation";
import { contentVersion } from "@/lib/moderation/version";

const accountColumns = {
  id: user.id, name: user.name, username: user.username, role: user.role, grade: user.grade,
  ageBand: user.ageBand, consentStatus: user.consentStatus, avatar: user.avatar,
  banned: user.banned, banExpires: user.banExpires, mustChangePassword: user.mustChangePassword,
};

type Actor = Pick<SessionUser, "id">;
type Viewer = Pick<SessionUser, "id" | "role" | "banned" | "consentStatus">;
type Owned = { authorId: string | null; createdBy: string | null };

/** The account as stored right now, so a stale session can't get around a new ban, role or consent change. */
export async function requireAccount(viewer: Actor, database: Database = db): Promise<SessionUser> {
  const [row] = await database.select(accountColumns).from(user).where(eq(user.id, viewer.id)).limit(1);
  const account = row ? toSessionUser(row) : null;
  if (!account || account.mustChangePassword) throw new UserFacingError("Please sign in again to continue.");
  if (!can(account, "learn.use")) throw new UserFacingError("Your account can't make changes right now. Please talk to the club advisor.");
  return account;
}

/** Sharing, editing what you shared and "Helpful" need `content.post` (not guests, not while consent is pending). */
export async function requirePoster(viewer: Actor, database: Database = db): Promise<SessionUser> {
  const account = await requireAccount(viewer, database);
  assertCanPost(account);
  return account;
}

/**
 * Leaders and the advisor (`resources.manage`). Pass `writesText` for anything members will read: that also
 * needs posting permission, like other staff-written content.
 */
export async function requireLibrarian(viewer: Actor, database: Database = db, opts: { writesText?: boolean } = {}): Promise<SessionUser> {
  const account = await requireAccount(viewer, database);
  assertLibrarian(account);
  if (opts.writesText && !can(account, "content.post")) {
    throw new UserFacingError("You can write for the library once the advisor confirms your parent's permission.");
  }
  return account;
}

/** Cheap check for read paths that already hold a fresh session user. */
export function assertLibrarian(viewer: Pick<SessionUser, "role" | "banned" | "consentStatus"> | null | undefined): void {
  if (!can(viewer, "resources.manage")) throw new UserFacingError("Only club leaders and the advisor can manage the library.");
}

/** The person behind a resource: whoever shared it, or whoever added the club pick. */
export function ownerOf(item: Owned): string | null {
  return item.authorId ?? item.createdBy;
}

/**
 * Approving, archiving and featuring: staff, but a student leader never decides about something they shared
 * or a link they put there themselves. A second person always looks at it; the advisor can decide on anything.
 */
export function canDecide(viewer: Viewer, item: Owned): boolean {
  if (!can(viewer, "resources.manage")) return false;
  return viewer.role === "admin" || (item.authorId !== viewer.id && item.createdBy !== viewer.id);
}

export function assertCanDecide(actor: SessionUser, item: Owned, doing: "review" | "feature"): void {
  assertLibrarian(actor);
  if (canDecide(actor, item)) return;
  throw new UserFacingError(
    doing === "feature"
      ? "You can't feature something you added yourself. Ask another leader or the advisor."
      : "You can't review something you added yourself. Another leader or the advisor will look at it.",
  );
}

/** Club picks from the advisor go live right away; a student leader's picks wait for a second person. */
export function publishesDirectly(viewer: Viewer): boolean {
  return viewer.role === "admin" && can(viewer, "resources.manage");
}

type Content = { title: string; url: string | null; description: string; body: string; audience: string; kind: string; topic: string };

/**
 * Fingerprint of everything the form can change. Approve buttons and edit forms send back the one they were opened
 * with: nobody approves words they haven't read, and nobody overwrites a change they haven't seen.
 */
export function resourceVersion(item: Content): string {
  return contentVersion(item.title, item.url, item.description, item.body, item.audience, item.kind, item.topic);
}
