import "server-only";
import { and, asc, count, desc, eq, gt, gte, inArray, isNotNull, isNull, lt, lte, ne, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { cache } from "react";
import { db } from "@/db";
import { user } from "@/db/schema";
import { can } from "@/lib/auth/permissions";
import { toAvatar } from "@/lib/auth/session-user";
import type { AvatarConfig, Role, SessionUser } from "@/lib/auth/types";
import { clampPage, pageCount } from "@/lib/text";
import { isUuid, isValidSlug } from "@/modules/blog/service";
import { assertPublisher, audienceRoles, canDelete, canManageAudience } from "./access";
import {
  ANNOUNCEMENT_AUDIENCES,
  MEMBER_PAGE_SIZE,
  NEWS_PAGE_SIZE,
  STAFF_PAGE_SIZE,
  type AnnouncementAudience,
  type AnnouncementCategory,
  type AnnouncementPhase,
  type StaffView,
} from "./constants";
import { announcementsPosts as posts, announcementsReads as reads } from "./schema";
import { hasBeenLive, phaseOf, summaryOf, type Reach } from "./service";
import { activeAccount, audienceWhere, countedRead, liveWhere, visibleTo } from "./visibility";

/** Enough of the body for a teaser without loading whole posts into lists. */
const lead = sql<string>`left(${posts.body}, 1200)`;

// =============================================================================================
// Notice board (signed-in members). Every query filters with `visibleTo(viewer, now)`.
// =============================================================================================

export type NoticeCard = {
  id: string;
  slug: string;
  title: string;
  /** The summary, or the opening lines. */
  summary: string;
  category: AnnouncementCategory;
  audience: AnnouncementAudience;
  pinned: boolean;
  publishedAt: Date;
  editedAt: Date | null;
  /** The viewer hasn't opened it, or not since everyone was asked to confirm again (never true for the writer). */
  unread: boolean;
  /** The club asks readers to confirm it, and the viewer hasn't yet. */
  needsConfirmation: boolean;
  acknowledgedAt: Date | null;
};

const noticeColumns = {
  id: posts.id,
  slug: posts.slug,
  title: posts.title,
  summary: posts.summary,
  body: lead,
  category: posts.category,
  audience: posts.audience,
  pinned: posts.pinned,
  needsAck: posts.needsAck,
  publishAt: posts.publishAt,
  editedAt: posts.editedAt,
  authorId: posts.authorId,
  readId: reads.id,
  acknowledgedAt: reads.acknowledgedAt,
};

type NoticeRow = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  body: string;
  category: AnnouncementCategory;
  audience: AnnouncementAudience;
  pinned: boolean;
  needsAck: boolean;
  publishAt: Date | null;
  editedAt: Date | null;
  authorId: string | null;
  readId: string | null;
  acknowledgedAt: Date | null;
};

type Viewer = Pick<SessionUser, "id" | "role" | "banned" | "consentStatus">;

function toNotice(row: NoticeRow, viewer: Pick<SessionUser, "id">): NoticeCard {
  const wroteIt = row.authorId === viewer.id;
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: summaryOf(row),
    category: row.category,
    audience: row.audience,
    pinned: row.pinned,
    publishedAt: row.publishAt ?? new Date(0),
    editedAt: row.editedAt,
    unread: !row.readId && !wroteIt,
    needsConfirmation: row.needsAck && !row.acknowledgedAt && !wroteIt,
    acknowledgedAt: row.acknowledgedAt,
  };
}

const notMine = (viewer: Pick<SessionUser, "id">) => or(isNull(posts.authorId), ne(posts.authorId, viewer.id))!;
const unreadWhere = (viewer: Pick<SessionUser, "id">) => and(isNull(reads.id), notMine(viewer))!;
const waitingWhere = (viewer: Pick<SessionUser, "id">) => and(eq(posts.needsAck, true), isNull(reads.acknowledgedAt), notMine(viewer))!;
const newestFirst = [desc(posts.publishAt), desc(posts.id)];

