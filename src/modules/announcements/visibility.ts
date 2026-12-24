import "server-only";
import { and, eq, gt, gte, inArray, isNull, lte, ne, or, type SQL } from "drizzle-orm";
import { user } from "@/db/schema";
import type { SessionUser } from "@/lib/auth/types";
import { audienceRoles, audiencesOf } from "./access";
import type { AnnouncementAudience } from "./constants";
import { announcementsPosts as posts, announcementsReads as reads } from "./schema";

/**
 * The visibility rule, once. Every read outside the staff console (notice board, direct links, previous/next,
 * hub, unread counts, search, public news, RSS, sitemap) filters with `visibleTo`, and the notification claim
 * uses `liveWhere`, so a draft, scheduled, expired or wrong-audience post has no way out.
 */

/** Published, its time has come, and it hasn't expired. The SQL twin of `phaseOf(post, now) === "live"`. */
export function liveWhere(now: Date): SQL {
  return and(eq(posts.status, "published"), lte(posts.publishAt, now), or(isNull(posts.expiresAt), gt(posts.expiresAt, now)))!;
}

/** Live posts this viewer may read. Pass null for a visitor who isn't signed in: public posts only. */
export function visibleTo(viewer: Pick<SessionUser, "role" | "banned" | "consentStatus"> | null, now: Date): SQL {
  return and(liveWhere(now), inArray(posts.audience, audiencesOf(viewer)))!;
}

/**
 * Joins posts with the read records that count, for one person or for everyone. After staff ask everyone to confirm
 * again (`confirm_since`), older records don't: the post is unread and unconfirmed until that person opens it again.
 */
export function countedRead(userId?: string): SQL {
  return and(
    eq(reads.postId, posts.id),
    or(isNull(posts.confirmSince), gte(reads.readAt, posts.confirmSince)),
    userId ? eq(reads.userId, userId) : undefined,
  )!;
}

/** Accounts that can sign in: not paused, or the pause has run out. */
export function activeAccount(now: Date): SQL {
  return or(eq(user.banned, false), lte(user.banExpires, now))!;
}

/** Active accounts in an audience, without one person (or without leaving anyone out when that is null). */
export function audienceWhere(audience: AnnouncementAudience, now: Date, exceptUserId: string | null): SQL {
  return and(activeAccount(now), inArray(user.role, [...audienceRoles(audience)]), exceptUserId ? ne(user.id, exceptUserId) : undefined)!;
}
