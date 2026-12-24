/**
 * Pure forum helpers (client-safe, unit tested): permissions that don't need the database, text
 * excerpts for lists and search, highlighting, pagination and URL helpers.
 */
import { can } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/types";
import type { ContentStatus } from "@/lib/moderation/types";
import { normalizeSearch } from "@/lib/text";
import { REMOVED_LABEL, SEARCH_MAX } from "./constants";

type Actor = Pick<SessionUser, "id" | "role" | "banned" | "consentStatus">;

// ---------------------------------------------------------------------------------------------
// Permissions
// ---------------------------------------------------------------------------------------------

/** May `user` start a discussion in this category? Staff-only categories need `content.moderate`. */
export function canStartThreadIn(user: Actor | null | undefined, category: { staffOnlyThreads: boolean }): boolean {
  return can(user, "content.post") && (!category.staffOnlyThreads || can(user, "content.moderate"));
}

/**
 * May `user` use moderator tools (pin, lock, hide, restore) on an item by `authorId`? Student
 * leaders never moderate their own posts; only the advisor (admin) may act on their own content.
 */
export function canModerateItem(user: Actor | null | undefined, authorId: string): boolean {
  if (!user || !can(user, "content.moderate")) return false;
  return user.id !== authorId || user.role === "admin";
}

export type ReplyGate = { open: true } | { open: false; reason: string };

/** Whether a thread takes new replies, and if not, a friendly reason. */
export function replyGate(thread: { status: ContentStatus; locked: boolean; deletedAt: Date | null }): ReplyGate {
  if (thread.deletedAt) return { open: false, reason: "This discussion was removed by its author, so it can't take new replies." };
  if (thread.status !== "published") return { open: false, reason: "Replies open once a moderator approves this discussion." };
  if (thread.locked) return { open: false, reason: "This discussion is locked, so it can't take new replies." };
  return { open: true };
}

// ---------------------------------------------------------------------------------------------
// Text & paging (shared helpers, re-exported for the module)
// ---------------------------------------------------------------------------------------------

export {
  clampPage,
  escapeLike,
  excerpt,
  excerptAround,
  highlightSegments,
  pageCount,
  parsePage,
  plainText,
  plural,
  truncate,
  type HighlightSegment,
} from "@/lib/text";

/** Search box value → normalized query (collapsed whitespace, capped length), "" when absent. */
export function normalizeQuery(raw: unknown): string {
  return normalizeSearch(raw, SEARCH_MAX);
}

/** The title to show for a thread (removed threads show a placeholder). */
export function displayTitle(thread: { title: string; deletedAt: Date | null }): string {
  return thread.deletedAt ? REMOVED_LABEL : thread.title;
}

// ---------------------------------------------------------------------------------------------
// Links
// ---------------------------------------------------------------------------------------------

export function threadHref(threadId: string): string {
  return `/forum/t/${threadId}`;
}

/** Link to one reply: the thread page resolves `?post=` to the right page, the hash scrolls to it. */
export function replyHref(threadId: string, postId: string): string {
  return `/forum/t/${threadId}?post=${postId}#post-${postId}`;
}

export function categoryHref(slug: string): string {
  return `/forum/c/${slug}`;
}
