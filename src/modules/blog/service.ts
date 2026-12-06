/**
 * Pure blog logic: slugs, word counts, reading time, excerpts, tags, pagination, statuses and the RSS
 * document. Client-safe and unit tested (no database, no request APIs).
 */
import type { ContentStatus } from "@/lib/moderation/types";
import {
  BLOG_LIMITS,
  BLOG_TAGS,
  FIRST_PAGE_SIZE,
  PAGE_SIZE,
  WORDS_PER_MINUTE,
  type BlogPostStatus,
  type BlogTag,
  type BlogTagId,
} from "./constants";

// ---------------------------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------------------------

/** Markdown → readable plain text (for word counts, excerpts and feeds). Not a sanitizer. */
export function plainText(markdown: string | null | undefined): string {
  return (markdown ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/```[\s\S]*?(?:```|$)/g, " ")
    .replace(/`([^`\n]*)`/g, "$1")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>\n]+>/g, " ")
    .replace(/^[ \t]{0,3}#{1,6}[ \t]+/gm, "")
    .replace(/^[ \t]{0,3}>[ \t]?/gm, "")
    .replace(/^[ \t]*(?:[-*+]|\d+[.)])[ \t]+(?:\[[ xX]\][ \t]+)?/gm, "")
    .replace(/^[ \t]*(?:[-*_][ \t]*){3,}$/gm, " ")
    .replace(/(\*\*|__|~~)(?=\S)([\s\S]*?\S)\1/g, "$2")
    .replace(/(^|[^\w*])[*_](?=\S)([^*_\n]*?\S)[*_](?=[^\w*]|$)/g, "$1$2")
    .replace(/\|/g, " ")
    .replace(/(^|\s):?-{3,}:?(?=\s|$)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function countWords(markdown: string | null | undefined): number {
  const text = plainText(markdown);
  if (!text) return 0;
  return text.split(" ").filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
}

/** "N min read" — at least one minute. */
export function readingMinutes(markdown: string | null | undefined): number {
  return Math.max(1, Math.round(countWords(markdown) / WORDS_PER_MINUTE));
}

/** The opening of a post as a one-line teaser (cut at a word boundary). */
export function excerptFrom(markdown: string | null | undefined, max = 180): string {
  const text = plainText(markdown);
  if (text.length <= max) return text;
  const cut = text.slice(0, max + 1);
  const lastSpace = cut.lastIndexOf(" ");
  const trimmed = (lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut.slice(0, max)).replace(/[\s.,;:!?\-–—]+$/u, "");
  return `${trimmed}…`;
}

/** The author's summary, or the first lines of the body when they left it blank. */
export function effectiveExcerpt(excerpt: string | null | undefined, body: string | null | undefined): string {
  return excerpt?.trim() || excerptFrom(body);
}

/** True when the body is long enough to submit for review. */
export function hasEnoughToSubmit(body: string | null | undefined): boolean {
  return plainText(body).length >= BLOG_LIMITS.submitMinChars;
}

// ---------------------------------------------------------------------------------------------
// Slugs
// ---------------------------------------------------------------------------------------------

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Post ids are UUIDs; anything else from a URL is rejected before touching the database. */
export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** URL-safe slug from a title: "Our First Meeting!" → "our-first-meeting". May be "" (no latin letters/digits). */
export function slugify(input: string, max = 72): string {
  const base = input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’‘`]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (base.length <= max) return base;
  const cut = base.slice(0, max);
  const lastDash = cut.lastIndexOf("-");
  return (lastDash > max / 2 ? cut.slice(0, lastDash) : cut).replace(/-+$/g, "");
}

export function isValidSlug(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 100 && SLUG_PATTERN.test(value);
}

/** `base`, or `base-2`, `base-3`… — the first one not in `taken`. */
export function uniqueSlug(base: string, taken: ReadonlySet<string>): string {
  const root = base || "post";
  if (!taken.has(root)) return root;
  for (let n = 2; ; n += 1) {
    const candidate = `${root}-${n}`;
    if (!taken.has(candidate)) return candidate;
  }
}

// ---------------------------------------------------------------------------------------------
// Tags
// ---------------------------------------------------------------------------------------------

/** A tag by id or label (case-insensitive), e.g. "writing" or "Meeting recap". */
export function findTag(value: string | null | undefined): BlogTag | undefined {
  const key = value?.trim().toLowerCase();
  if (!key) return undefined;
  return BLOG_TAGS.find((tag) => tag.id === key || tag.label.toLowerCase() === key);
}

export function tagLabel(id: string): string {
  return findTag(id)?.label ?? id;
}

