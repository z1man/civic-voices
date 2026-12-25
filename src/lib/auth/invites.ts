import "server-only";
import { eq, sql } from "drizzle-orm";
import { CLUB } from "@/config/club";
import { db as defaultDb, type Database } from "@/db";
import { invites } from "@/db/schema";
import { normalizeInviteCode } from "@/lib/codes";

export type InviteRow = typeof invites.$inferSelect;

/** Why an invite can't be redeemed. */
export type InviteProblem = "not_found" | "revoked" | "expired" | "used_up";

/** Lifecycle status shown in the admin console. */
export type InviteStatus = "active" | "revoked" | "expired" | "used_up";

export const INVITE_PROBLEM_MESSAGES: Record<InviteProblem, string> = {
  not_found: `We couldn't find that invite code. Check it with ${CLUB.advisor.name} and try again.`,
  revoked: `That invite code is no longer active. Ask ${CLUB.advisor.name} for a new one.`,
  expired: `That invite code has expired. Ask ${CLUB.advisor.name} for a new one.`,
  used_up: `That invite code has already been used. Ask ${CLUB.advisor.name} for a new one.`,
};

type InviteLike = Pick<InviteRow, "revokedAt" | "expiresAt" | "uses" | "maxUses">;

/** Pure check: why this invite can't be used right now (or `null` if it can). */
export function inviteProblem(invite: InviteLike | null | undefined, now: Date = new Date()): InviteProblem | null {
  if (!invite) return "not_found";
  if (invite.revokedAt) return "revoked";
  if (invite.expiresAt && invite.expiresAt.getTime() <= now.getTime()) return "expired";
  if (invite.uses >= invite.maxUses) return "used_up";
  return null;
}

export function inviteStatus(invite: InviteLike, now: Date = new Date()): InviteStatus {
  const problem = inviteProblem(invite, now);
  return problem === null || problem === "not_found" ? "active" : problem;
}

/** Look up an invite by (un-normalized) code. */
export async function findInvite(code: string, opts: { db?: Database } = {}): Promise<InviteRow | null> {
  const database = opts.db ?? defaultDb;
  const [row] = await database.select().from(invites).where(eq(invites.code, normalizeInviteCode(code))).limit(1);
  return row ?? null;
}

/**
 * Lock, validate and consume one use of an invite. Call inside the same transaction that creates the
 * account so a failed sign-up doesn't burn a use and two people can't race for the last use.
 */
export async function redeemInvite(
  tx: Database,
  code: string,
  now: Date = new Date(),
): Promise<{ ok: true; invite: InviteRow } | { ok: false; problem: InviteProblem }> {
  const [invite] = await tx
    .select()
    .from(invites)
    .where(eq(invites.code, normalizeInviteCode(code)))
    .limit(1)
    .for("update");
  const problem = inviteProblem(invite, now);
  if (problem) return { ok: false, problem };
  const [updated] = await tx
    .update(invites)
    .set({ uses: sql`${invites.uses} + 1` })
    .where(eq(invites.id, invite.id))
    .returning();
  return { ok: true, invite: updated };
}