export type NoticeBoard = {
  /** Pinned posts, newest first (only on the first page). */
  pinned: NoticeCard[];
  /** Everything else, newest first. */
  latest: NoticeCard[];
  page: number;
  totalPages: number;
  /** All posts this viewer can read, whatever the filter. */
  total: number;
  /** Posts per category for the filter chips (only categories in use). */
  categories: { category: AnnouncementCategory; count: number }[];
  unread: number;
  /** Posts that still wait for the viewer's confirmation (opened or not). */
  toConfirm: number;
};

/** The notice board: pinned first, then newest, with the viewer's own read state. */
export async function getNoticeBoard(
  viewer: Viewer,
  opts: { category?: AnnouncementCategory | null; page?: number; now?: Date } = {},
): Promise<NoticeBoard> {
  const now = opts.now ?? new Date();
  const visible = visibleTo(viewer, now);
  const where = and(visible, opts.category ? eq(posts.category, opts.category) : undefined);

  const tally = (condition: SQL) => sql<number>`count(*) filter (where ${condition})`.mapWith(Number);
  const [groups, [mine]] = await Promise.all([
    db.select({ category: posts.category, pinned: posts.pinned, n: count() }).from(posts).where(visible).groupBy(posts.category, posts.pinned),
    db
      .select({ unread: tally(unreadWhere(viewer)), toConfirm: tally(waitingWhere(viewer)) })
      .from(posts)
      .leftJoin(reads, countedRead(viewer.id))
      .where(visible),
  ]);
  const matching = groups.filter((group) => !opts.category || group.category === opts.category);
  const latestTotal = matching.filter((group) => !group.pinned).reduce((sum, group) => sum + group.n, 0);
  const totalPages = pageCount(latestTotal, MEMBER_PAGE_SIZE);
  const page = clampPage(opts.page ?? 1, totalPages);

  const list = (extra: SQL) => db.select(noticeColumns).from(posts).leftJoin(reads, countedRead(viewer.id)).where(and(where, extra)).orderBy(...newestFirst).$dynamic();
  const [pinned, latest] = await Promise.all([
    page === 1 && matching.some((group) => group.pinned) ? list(eq(posts.pinned, true)) : Promise.resolve([]),
    latestTotal > 0 ? list(eq(posts.pinned, false)).limit(MEMBER_PAGE_SIZE).offset((page - 1) * MEMBER_PAGE_SIZE) : Promise.resolve([]),
  ]);

  const perCategory = new Map<AnnouncementCategory, number>();
  for (const group of groups) perCategory.set(group.category, (perCategory.get(group.category) ?? 0) + group.n);
  return {
    pinned: pinned.map((row) => toNotice(row, viewer)),
    latest: latest.map((row) => toNotice(row, viewer)),
    page,
    totalPages,
    total: groups.reduce((sum, group) => sum + group.n, 0),
    categories: [...perCategory].map(([category, n]) => ({ category, count: n })),
    unread: mine?.unread ?? 0,
    toConfirm: mine?.toConfirm ?? 0,
  };
}

export type Neighbour = { slug: string; title: string; publishedAt: Date };

export type Notice = NoticeCard & {
  body: string;
  /** The writer's own summary ("" when there is none). */
  ownSummary: string;
  linkUrl: string | null;
  linkLabel: string | null;
  /** The club asks readers to confirm this one. */
  needsAck: boolean;
  /** When everyone was asked to confirm again, because the text had changed. */
  confirmSince: Date | null;
  wroteIt: boolean;
  /** The viewer has opened it before. Counts for the writer too, whose own notification it clears. */
  opened: boolean;
  /** Who posted it. Members' pages only: public news is signed with the club's name. */
  author: { username: string; displayName: string; avatar: AvatarConfig; role: Role } | null;
  newer: Neighbour | null;
  older: Neighbour | null;
};