/** Known tag ids only, de-duplicated, in the order given, capped at the per-post limit. */
export function normalizeTags(values: readonly string[] | null | undefined): BlogTagId[] {
  const ids: BlogTagId[] = [];
  for (const value of values ?? []) {
    const tag = findTag(value);
    if (tag && !ids.includes(tag.id)) ids.push(tag.id);
  }
  return ids.slice(0, BLOG_LIMITS.tags);
}

// ---------------------------------------------------------------------------------------------
// Statuses
// ---------------------------------------------------------------------------------------------

/** Authors can change a post only while it's a draft or waiting for their changes. */
export function isAuthorEditable(status: BlogPostStatus): boolean {
  return status === "draft" || status === "changes_requested";
}

type VisibilityFields = { status: BlogPostStatus; moderationStatus: ContentStatus; slug: string | null; publishedAt: Date | null };

/** On the public site: published by a reviewer and not hidden by a moderator. */
export function isPubliclyVisible(post: VisibilityFields): boolean {
  return post.status === "published" && post.moderationStatus === "published" && !!post.slug && !!post.publishedAt;
}

/**
 * One status for the shared moderation queue / reports: moderator decisions win, then the editorial
 * state ("pending" = not public yet, "rejected" = declined by a reviewer).
 */
export function moderationItemStatus(post: { status: BlogPostStatus; moderationStatus: ContentStatus }): ContentStatus {
  if (post.moderationStatus === "hidden" || post.moderationStatus === "rejected") return post.moderationStatus;
  if (post.status === "published") return post.moderationStatus === "published" ? "published" : "pending";
  if (post.status === "declined") return "rejected";
  return "pending";
}

// ---------------------------------------------------------------------------------------------
// Pagination (featured post + 3-column grid)
// ---------------------------------------------------------------------------------------------

export type PageSlice = { page: number; offset: number; limit: number; totalPages: number };

/** Page 1 holds `FIRST_PAGE_SIZE` posts (featured + grid), later pages `PAGE_SIZE`. Out-of-range pages clamp. */
export function publicPageSlice(requestedPage: number, total: number): PageSlice {
  const totalPages = total <= FIRST_PAGE_SIZE ? 1 : 1 + Math.ceil((total - FIRST_PAGE_SIZE) / PAGE_SIZE);
  const page = Math.min(Math.max(1, Number.isFinite(requestedPage) ? Math.floor(requestedPage) : 1), totalPages);
  if (page === 1) return { page, offset: 0, limit: FIRST_PAGE_SIZE, totalPages };
  return { page, offset: FIRST_PAGE_SIZE + (page - 2) * PAGE_SIZE, limit: PAGE_SIZE, totalPages };
}

// ---------------------------------------------------------------------------------------------
// RSS 2.0
// ---------------------------------------------------------------------------------------------

/** XML text escaping; also drops characters XML 1.0 can't carry. */
export function escapeXml(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export type FeedChannel = { title: string; link: string; feedUrl: string; description: string; language?: string };
export type FeedItem = { title: string; url: string; publishedAt: Date; authorName: string; excerpt: string; categories: string[] };

/** An RSS 2.0 document (display names only — never usernames or emails). */
export function buildRssFeed(channel: FeedChannel, items: readonly FeedItem[], now: Date = new Date()): string {
  const lastBuild = items.reduce((latest, item) => (item.publishedAt > latest ? item.publishedAt : latest), items[0]?.publishedAt ?? now);
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    "<channel>",
    `<title>${escapeXml(channel.title)}</title>`,
    `<link>${escapeXml(channel.link)}</link>`,
    `<description>${escapeXml(channel.description)}</description>`,
    `<language>${escapeXml(channel.language ?? "en-us")}</language>`,
    `<lastBuildDate>${lastBuild.toUTCString()}</lastBuildDate>`,
    `<atom:link href="${escapeXml(channel.feedUrl)}" rel="self" type="application/rss+xml"/>`,
    ...items.map((item) =>
      [
        "<item>",
        `<title>${escapeXml(item.title)}</title>`,
        `<link>${escapeXml(item.url)}</link>`,
        `<guid isPermaLink="true">${escapeXml(item.url)}</guid>`,
        `<pubDate>${item.publishedAt.toUTCString()}</pubDate>`,
        `<dc:creator>${escapeXml(item.authorName)}</dc:creator>`,
        ...item.categories.map((category) => `<category>${escapeXml(category)}</category>`),
        `<description>${escapeXml(item.excerpt)}</description>`,
        "</item>",
      ].join(""),
    ),
    "</channel>",
    "</rss>",
  ];
  return `${lines.join("\n")}\n`;
}
