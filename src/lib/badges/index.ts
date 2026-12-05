import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db as defaultDb, type Database } from "@/db";
import { user, userBadges } from "@/db/schema";
import { can } from "@/lib/auth/permissions";
import { award } from "@/lib/economy";
import { notify } from "@/lib/notifications";
import { BADGE_MAP, type BadgeDef, type BadgeId } from "./catalog";

export { BADGES, BADGE_MAP, getBadge, isBadgeId, type BadgeDef, type BadgeId, type BadgeCategory } from "./catalog";

export type EarnedBadge = { badge: BadgeDef; awardedAt: Date };

/**
 * Award a badge once (idempotent). On the first award: sends a notification and grants the
 * badge's coin bonus. Guests (no `rewards.earn`) never receive badges. Returns true if newly awarded.
 *
 * ```ts
 * await awardBadge(user.id, "first-forum-post");
 * ```
 */
export async function awardBadge(userId: string, badgeId: BadgeId, opts: { db?: Database } = {}): Promise<boolean> {
  const badge = BADGE_MAP[badgeId];
  if (!badge) throw new Error(`Unknown badge "${badgeId}"`);
  const database = opts.db ?? defaultDb;

  const [account] = await database
    .select({ role: user.role, banned: user.banned, consentStatus: user.consentStatus })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  if (!account || !can(account, "rewards.earn")) return false;

  return database.transaction(async (tx) => {
    const inserted = await tx
      .insert(userBadges)
      .values({ userId, badgeId })
      .onConflictDoNothing()
      .returning({ badgeId: userBadges.badgeId });
    if (inserted.length === 0) return false;

    await notify(
      userId,
      {
        type: "badge",
        title: `New badge: ${badge.name}`,
        body: badge.description,
        href: "/hub/achievements",
        emoji: badge.emoji,
      },
      { db: tx },
    );
    if (badge.coins > 0) {
      await award(userId, { coins: badge.coins }, "badge", { refType: "badge", refId: badgeId, dailyCap: null, quiet: true, db: tx });
    }
    return true;
  });
}

/** Badges a user has earned, oldest first. */
export async function getUserBadges(userId: string, opts: { db?: Database } = {}): Promise<EarnedBadge[]> {
  const database = opts.db ?? defaultDb;
  const rows = await database
    .select({ badgeId: userBadges.badgeId, awardedAt: userBadges.awardedAt })
    .from(userBadges)
    .where(eq(userBadges.userId, userId))
    .orderBy(asc(userBadges.awardedAt));
  return rows.flatMap((row) => {
    const badge = BADGE_MAP[row.badgeId as BadgeId];
    return badge ? [{ badge, awardedAt: row.awardedAt }] : [];
  });
}

export async function hasBadge(userId: string, badgeId: BadgeId, opts: { db?: Database } = {}): Promise<boolean> {
  const database = opts.db ?? defaultDb;
  const rows = await database
    .select({ badgeId: userBadges.badgeId })
    .from(userBadges)
    .where(and(eq(userBadges.userId, userId), eq(userBadges.badgeId, badgeId)))
    .limit(1);
  return rows.length > 0;
}