/** The visible posts right before and after this one, by publication time. */
async function neighbours(where: SQL, post: { id: string; publishAt: Date }): Promise<{ newer: Neighbour | null; older: Neighbour | null }> {
  const columns = { slug: posts.slug, title: posts.title, publishedAt: posts.publishAt };
  const [newer, older] = await Promise.all([
    db
      .select(columns)
      .from(posts)
      .where(and(where, or(gt(posts.publishAt, post.publishAt), and(eq(posts.publishAt, post.publishAt), gt(posts.id, post.id)))))
      .orderBy(asc(posts.publishAt), asc(posts.id))
      .limit(1),
    db
      .select(columns)
      .from(posts)
      .where(and(where, or(lt(posts.publishAt, post.publishAt), and(eq(posts.publishAt, post.publishAt), lt(posts.id, post.id)))))
      .orderBy(...newestFirst)
      .limit(1),
  ]);
  const link = (row: { slug: string; title: string; publishedAt: Date | null } | undefined): Neighbour | null =>
    row ? { slug: row.slug, title: row.title, publishedAt: row.publishedAt ?? post.publishAt } : null;
  return { newer: link(newer[0]), older: link(older[0]) };
}

/** One announcement for a signed-in reader. Null when it doesn't exist or isn't for them right now. */
export async function getNotice(viewer: Viewer, slug: string, now: Date = new Date()): Promise<Notice | null> {
  if (!isValidSlug(slug)) return null;
  const visible = visibleTo(viewer, now);
  const [row] = await db
    .select({
      ...noticeColumns,
      body: posts.body,
      linkUrl: posts.linkUrl,
      linkLabel: posts.linkLabel,
      confirmSince: posts.confirmSince,
      username: user.username,
      displayName: user.name,
      avatar: user.avatar,
      role: user.role,
    })
    .from(posts)
    .leftJoin(reads, countedRead(viewer.id))
    .leftJoin(user, eq(user.id, posts.authorId))
    .where(and(visible, eq(posts.slug, slug)))
    .limit(1);
  if (!row?.publishAt) return null;
  return {
    ...toNotice(row, viewer),
    body: row.body,
    ownSummary: row.summary,
    linkUrl: row.linkUrl,
    linkLabel: row.linkLabel,
    needsAck: row.needsAck,
    confirmSince: row.confirmSince,
    wroteIt: row.authorId === viewer.id,
    opened: !!row.readId,
    author: row.username && row.role ? { username: row.username, displayName: row.displayName ?? "", avatar: toAvatar(row.avatar), role: row.role } : null,
    ...(await neighbours(visible, { id: row.id, publishAt: row.publishAt })),
  };
}

/** How many announcements the viewer can read but hasn't opened. */
export async function countUnreadAnnouncements(viewer: Viewer, now: Date = new Date()): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(posts)
    .leftJoin(reads, countedRead(viewer.id))
    .where(and(visibleTo(viewer, now), unreadWhere(viewer)));
  return row?.n ?? 0;
}

/**
 * Up to three announcements for the hub: unread ones, ones still waiting for the viewer's confirmation, and
 * pinned ones. What needs the viewer comes first. Empty when there is nothing to show.
 */
export async function getHubAnnouncements(viewer: Viewer, now: Date = new Date()): Promise<NoticeCard[]> {
  const waiting = waitingWhere(viewer);
  const unread = unreadWhere(viewer);
  const rows = await db
    .select(noticeColumns)
    .from(posts)
    .leftJoin(reads, countedRead(viewer.id))
    .where(and(visibleTo(viewer, now), or(unread, waiting, eq(posts.pinned, true))))
    .orderBy(sql`case when ${waiting} then 0 when ${unread} then 1 else 2 end`, desc(posts.pinned), ...newestFirst)
    .limit(3);
  return rows.map((row) => toNotice(row, viewer));
}

