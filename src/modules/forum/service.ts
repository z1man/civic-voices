/**
 * Pure forum helpers (client-safe, unit tested): permissions that don't need the database, text
 * excerpts for lists and search, highlighting, pagination and URL helpers.
 */
import { can } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/types";
import type { ContentStatus } from "@/lib/moderation/types";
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

/** Status after an author edit: a hidden or rejected item goes back to the queue instead of reappearing. */
export function screenedStatus(previous: ContentStatus, next: ContentStatus): ContentStatus {
  return previous === "hidden" || previous === "rejected" ? "pending" : next;
}

// ---------------------------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------------------------

/**
 * Rough Markdown → plain text for excerpts and search snippets (the result is never rendered as HTML).
 * Separate lines that don't end in punctuation (list items, short paragraphs) are joined with " · ".
 */
export function plainText(markdown: string): string {
  const lines = markdown
    .replace(/```[\s\S]*?```/g, "\n")
    .replace(/`([^`\n]*)`/g, "$1")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s{0,3}>\s?/gm, "")
    .replace(/^\s*(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/gm, "")
    .replace(/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/gm, "")
    .replace(/(\*\*|__)(?!\s)(.+?)(?<!\s)\1/g, "$2")
    .replace(/(^|[^\w*])([*_])(?!\s)(.+?)(?<!\s)\2(?![\w*])/g, "$1$3")
    .replace(/~~(.+?)~~/g, "$1")
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  return lines
    .map((line, index) => (index < lines.length - 1 && !/[.!?:;,…—–-]$/.test(line) ? `${line} ·` : line))
    .join(" ");
}

/** `text` cut to `max` characters on a word boundary, with an ellipsis when shortened. */
export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, Math.max(1, max - 1));
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

/** Plain-text excerpt of a Markdown body. */
export function excerpt(markdown: string, max = 160): string {
  return truncate(plainText(markdown), max);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function queryPattern(query: string): RegExp | null {
  const needle = query.trim();
  return needle ? new RegExp(escapeRegExp(needle), "giu") : null;
}

/** A window of `text` around the first case-insensitive match of `query` (or its start when there is none). */
export function excerptAround(text: string, query: string, radius = 80): string {
  const pattern = queryPattern(query);
  const index = pattern ? text.search(pattern) : -1;
  if (index < 0) return truncate(text, radius * 2);
  const matchLength = query.trim().length;
  let start = Math.max(0, index - radius);
  let end = Math.min(text.length, index + matchLength + radius);
  if (start > 0) {
    const space = text.indexOf(" ", start);
    if (space !== -1 && space < index) start = space + 1;
  }
  if (end < text.length) {
    const space = text.lastIndexOf(" ", end);
    if (space > index + matchLength) end = space;
  }
  return `${start > 0 ? "…" : ""}${text.slice(start, end).trim()}${end < text.length ? "…" : ""}`;
}

export type HighlightSegment = { text: string; match: boolean };

/** Split `text` into plain and matching (case-insensitive) segments for `<mark>` highlighting. */
export function highlightSegments(text: string, query: string): HighlightSegment[] {
  const pattern = queryPattern(query);
  if (!text) return [];
  if (!pattern) return [{ text, match: false }];
  const segments: HighlightSegment[] = [];
  let position = 0;
  for (const found of text.matchAll(pattern)) {
    const index = found.index ?? 0;
    if (found[0].length === 0) continue;
    if (index > position) segments.push({ text: text.slice(position, index), match: false });
    segments.push({ text: found[0], match: true });
    position = index + found[0].length;
  }
  if (position < text.length) segments.push({ text: text.slice(position), match: false });
  return segments;
}

/** Escape `%`, `_` and `\` so user input is matched literally by Postgres `ILIKE` (escape character `\`). */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

/** Search box value → normalized query (collapsed whitespace, capped length), "" when absent. */
export function normalizeQuery(raw: unknown): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, SEARCH_MAX).trim();
}

/** The title to show for a thread (removed threads show a placeholder). */
export function displayTitle(thread: { title: string; deletedAt: Date | null }): string {
  return thread.deletedAt ? REMOVED_LABEL : thread.title;
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;
}

// ---------------------------------------------------------------------------------------------
// Pages & links
// ---------------------------------------------------------------------------------------------

/** `?page=` value → a positive page number (1 when missing or invalid). */
export function parsePage(raw: unknown): number {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== "string" || !/^\d{1,6}$/.test(value)) return 1;
  return Math.max(1, Number(value));
}

export function pageCount(total: number, perPage: number): number {
  return Math.max(1, Math.ceil(Math.max(0, total) / perPage));
}

export function clampPage(page: number, totalPages: number): number {
  return Math.min(Math.max(1, Math.floor(page) || 1), Math.max(1, totalPages));
}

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
