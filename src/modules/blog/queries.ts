import "server-only";
import { and, arrayContains, asc, count, desc, eq, inArray, isNotNull, ne, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { cache } from "react";
import { db } from "@/db";
import { user } from "@/db/schema";
import { can } from "@/lib/auth/permissions";
import { toAvatar } from "@/lib/auth/session-user";
import type { AvatarConfig, Role, SessionUser } from "@/lib/auth/types";
import type { ContentStatus } from "@/lib/moderation/types";
import { isTone, type Tone } from "@/lib/tones";
import { canReviewPost } from "./access";
import { BLOG_TAGS, REVIEW_FILTERS, type BlogPostSource, type BlogPostStatus, type BlogTagId, type ReviewFilter } from "./constants";
import { blogPosts } from "./schema";
import { countWords, effectiveExcerpt, findTag, isPubliclyVisible, isUuid, isValidSlug, normalizeTags, publicPageSlice, tagLabel } from "./service";

// =============================================================================================
// Public site (signed-out safe): published, non-hidden posts with the author's display name only —
// never usernames, emails, or anything from drafts.
// =============================================================================================

export type PublicPostSummary = {
  slug: string;
  title: string;
  excerpt: string;
  /** Fluent emoji key (see `@/lib/emoji`). */
  coverEmoji: string;
  tone: "teal" | "coral" | "sun" | "leaf" | "sky" | "grape" | "berry" | "ink";
  tags: string[];
  authorName: string;
  publishedAt: Date;
  readingMinutes: number;
};

/** A public card with the topic ids too (for links like `/blog?tag=writing`). */
export type PublicPostCard = PublicPostSummary & { tagIds: BlogTagId[] };

/** One public post page. `id` is only used for the signed-in Report button. */
export type PublicPost = PublicPostCard & { id: string; body: string };

/** Published by a reviewer and not hidden by a moderator. */
function publicWhere(): SQL {
  return and(
    eq(blogPosts.status, "published"),
    eq(blogPosts.moderationStatus, "published"),
    isNotNull(blogPosts.slug),
    isNotNull(blogPosts.publishedAt),
  )!;
}

const publicColumns = {
  id: blogPosts.id,
  slug: blogPosts.slug,
  title: blogPosts.title,
  excerpt: blogPosts.excerpt,
  // Enough of the body for a fallback teaser without loading whole posts into lists.
  lead: sql<string>`left(${blogPosts.body}, 1200)`,
  coverEmoji: blogPosts.coverEmoji,
  tone: blogPosts.tone,
  tags: blogPosts.tags,
  authorName: user.name,
  publishedAt: blogPosts.publishedAt,
  readingMinutes: blogPosts.readingMinutes,
};

type PublicRow = {
  slug: string | null;
  title: string;
  excerpt: string;
  lead: string;
  coverEmoji: string;
  tone: string;
  tags: string[] | null;
  authorName: string;
  publishedAt: Date | null;
  readingMinutes: number;
};

const toneOf = (value: string): Tone => (isTone(value) ? value : "teal");

function toCard(row: PublicRow): PublicPostCard {
  const tagIds = normalizeTags(row.tags);
  return {
    slug: row.slug ?? "",
    title: row.title,
    excerpt: effectiveExcerpt(row.excerpt, row.lead),
    coverEmoji: row.coverEmoji,
    tone: toneOf(row.tone),
    tags: tagIds.map(tagLabel),
    authorName: row.authorName,
    publishedAt: row.publishedAt ?? new Date(0),
    readingMinutes: Math.max(1, row.readingMinutes),
    tagIds,
  };
}

/** Exactly the contract shape (no internal ids) for other modules. */
function toSummary(card: PublicPostCard): PublicPostSummary {
  return {
    slug: card.slug,
    title: card.title,
    excerpt: card.excerpt,
    coverEmoji: card.coverEmoji,
    tone: card.tone,
    tags: card.tags,
    authorName: card.authorName,
    publishedAt: card.publishedAt,
    readingMinutes: card.readingMinutes,
  };
}

function clampLimit(limit: number | undefined, fallback: number, max: number): number {
  if (limit === undefined || !Number.isFinite(limit)) return fallback;
  return Math.min(Math.max(Math.floor(limit), 1), max);
}

function tagWhere(tagId: BlogTagId | undefined): SQL | undefined {
  return tagId ? arrayContains(blogPosts.tags, [tagId]) : undefined;
}

/**
 * Published posts, newest first. Safe for public pages: display names only, never usernames or emails.
 * `tag` accepts a topic id or label ("writing", "Meeting recap"); unknown topics return nothing.
 */
export async function listPublishedPosts(opts?: { limit?: number; tag?: string }): Promise<PublicPostSummary[]> {
  const tag = opts?.tag === undefined ? undefined : findTag(opts.tag);
  if (opts?.tag !== undefined && !tag) return [];
  const rows = await db
    .select(publicColumns)
    .from(blogPosts)
    .innerJoin(user, eq(user.id, blogPosts.authorId))
    .where(and(publicWhere(), tagWhere(tag?.id)))
    .orderBy(desc(blogPosts.publishedAt), desc(blogPosts.id))
    .limit(clampLimit(opts?.limit, 500, 500));
  return rows.map((row) => toSummary(toCard(row)));
}

/** One published post by slug (null when missing, unpublished or hidden). Deduplicated per request. */
export const getPublishedPost = cache(async (slug: string): Promise<PublicPost | null> => {
  if (!isValidSlug(slug)) return null;
  const [row] = await db
    .select({ ...publicColumns, body: blogPosts.body })
    .from(blogPosts)
    .innerJoin(user, eq(user.id, blogPosts.authorId))
    .where(and(publicWhere(), eq(blogPosts.slug, slug)))
    .limit(1);
  if (!row) return null;
  return { ...toCard({ ...row, lead: row.body }), id: row.id, body: row.body };
});

/** Did this reader write the post? The public data above never says who did. */
export async function wrotePost(viewer: Pick<SessionUser, "id">, postId: string): Promise<boolean> {
  const [own] = await db.select({ id: blogPosts.id }).from(blogPosts).where(and(eq(blogPosts.id, postId), eq(blogPosts.authorId, viewer.id))).limit(1);
  return !!own;
}

export type PublicPostsPage = {
  posts: PublicPostCard[];
  total: number;
  page: number;
  totalPages: number;
  tag: { id: BlogTagId; label: string } | null;
};

/** The /blog listing: page 1 = featured post + 9 cards, later pages 9 cards. */
export async function listPublicPostsPage(opts: { page?: number; tag?: string | null } = {}): Promise<PublicPostsPage> {
  const tag = opts.tag ? (findTag(opts.tag) ?? null) : null;
  if (opts.tag && !tag) return { posts: [], total: 0, page: 1, totalPages: 1, tag: null };
  const where = and(publicWhere(), tagWhere(tag?.id));
  const [{ total }] = await db.select({ total: count() }).from(blogPosts).where(where);
  const slice = publicPageSlice(opts.page ?? 1, total);
  const rows = total
    ? await db
        .select(publicColumns)
        .from(blogPosts)
        .innerJoin(user, eq(user.id, blogPosts.authorId))
        .where(where)
        .orderBy(desc(blogPosts.publishedAt), desc(blogPosts.id))
        .offset(slice.offset)
        .limit(slice.limit)
    : [];
  return {
    posts: rows.map(toCard),
    total,
    page: slice.page,
    totalPages: slice.totalPages,
    tag: tag ? { id: tag.id, label: tag.label } : null,
  };
}

/** Topics that have at least one public post (catalog order, with counts) and the number of public posts. */
export async function listPublicTopics(): Promise<{ total: number; topics: { id: BlogTagId; label: string; count: number }[] }> {
  const rows = await db.select({ tags: blogPosts.tags }).from(blogPosts).where(publicWhere());
  const counts = new Map<string, number>();
  for (const row of rows) for (const id of normalizeTags(row.tags)) counts.set(id, (counts.get(id) ?? 0) + 1);
  return {
    total: rows.length,
    topics: BLOG_TAGS.filter((tag) => counts.has(tag.id)).map((tag) => ({ id: tag.id, label: tag.label, count: counts.get(tag.id) ?? 0 })),
  };
}

/** "More from the club": the newest other public posts. */
export async function listMorePosts(excludeSlug: string, limit = 3): Promise<PublicPostCard[]> {
  const rows = await db
    .select(publicColumns)
    .from(blogPosts)
    .innerJoin(user, eq(user.id, blogPosts.authorId))
    .where(and(publicWhere(), ne(blogPosts.slug, excludeSlug)))
    .orderBy(desc(blogPosts.publishedAt), desc(blogPosts.id))
    .limit(clampLimit(limit, 3, 12));
  return rows.map(toCard);
}

// =============================================================================================
// Blog Studio (the author's own posts — drafts are private to their writer)
// =============================================================================================

const reviewer = alias(user, "blog_reviewer");

const studioColumns = {
  id: blogPosts.id,
  title: blogPosts.title,
  excerpt: blogPosts.excerpt,
  lead: sql<string>`left(${blogPosts.body}, 1200)`,
  coverEmoji: blogPosts.coverEmoji,
  tone: blogPosts.tone,
  tags: blogPosts.tags,
  status: blogPosts.status,
  moderationStatus: blogPosts.moderationStatus,
  flags: blogPosts.flags,
  slug: blogPosts.slug,
  readingMinutes: blogPosts.readingMinutes,
  submittedAt: blogPosts.submittedAt,
  publishedAt: blogPosts.publishedAt,
  reviewedAt: blogPosts.reviewedAt,
  reviewNote: blogPosts.reviewNote,
  source: blogPosts.source,
  takedownRequestedAt: blogPosts.takedownRequestedAt,
  createdAt: blogPosts.createdAt,
  updatedAt: blogPosts.updatedAt,
  authorId: blogPosts.authorId,
};

type StudioRow = {
  id: string;
  title: string;
  excerpt: string;
  lead: string;
  coverEmoji: string;
  tone: string;
  tags: string[] | null;
  status: BlogPostStatus;
  moderationStatus: ContentStatus;
  flags: string[] | null;
  slug: string | null;
  readingMinutes: number;
  submittedAt: Date | null;
  publishedAt: Date | null;
  reviewedAt: Date | null;
  reviewNote: string | null;
  source: BlogPostSource;
  takedownRequestedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  authorId: string;
};

export type StudioPostSummary = {
  id: string;
  title: string;
  /** What readers will see as the teaser (the summary or the opening lines). */
  excerpt: string;
  coverEmoji: string;
  tone: Tone;
  tags: BlogTagId[];
  status: BlogPostStatus;
  moderationStatus: ContentStatus;
  flags: string[];
  slug: string | null;
  readingMinutes: number;
  submittedAt: Date | null;
  publishedAt: Date | null;
  reviewedAt: Date | null;
  hasReviewNote: boolean;
  source: BlogPostSource;
  takedownRequestedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  /** `/blog/<slug>` while the post is live on the public site. */
  publicHref: string | null;
};

function toStudioSummary(row: StudioRow): StudioPostSummary {
  const visible = isPubliclyVisible(row);
  return {
    id: row.id,
    title: row.title,
    excerpt: effectiveExcerpt(row.excerpt, row.lead),
    coverEmoji: row.coverEmoji,
    tone: toneOf(row.tone),
    tags: normalizeTags(row.tags),
    status: row.status,
    moderationStatus: row.moderationStatus,
    flags: row.flags ?? [],
    slug: row.slug,
    readingMinutes: Math.max(1, row.readingMinutes),
    submittedAt: row.submittedAt,
    publishedAt: row.publishedAt,
    reviewedAt: row.reviewedAt,
    hasReviewNote: !!row.reviewNote,
    source: row.source,
    takedownRequestedAt: row.takedownRequestedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    publicHref: visible && row.slug ? `/blog/${row.slug}` : null,
  };
}

/** Every post the viewer wrote (any status), most recently changed first. */
export async function listMyPosts(viewer: Pick<SessionUser, "id">): Promise<StudioPostSummary[]> {
  const rows = await db
    .select(studioColumns)
    .from(blogPosts)
    .where(eq(blogPosts.authorId, viewer.id))
    .orderBy(desc(blogPosts.updatedAt), desc(blogPosts.id));
  return rows.map(toStudioSummary);
}

export type StudioPost = StudioPostSummary & {
  /** The author's own summary field (may be empty). */
  summary: string;
  body: string;
  reviewNote: string | null;
  reviewerName: string | null;
};

/** One of the viewer's own posts (null for anyone else's — staff use the review pages instead). */
export async function getMyPost(viewer: Pick<SessionUser, "id">, id: string): Promise<StudioPost | null> {
  if (!isUuid(id)) return null;
  const [row] = await db
    .select({ ...studioColumns, summary: blogPosts.excerpt, body: blogPosts.body, reviewerName: reviewer.name })
    .from(blogPosts)
    .leftJoin(reviewer, eq(reviewer.id, blogPosts.reviewedBy))
    .where(and(eq(blogPosts.id, id), eq(blogPosts.authorId, viewer.id)))
    .limit(1);
  if (!row) return null;
  return { ...toStudioSummary(row), summary: row.summary, body: row.body, reviewNote: row.reviewNote, reviewerName: row.reviewerName };
}

// =============================================================================================
// Review console (/admin/blog) — `blog.publish` only. Drafts never appear here.
// =============================================================================================

export type ReviewAuthor = { id: string; username: string; displayName: string; avatar: AvatarConfig; role: Role };

export type ReviewPostSummary = StudioPostSummary & {
  author: ReviewAuthor;
  /** The viewer wrote it (student leaders can't review their own posts). */
  isOwn: boolean;
  /** The viewer may publish / request changes / decline / unpublish / edit it. */
  canReview: boolean;
};

export type ReviewPost = ReviewPostSummary & {
  summary: string;
  body: string;
  reviewNote: string | null;
  reviewerName: string | null;
  wordCount: number;
};

const reviewColumns = {
  ...studioColumns,
  authorUsername: user.username,
  authorName: user.name,
  authorAvatar: user.avatar,
  authorRole: user.role,
};

type ReviewRow = StudioRow & { authorUsername: string; authorName: string; authorAvatar: unknown; authorRole: Role };

function toReviewSummary(viewer: SessionUser, row: ReviewRow): ReviewPostSummary {
  return {
    ...toStudioSummary(row),
    author: {
      id: row.authorId,
      username: row.authorUsername,
      displayName: row.authorName,
      avatar: toAvatar(row.authorAvatar),
      role: row.authorRole,
    },
    isOwn: row.authorId === viewer.id,
    canReview: canReviewPost(viewer, row),
  };
}

const FILTER_ORDER: Record<ReviewFilter, SQL[]> = {
  in_review: [asc(blogPosts.submittedAt), asc(blogPosts.id)],
  changes_requested: [desc(blogPosts.reviewedAt), desc(blogPosts.id)],
  published: [desc(blogPosts.publishedAt), desc(blogPosts.id)],
  declined: [desc(blogPosts.reviewedAt), desc(blogPosts.id)],
};

export function isReviewFilter(value: unknown): value is ReviewFilter {
  return typeof value === "string" && (REVIEW_FILTERS as readonly string[]).includes(value);
}

/** Posts in one review state (oldest submissions first in the queue). */
export async function listReviewPosts(viewer: SessionUser, filter: ReviewFilter, limit = 100): Promise<ReviewPostSummary[]> {
  if (!can(viewer, "blog.publish")) return [];
  const rows = await db
    .select(reviewColumns)
    .from(blogPosts)
    .innerJoin(user, eq(user.id, blogPosts.authorId))
    .where(eq(blogPosts.status, filter))
    .orderBy(...FILTER_ORDER[filter])
    .limit(clampLimit(limit, 100, 200));
  return rows.map((row) => toReviewSummary(viewer, row));
}

export type ReviewCounts = Record<ReviewFilter, number> & {
  /** In review and reviewable by this viewer (not their own, unless they're the advisor). */
  actionable: number;
  takedownRequests: number;
  hidden: number;
};

export async function countReviewPosts(viewer: SessionUser): Promise<ReviewCounts> {
  const counts: ReviewCounts = { in_review: 0, changes_requested: 0, published: 0, declined: 0, actionable: 0, takedownRequests: 0, hidden: 0 };
  if (!can(viewer, "blog.publish")) return counts;
  const rows = await db
    .select({
      status: blogPosts.status,
      authorId: blogPosts.authorId,
      takedownRequestedAt: blogPosts.takedownRequestedAt,
      moderationStatus: blogPosts.moderationStatus,
    })
    .from(blogPosts)
    .where(inArray(blogPosts.status, [...REVIEW_FILTERS]));
  for (const row of rows) {
    if (!isReviewFilter(row.status)) continue;
    counts[row.status] += 1;
    if (row.status === "in_review" && canReviewPost(viewer, row)) counts.actionable += 1;
    if (row.status === "published" && row.takedownRequestedAt) counts.takedownRequests += 1;
    if (row.moderationStatus === "hidden" || row.moderationStatus === "rejected") counts.hidden += 1;
  }
  return counts;
}

/** Posts waiting for a decision this viewer may make (for nav / overview badges). */
export async function countPostsAwaitingReview(viewer: SessionUser): Promise<number> {
  return (await countReviewPosts(viewer)).actionable;
}

/** One post for the review page (null for drafts — they stay private to their writer). */
export async function getReviewPost(viewer: SessionUser, id: string): Promise<ReviewPost | null> {
  if (!can(viewer, "blog.publish") || !isUuid(id)) return null;
  const [row] = await db
    .select({ ...reviewColumns, summary: blogPosts.excerpt, body: blogPosts.body, reviewerName: reviewer.name })
    .from(blogPosts)
    .innerJoin(user, eq(user.id, blogPosts.authorId))
    .leftJoin(reviewer, eq(reviewer.id, blogPosts.reviewedBy))
    .where(and(eq(blogPosts.id, id), ne(blogPosts.status, "draft")))
    .limit(1);
  if (!row) return null;
  return {
    ...toReviewSummary(viewer, row),
    summary: row.summary,
    body: row.body,
    reviewNote: row.reviewNote,
    reviewerName: row.reviewerName,
    wordCount: countWords(row.body),
  };
}

// =============================================================================================
// Hub widget
// =============================================================================================

export type BlogHubSummary = {
  canWrite: boolean;
  /** Drafts + posts waiting for the writer's changes. */
  drafts: number;
  changesRequested: number;
  inReview: number;
  latestDraft: { id: string; title: string; status: BlogPostStatus; updatedAt: Date; coverEmoji: string; tone: Tone; hasReviewNote: boolean } | null;
  latestPost: PublicPostSummary | null;
};

/** The viewer's own unpublished posts (private) and the newest public post. */
export async function getBlogHubSummary(viewer: Pick<SessionUser, "id" | "role" | "banned" | "consentStatus">): Promise<BlogHubSummary> {
  const [mine, latest] = await Promise.all([
    db
      .select({
        id: blogPosts.id,
        title: blogPosts.title,
        status: blogPosts.status,
        updatedAt: blogPosts.updatedAt,
        coverEmoji: blogPosts.coverEmoji,
        tone: blogPosts.tone,
        hasReviewNote: sql<boolean>`${blogPosts.reviewNote} is not null`,
      })
      .from(blogPosts)
      .where(and(eq(blogPosts.authorId, viewer.id), inArray(blogPosts.status, ["draft", "changes_requested", "in_review"])))
      .orderBy(desc(blogPosts.updatedAt), desc(blogPosts.id))
      .limit(100),
    listPublishedPosts({ limit: 1 }),
  ]);
  const open = mine.filter((post) => post.status !== "in_review");
  const next = open.find((post) => post.status === "changes_requested") ?? open[0];
  return {
    canWrite: can(viewer, "blog.write"),
    drafts: open.length,
    changesRequested: open.filter((post) => post.status === "changes_requested").length,
    inReview: mine.length - open.length,
    latestDraft: next ? { ...next, tone: toneOf(next.tone) } : null,
    latestPost: latest[0] ?? null,
  };
}