// =============================================================================================
// Public news (no session): public posts only, signed with the club's name. These types never carry ids,
// writers, readers or counts.
// =============================================================================================

export type PublicNewsItem = {
  slug: string;
  title: string;
  summary: string;
  category: AnnouncementCategory;
  pinned: boolean;
  publishedAt: Date;
  /** The last visible change (equal to `publishedAt` when it was never edited). */
  updatedAt: Date;
};

export type PublicNews = PublicNewsItem & { body: string; ownSummary: string; linkUrl: string | null; linkLabel: string | null };

const newsColumns = {
  slug: posts.slug,
  title: posts.title,
  summary: posts.summary,
  body: lead,
  category: posts.category,
  pinned: posts.pinned,
  publishAt: posts.publishAt,
  editedAt: posts.editedAt,
};

type NewsRow = Pick<NoticeRow, "slug" | "title" | "summary" | "body" | "category" | "pinned" | "publishAt" | "editedAt">;

function toNews(row: NewsRow): PublicNewsItem {
  const publishedAt = row.publishAt ?? new Date(0);
  return {
    slug: row.slug,
    title: row.title,
    summary: summaryOf(row),
    category: row.category,
    pinned: row.pinned,
    publishedAt,
    updatedAt: row.editedAt && row.editedAt > publishedAt ? row.editedAt : publishedAt,
  };
}

function clampLimit(limit: number | undefined, fallback: number, max: number): number {
  if (limit === undefined || !Number.isFinite(limit)) return fallback;
  return Math.min(Math.max(Math.floor(limit), 1), max);
}

/**
 * Public announcements that are live right now. Pinned ones come first; pass `order: "newest"` for feeds.
 * Safe for signed-out pages.
 */
export async function listPublicNews(
  opts: { limit?: number; offset?: number; order?: "pinned" | "newest"; now?: Date } = {},
): Promise<PublicNewsItem[]> {
  const rows = await db
    .select(newsColumns)
    .from(posts)
    .where(visibleTo(null, opts.now ?? new Date()))
    .orderBy(...(opts.order === "newest" ? [] : [desc(posts.pinned)]), ...newestFirst)
    .limit(clampLimit(opts.limit, 20, 500))
    .offset(Math.max(0, Math.floor(opts.offset ?? 0)));
  return rows.map(toNews);
}

/** One page of /news. */
export async function getPublicNewsPage(opts: { page?: number; now?: Date } = {}): Promise<{ items: PublicNewsItem[]; total: number; page: number; totalPages: number }> {
  const now = opts.now ?? new Date();
  const [row] = await db.select({ n: count() }).from(posts).where(visibleTo(null, now));
  const total = row?.n ?? 0;
  const totalPages = pageCount(total, NEWS_PAGE_SIZE);
  const page = clampPage(opts.page ?? 1, totalPages);
  const items = total > 0 ? await listPublicNews({ limit: NEWS_PAGE_SIZE, offset: (page - 1) * NEWS_PAGE_SIZE, now }) : [];
  return { items, total, page, totalPages };
}

/** One public announcement by slug, or null when it isn't public and live right now. Deduplicated per request. */
export const getPublicNews = cache(async (slug: string, now: Date = new Date()): Promise<PublicNews | null> => {
  if (!isValidSlug(slug)) return null;
  const [row] = await db
    .select({ ...newsColumns, body: posts.body, linkUrl: posts.linkUrl, linkLabel: posts.linkLabel })
    .from(posts)
    .where(and(visibleTo(null, now), eq(posts.slug, slug)))
    .limit(1);
  return row ? { ...toNews(row), body: row.body, ownSummary: row.summary, linkUrl: row.linkUrl, linkLabel: row.linkLabel } : null;
});

/** Other public news to read next, newest first. */
export async function listMoreNews(excludeSlug: string, limit = 3, now: Date = new Date()): Promise<PublicNewsItem[]> {
  const rows = await db
    .select(newsColumns)
    .from(posts)
    .where(and(visibleTo(null, now), ne(posts.slug, excludeSlug)))
    .orderBy(...newestFirst)
    .limit(clampLimit(limit, 3, 12));
  return rows.map(toNews);
}

/** Every public announcement for sitemap.xml: `/news/<slug>` with its last visible change. */
export async function listPublicNewsEntries(now: Date = new Date()): Promise<{ slug: string; updatedAt: Date }[]> {
  return (await listPublicNews({ limit: 500, order: "newest", now })).map(({ slug, updatedAt }) => ({ slug, updatedAt }));
}

// =============================================================================================
// Staff console (`announcements.publish`): every post in every phase, with totals.
// =============================================================================================

const editor = alias(user, "announcement_editor");

export type PostStats = {
  /** Active accounts in the audience, without the writer. The other two count since `confirmSince`. */
  audience: number;
  read: number;
  acknowledged: number;
};

export type StaffPost = {
  id: string;
  slug: string;
  title: string;
  /** The summary, or the opening lines. */
  summary: string;
  category: AnnouncementCategory;
  audience: AnnouncementAudience;
  phase: AnnouncementPhase;
  publishAt: Date | null;
  expiresAt: Date | null;
  pinned: boolean;
  needsAck: boolean;
  confirmSince: Date | null;
  notifiedAt: Date | null;
  notifiedCount: number | null;
  editedAt: Date | null;
  updatedAt: Date;
  version: number;
  author: { id: string; username: string; displayName: string; avatar: AvatarConfig; role: Role } | null;
  /** Who last changed it: on a scheduled post, the person who scheduled it. */
  editorId: string | null;
  editorName: string | null;
  /** The viewer may change it (public posts need the advisor). */
  canManage: boolean;
  canDelete: boolean;
  /** Null until it has been out. */
  stats: PostStats | null;
};

const staffColumns = {
  id: posts.id,
  slug: posts.slug,
  title: posts.title,
  summary: posts.summary,
  body: lead,
  category: posts.category,
  audience: posts.audience,
  status: posts.status,
  publishAt: posts.publishAt,
  expiresAt: posts.expiresAt,
  pinned: posts.pinned,
  needsAck: posts.needsAck,
  confirmSince: posts.confirmSince,
  notifiedAt: posts.notifiedAt,
  notifiedCount: posts.notifiedCount,
  editedAt: posts.editedAt,
  updatedAt: posts.updatedAt,
  version: posts.version,
  authorId: posts.authorId,
  authorUsername: user.username,
  authorName: user.name,
  authorAvatar: user.avatar,
  authorRole: user.role,
  editorId: posts.editedBy,
  editorName: editor.name,
};

const staffRows = () =>
  db.select(staffColumns).from(posts).leftJoin(user, eq(user.id, posts.authorId)).leftJoin(editor, eq(editor.id, posts.editedBy)).$dynamic();

type StaffRow = Awaited<ReturnType<typeof staffRows>>[number];

function toStaffPost(row: StaffRow, viewer: SessionUser, stats: PostStats | null, now: Date): StaffPost {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: summaryOf(row),
    category: row.category,
    audience: row.audience,
    phase: phaseOf(row, now),
    publishAt: row.publishAt,
    expiresAt: row.expiresAt,
    pinned: row.pinned,
    needsAck: row.needsAck,
    confirmSince: row.confirmSince,
    notifiedAt: row.notifiedAt,
    notifiedCount: row.notifiedCount,
    editedAt: row.editedAt,
    updatedAt: row.updatedAt,
    version: row.version,
    author:
      row.authorId && row.authorUsername && row.authorRole
        ? {
            id: row.authorId,
            username: row.authorUsername,
            displayName: row.authorName ?? "",
            avatar: toAvatar(row.authorAvatar),
            role: row.authorRole,
          }
        : null,
    editorId: row.editorId,
    editorName: row.editorName,
    canManage: canManageAudience(viewer, row.audience),
    canDelete: canDelete(viewer, row, hasBeenLive(row, now)),
    stats,
  };
}

/** Active accounts by role, optionally without one person (the writer). */
async function activeByRole(now: Date, exceptUserId?: string | null): Promise<Map<Role, number>> {
  const rows = await db
    .select({ role: user.role, n: count() })
    .from(user)
    .where(and(activeAccount(now), exceptUserId ? ne(user.id, exceptUserId) : undefined))
    .groupBy(user.role);
  return new Map(rows.map((row) => [row.role, row.n]));
}

/** Audience size, readers and confirmations for posts that have been out. */
async function statsFor(rows: readonly StaffRow[], now: Date): Promise<Map<string, PostStats>> {
  const out = rows.filter((row) => hasBeenLive(row, now));
  if (out.length === 0) return new Map();
  const leaderRoles = [...audienceRoles("leaders")];
  const [byRole, tallies, writers] = await Promise.all([
    activeByRole(now),
    db
      .select({ postId: reads.postId, read: count(), acknowledged: count(reads.acknowledgedAt) })
      .from(reads)
      .innerJoin(posts, countedRead())
      .innerJoin(user, eq(user.id, reads.userId))
      .where(
        and(
          inArray(reads.postId, out.map((row) => row.id)),
          activeAccount(now),
          or(isNull(posts.authorId), ne(posts.authorId, reads.userId)),
          or(ne(posts.audience, "leaders"), inArray(user.role, leaderRoles)),
        ),
      )
      .groupBy(reads.postId),
    // Writers who are still active leave the audience of their own posts.
    db
      .select({ postId: posts.id })
      .from(posts)
      .innerJoin(user, eq(user.id, posts.authorId))
      .where(and(inArray(posts.id, out.map((row) => row.id)), activeAccount(now), or(ne(posts.audience, "leaders"), inArray(user.role, leaderRoles)))),
  ]);
  const tally = new Map(tallies.map((row) => [row.postId, row]));
  const wroteIt = new Set(writers.map((row) => row.postId));
  return new Map(
    out.map((row) => {
      const size = audienceRoles(row.audience).reduce((sum, role) => sum + (byRole.get(role) ?? 0), 0);
      const found = tally.get(row.id);
      return [row.id, { audience: size - (wroteIt.has(row.id) ? 1 : 0), read: found?.read ?? 0, acknowledged: found?.acknowledged ?? 0 }];
    }),
  );
}

function viewWhere(view: StaffView, now: Date): SQL {
  switch (view) {
    case "published":
      return liveWhere(now);
    case "scheduled":
      return and(eq(posts.status, "published"), gt(posts.publishAt, now))!;
    case "drafts":
      return eq(posts.status, "draft");
    case "archived":
      return or(eq(posts.status, "archived"), and(eq(posts.status, "published"), isNotNull(posts.expiresAt), lte(posts.expiresAt, now)))!;
  }
}

const VIEW_ORDER: Record<StaffView, SQL[]> = {
  published: [desc(posts.pinned), ...newestFirst],
  scheduled: [asc(posts.publishAt), asc(posts.id)],
  drafts: [desc(posts.updatedAt), desc(posts.id)],
  archived: [desc(posts.updatedAt), desc(posts.id)],
};

export type StaffCounts = Record<StaffView, number>;

export type StaffList = { items: StaffPost[]; counts: StaffCounts; page: number; totalPages: number };

/** One tab of /admin/announcements with the counts of all four. */
export async function listStaffAnnouncements(viewer: SessionUser, opts: { view: StaffView; page?: number; now?: Date }): Promise<StaffList> {
  assertPublisher(viewer);
  const now = opts.now ?? new Date();
  const tally = (view: StaffView) => sql<number>`count(*) filter (where ${viewWhere(view, now)})`.mapWith(Number);
  const [counts] = await db
    .select({ published: tally("published"), scheduled: tally("scheduled"), drafts: tally("drafts"), archived: tally("archived") })
    .from(posts);
  const totalPages = pageCount(counts[opts.view], STAFF_PAGE_SIZE);
  const page = clampPage(opts.page ?? 1, totalPages);
  const rows = await staffRows()
    .where(viewWhere(opts.view, now))
    .orderBy(...VIEW_ORDER[opts.view])
    .limit(STAFF_PAGE_SIZE)
    .offset((page - 1) * STAFF_PAGE_SIZE);
  const stats = await statsFor(rows, now);
  return { items: rows.map((row) => toStaffPost(row, viewer, stats.get(row.id) ?? null, now)), counts, page, totalPages };
}

export type MissingReader = { username: string; displayName: string; avatar: AvatarConfig; role: Role };

export type StaffPostDetail = StaffPost & {
  body: string;
  ownSummary: string;
  linkUrl: string | null;
  linkLabel: string | null;
  createdAt: Date;
  /**
   * Who hasn't confirmed a post that asks for it, by name (staff only). Null when it doesn't ask or hasn't been
   * out. Who merely opened a post is never listed, only counted.
   */
  notConfirmed: MissingReader[] | null;
};

/** One post in any phase for the staff pages. Null when there is no such post. */
export async function getStaffAnnouncement(viewer: SessionUser, id: string, now: Date = new Date()): Promise<StaffPostDetail | null> {
  assertPublisher(viewer);
  if (!isUuid(id)) return null;
  const [row] = await staffRows().where(eq(posts.id, id)).limit(1);
  if (!row) return null;
  const [[text], stats] = await Promise.all([
    db
      .select({ body: posts.body, linkUrl: posts.linkUrl, linkLabel: posts.linkLabel, createdAt: posts.createdAt })
      .from(posts)
      .where(eq(posts.id, id))
      .limit(1),
    statsFor([row], now),
  ]);
  if (!text) return null;
  const post = toStaffPost(row, viewer, stats.get(id) ?? null, now);

  let notConfirmed: MissingReader[] | null = null;
  if (post.needsAck && (post.phase === "live" || post.phase === "expired")) {
    const missing = await db
      .select({ username: user.username, displayName: user.name, avatar: user.avatar, role: user.role })
      .from(user)
      .leftJoin(reads, and(eq(reads.userId, user.id), eq(reads.postId, id), row.confirmSince ? gte(reads.readAt, row.confirmSince) : undefined))
      .where(and(audienceWhere(row.audience, now, row.authorId), isNull(reads.acknowledgedAt)))
      .orderBy(asc(sql`lower(${user.name})`), asc(user.id));
    notConfirmed = missing.map((person) => ({ ...person, avatar: toAvatar(person.avatar) }));
  }
  return { ...post, ...text, ownSummary: row.summary, notConfirmed };
}

/** Who a new notification would reach, per audience, without the person who publishes or schedules the post. */
export async function getAudienceReach(viewer: SessionUser, publisherId: string | null, now: Date = new Date()): Promise<Record<AnnouncementAudience, Reach>> {
  assertPublisher(viewer);
  const byRole = await activeByRole(now, publisherId);
  const reach = (audience: AnnouncementAudience): Reach => {
    const roles = audienceRoles(audience).filter((role) => byRole.get(role));
    return {
      total: roles.reduce((sum, role) => sum + (byRole.get(role) ?? 0), 0),
      byRole: Object.fromEntries(roles.map((role) => [role, byRole.get(role)])),
    };
  };
  return Object.fromEntries(ANNOUNCEMENT_AUDIENCES.map((audience) => [audience, reach(audience)])) as Record<AnnouncementAudience, Reach>;
}

/** True when the viewer may put a post up as the site banner or take it down. */
export function canManageBanner(viewer: SessionUser): boolean {
  return can(viewer, "settings.manage") && can(viewer, "announcements.publish");
}
