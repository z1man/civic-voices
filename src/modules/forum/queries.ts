import "server-only";
import { and, asc, count, desc, eq, exists, ilike, inArray, isNull, ne, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";
import { can } from "@/lib/auth/permissions";
import { toAvatar } from "@/lib/auth/session-user";
import { ROLES, type AvatarConfig, type Role, type SessionUser } from "@/lib/auth/types";
import { canView, visibilityWhere } from "@/lib/moderation";
import type { ContentStatus } from "@/lib/moderation/types";
import { getSetting } from "@/lib/settings";
import type { Tone } from "@/lib/tones";
import {
  REACTION_KEYS,
  REPLIES_PER_PAGE,
  SEARCH_PER_PAGE,
  THREADS_PER_PAGE,
  type ReactionKey,
  type ReactionTarget,
} from "./constants";
import { RETIRED_CATEGORIES } from "./content";
import { forumCategories, forumPosts, forumReactions, forumThreads } from "./schema";
import { canStartThreadIn, clampPage, escapeLike, excerpt, excerptAround, pageCount, plainText } from "./service";
import { categorySlugSchema, forumIdSchema } from "./validation";

/**
 * Forum Data Access Layer. Every list filters with `visibilityWhere` (published for everyone, own
 * items for their author, everything for moderators); single items use `canView`. Search and the hub
 * widget are stricter: published content only.
 */

export type ForumViewer = Pick<SessionUser, "id" | "role" | "banned" | "consentStatus">;
export type ForumCategory = typeof forumCategories.$inferSelect;

export type ForumAuthor = { id: string; username: string; displayName: string; avatar: AvatarConfig; role: Role };

export type CategorySummary = ForumCategory & {
  /** Threads the viewer can see in this category. */
  threadCount: number;
  latest: { id: string; title: string; lastActivityAt: Date } | null;
};

export type ReactionState = { counts: Record<ReactionKey, number>; mine: ReactionKey[] };

export type ThreadSummary = {
  id: string;
  /** Empty when the author removed the thread (render `REMOVED_LABEL`). */
  title: string;
  excerpt: string;
  status: ContentStatus;
  pinned: boolean;
  locked: boolean;
  replyCount: number;
  lastActivityAt: Date;
  createdAt: Date;
  deleted: boolean;
  /** Null for removed threads (the placeholder never names the author). */
  author: ForumAuthor | null;
  category: { slug: string; name: string; emoji: string; tone: Tone };
};

export type ThreadDetail = {
  id: string;
  title: string;
  body: string;
  status: ContentStatus;
  flags: string[];
  pinned: boolean;
  locked: boolean;
  replyCount: number;
  lastActivityAt: Date;
  createdAt: Date;
  editedAt: Date | null;
  deletedAt: Date | null;
  authorId: string;
  author: ForumAuthor | null;
  category: ForumCategory;
  reactions: ReactionState;
};

export type ReplyView = {
  id: string;
  threadId: string;
  body: string;
  status: ContentStatus;
  /** Safety-filter flags (shown only to the author and moderators while the reply isn't published). */
  flags: string[];
  createdAt: Date;
  editedAt: Date | null;
  deleted: boolean;
  authorId: string;
  author: ForumAuthor | null;
  reactions: ReactionState;
};

export type SearchResult = ThreadSummary & {
  /** Plain-text window around the match. */
  snippet: string;
  snippetSource: "discussion" | "reply";
};

export type ThreadListView = "all" | "unanswered" | "mine";

// ---------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------

const authorColumns = { username: user.username, name: user.name, avatar: user.avatar, role: user.role };

function toAuthor(id: string, row: { username: string; name: string; avatar: unknown; role: string }): ForumAuthor {
  return {
    id,
    username: row.username,
    displayName: row.name,
    avatar: toAvatar(row.avatar),
    role: (ROLES as readonly string[]).includes(row.role) ? (row.role as Role) : "guest",
  };
}

const threadVisibility = (viewer: ForumViewer | null) =>
  visibilityWhere(viewer, { status: forumThreads.status, authorId: forumThreads.authorId });
const postVisibility = (viewer: ForumViewer | null) =>
  visibilityWhere(viewer, { status: forumPosts.status, authorId: forumPosts.authorId });

function emptyReactions(): ReactionState {
  return { counts: Object.fromEntries(REACTION_KEYS.map((key) => [key, 0])) as Record<ReactionKey, number>, mine: [] };
}

function isReactionKey(value: string): value is ReactionKey {
  return (REACTION_KEYS as readonly string[]).includes(value);
}

const reactionKey = (type: ReactionTarget, id: string) => `${type}:${id}`;

/** Reaction counts + the viewer's own reactions for many targets in one query. */
async function reactionStates(viewer: ForumViewer, targets: { type: ReactionTarget; id: string }[]): Promise<Map<string, ReactionState>> {
  const states = new Map(targets.map((target) => [reactionKey(target.type, target.id), emptyReactions()]));
  if (targets.length === 0) return states;
  const ids = (type: ReactionTarget) => targets.filter((target) => target.type === type).map((target) => target.id);
  const threadIds = ids("thread");
  const postIds = ids("post");
  const rows = await db
    .select({
      targetType: forumReactions.targetType,
      targetId: forumReactions.targetId,
      emoji: forumReactions.emoji,
      total: count(),
      mine: sql<boolean>`bool_or(${forumReactions.userId} = ${viewer.id})`,
    })
    .from(forumReactions)
    .where(
      or(
        threadIds.length ? and(eq(forumReactions.targetType, "thread"), inArray(forumReactions.targetId, threadIds)) : undefined,
        postIds.length ? and(eq(forumReactions.targetType, "post"), inArray(forumReactions.targetId, postIds)) : undefined,
      ),
    )
    .groupBy(forumReactions.targetType, forumReactions.targetId, forumReactions.emoji);
  for (const row of rows) {
    const state = states.get(reactionKey(row.targetType, row.targetId));
    if (!state || !isReactionKey(row.emoji)) continue;
    state.counts[row.emoji] = Number(row.total);
    if (row.mine) state.mine.push(row.emoji);
  }
  for (const state of states.values()) state.mine.sort((a, b) => REACTION_KEYS.indexOf(a) - REACTION_KEYS.indexOf(b));
  return states;
}

function summarySelect() {
  return db
    .select({
      id: forumThreads.id,
      title: forumThreads.title,
      body: sql<string>`left(${forumThreads.body}, 600)`,
      status: forumThreads.status,
      pinned: forumThreads.pinned,
      locked: forumThreads.locked,
      replyCount: forumThreads.replyCount,
      lastActivityAt: forumThreads.lastActivityAt,
      createdAt: forumThreads.createdAt,
      deletedAt: forumThreads.deletedAt,
      authorId: forumThreads.authorId,
      author: authorColumns,
      category: {
        slug: forumCategories.slug,
        name: forumCategories.name,
        emoji: forumCategories.emoji,
        tone: forumCategories.tone,
      },
    })
    .from(forumThreads)
    .innerJoin(user, eq(user.id, forumThreads.authorId))
    .innerJoin(forumCategories, eq(forumCategories.id, forumThreads.categoryId))
    .$dynamic();
}

type SummaryRow = Awaited<ReturnType<typeof summarySelect>>[number];

function toSummary(row: SummaryRow): ThreadSummary {
  const deleted = row.deletedAt !== null;
  return {
    id: row.id,
    title: deleted ? "" : row.title,
    excerpt: deleted ? "" : excerpt(row.body, 180),
    status: row.status,
    pinned: row.pinned,
    locked: row.locked,
    replyCount: row.replyCount,
    lastActivityAt: row.lastActivityAt,
    createdAt: row.createdAt,
    deleted,
    author: deleted ? null : toAuthor(row.authorId, row.author),
    category: row.category,
  };
}

const newestActivity = [desc(forumThreads.lastActivityAt), desc(forumThreads.createdAt), desc(forumThreads.id)];

// ---------------------------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------------------------

/** Every category with the viewer's visible thread count and latest visible discussion. */
export async function listCategories(viewer: ForumViewer): Promise<CategorySummary[]> {
  const visible = threadVisibility(viewer);
  const [categories, counts, latest] = await Promise.all([
    db.select().from(forumCategories).orderBy(asc(forumCategories.sort), asc(forumCategories.name)),
    db
      .select({ categoryId: forumThreads.categoryId, value: count() })
      .from(forumThreads)
      .where(and(visible, isNull(forumThreads.deletedAt)))
      .groupBy(forumThreads.categoryId),
    db
      .selectDistinctOn([forumThreads.categoryId], {
        categoryId: forumThreads.categoryId,
        id: forumThreads.id,
        title: forumThreads.title,
        lastActivityAt: forumThreads.lastActivityAt,
      })
      .from(forumThreads)
      .where(and(visible, isNull(forumThreads.deletedAt)))
      .orderBy(forumThreads.categoryId, ...newestActivity),
  ]);
  return categories
    .map((category) => {
      const newest = latest.find((row) => row.categoryId === category.id);
      return {
        ...category,
        threadCount: Number(counts.find((row) => row.categoryId === category.id)?.value ?? 0),
        latest: newest ? { id: newest.id, title: newest.title, lastActivityAt: newest.lastActivityAt } : null,
      };
    })
    .filter((category) => category.threadCount > 0 || !RETIRED_CATEGORIES.includes(category.slug));
}

export async function getCategory(slug: string): Promise<ForumCategory | null> {
  if (!categorySlugSchema.safeParse(slug).success) return null;
  const [category] = await db.select().from(forumCategories).where(eq(forumCategories.slug, slug)).limit(1);
  return category ?? null;
}

/** Every open category in display order (filters and pickers). */
export async function listAllCategories(): Promise<ForumCategory[]> {
  const categories = await db.select().from(forumCategories).orderBy(asc(forumCategories.sort), asc(forumCategories.name));
  return categories.filter((category) => !RETIRED_CATEGORIES.includes(category.slug));
}

/** Categories the viewer may start a discussion in (staff-only categories need `content.moderate`). */
export async function listPostableCategories(viewer: ForumViewer): Promise<ForumCategory[]> {
  return (await listAllCategories()).filter((category) => canStartThreadIn(viewer, category));
}

/** True when this viewer's new posts wait for a moderator (pre-moderation applies to members and alumni). */
export async function postsNeedReview(viewer: ForumViewer): Promise<boolean> {
  if (viewer.role !== "member" && viewer.role !== "alumni") return false;
  return getSetting("premoderation");
}

/**
 * Forum posts waiting for this moderator — the same rule as the shared queue: student leaders don't
 * count their own posts (the advisor reviews those). 0 for everyone else.
 */
export async function countPendingForReview(viewer: ForumViewer): Promise<number> {
  if (!can(viewer, "content.moderate")) return 0;
  const notOwn = (column: typeof forumThreads.authorId | typeof forumPosts.authorId) =>
    viewer.role === "admin" ? undefined : ne(column, viewer.id);
  const [[threads], [posts]] = await Promise.all([
    db
      .select({ value: count() })
      .from(forumThreads)
      .where(and(eq(forumThreads.status, "pending"), isNull(forumThreads.deletedAt), notOwn(forumThreads.authorId))),
    db
      .select({ value: count() })
      .from(forumPosts)
      .where(and(eq(forumPosts.status, "pending"), isNull(forumPosts.deletedAt), notOwn(forumPosts.authorId))),
  ]);
  return Number(threads.value) + Number(posts.value);
}

// ---------------------------------------------------------------------------------------------
// Thread lists
// ---------------------------------------------------------------------------------------------

/** One page of a category: pinned threads first, then the newest activity. */
export async function listCategoryThreads(
  viewer: ForumViewer,
  categoryId: string,
  opts: { page?: number; view?: ThreadListView } = {},
): Promise<{ threads: ThreadSummary[]; total: number; page: number; totalPages: number }> {
  const view = opts.view ?? "all";
  const filters: (SQL | undefined)[] = [eq(forumThreads.categoryId, categoryId), threadVisibility(viewer)];
  if (view === "unanswered") {
    filters.push(
      eq(forumThreads.status, "published"),
      eq(forumThreads.replyCount, 0),
      eq(forumThreads.locked, false),
      isNull(forumThreads.deletedAt),
    );
  }
  if (view === "mine") filters.push(eq(forumThreads.authorId, viewer.id), isNull(forumThreads.deletedAt));
  const where = and(...filters);
  const [{ total }] = await db.select({ total: count() }).from(forumThreads).where(where);
  const totalPages = pageCount(Number(total), THREADS_PER_PAGE);
  const page = clampPage(opts.page ?? 1, totalPages);
  const rows = await summarySelect()
    .where(where)
    .orderBy(desc(forumThreads.pinned), ...newestActivity)
    .limit(THREADS_PER_PAGE)
    .offset((page - 1) * THREADS_PER_PAGE);
  return { threads: rows.map(toSummary), total: Number(total), page, totalPages };
}

/**
 * The newest discussions across categories. `publishedOnly` (hub widget) shows only approved,
 * published threads — never the viewer's own pending ones.
 */
export async function listRecentThreads(
  viewer: ForumViewer,
  opts: { limit?: number; publishedOnly?: boolean } = {},
): Promise<ThreadSummary[]> {
  const rows = await summarySelect()
    .where(
      and(
        threadVisibility(viewer),
        isNull(forumThreads.deletedAt),
        opts.publishedOnly ? eq(forumThreads.status, "published") : undefined,
      ),
    )
    .orderBy(...newestActivity)
    .limit(Math.min(Math.max(opts.limit ?? 6, 1), 20));
  return rows.map(toSummary);
}

/** "Recent discussions" for the member hub: 3–5 latest published threads the member can see. */
export async function getRecentDiscussions(viewer: ForumViewer, limit = 4): Promise<ThreadSummary[]> {
  return listRecentThreads(viewer, { limit: Math.min(Math.max(limit, 3), 5), publishedOnly: true });
}

// ---------------------------------------------------------------------------------------------
// One thread
// ---------------------------------------------------------------------------------------------

/** A thread the viewer may see (authors see their own pending/hidden threads), or null. */
export async function getThread(viewer: ForumViewer, id: string): Promise<ThreadDetail | null> {
  if (!forumIdSchema.safeParse(id).success) return null;
  const [row] = await db
    .select({ thread: forumThreads, category: forumCategories, author: authorColumns })
    .from(forumThreads)
    .innerJoin(forumCategories, eq(forumCategories.id, forumThreads.categoryId))
    .innerJoin(user, eq(user.id, forumThreads.authorId))
    .where(eq(forumThreads.id, id))
    .limit(1);
  if (!row || !canView(viewer, row.thread)) return null;
  const { thread } = row;
  const reactions = await reactionStates(viewer, [{ type: "thread", id: thread.id }]);
  const deleted = thread.deletedAt !== null;
  return {
    id: thread.id,
    title: deleted ? "" : thread.title,
    body: deleted ? "" : thread.body,
    status: thread.status,
    flags: thread.flags,
    pinned: thread.pinned,
    locked: thread.locked,
    replyCount: thread.replyCount,
    lastActivityAt: thread.lastActivityAt,
    createdAt: thread.createdAt,
    editedAt: thread.editedAt,
    deletedAt: thread.deletedAt,
    authorId: thread.authorId,
    author: deleted ? null : toAuthor(thread.authorId, row.author),
    category: row.category,
    reactions: reactions.get(reactionKey("thread", thread.id)) ?? emptyReactions(),
  };
}

/**
 * One page of replies (oldest first) the viewer may see. `postId` opens the page that contains that
 * reply (notification links); `last` opens the final page.
 */
export async function listReplies(
  viewer: ForumViewer,
  threadId: string,
  opts: { page?: number; postId?: string; last?: boolean } = {},
): Promise<{ replies: ReplyView[]; total: number; page: number; totalPages: number }> {
  const where = and(eq(forumPosts.threadId, threadId), postVisibility(viewer));
  const [{ total }] = await db.select({ total: count() }).from(forumPosts).where(where);
  const totalPages = pageCount(Number(total), REPLIES_PER_PAGE);
  let requested = opts.last ? totalPages : (opts.page ?? 1);
  if (opts.postId && forumIdSchema.safeParse(opts.postId).success) {
    const [position] = await db
      .select({ value: count() })
      .from(forumPosts)
      .where(
        and(
          where,
          sql`(${forumPosts.createdAt}, ${forumPosts.id}) <= (select p.created_at, p.id from forum_posts p where p.id = ${opts.postId} and p.thread_id = ${threadId})`,
        ),
      );
    if (Number(position.value) > 0) requested = Math.ceil(Number(position.value) / REPLIES_PER_PAGE);
  }
  const page = clampPage(requested, totalPages);
  const rows = await db
    .select({ post: forumPosts, author: authorColumns })
    .from(forumPosts)
    .innerJoin(user, eq(user.id, forumPosts.authorId))
    .where(where)
    .orderBy(asc(forumPosts.createdAt), asc(forumPosts.id))
    .limit(REPLIES_PER_PAGE)
    .offset((page - 1) * REPLIES_PER_PAGE);
  const reactions = await reactionStates(
    viewer,
    rows.filter((row) => row.post.deletedAt === null).map((row) => ({ type: "post" as const, id: row.post.id })),
  );
  const replies = rows.map(({ post, author }): ReplyView => {
    const deleted = post.deletedAt !== null;
    return {
      id: post.id,
      threadId: post.threadId,
      body: deleted ? "" : post.body,
      status: post.status,
      flags: deleted ? [] : post.flags,
      createdAt: post.createdAt,
      editedAt: post.editedAt,
      deleted,
      authorId: post.authorId,
      author: deleted ? null : toAuthor(post.authorId, author),
      reactions: reactions.get(reactionKey("post", post.id)) ?? emptyReactions(),
    };
  });
  return { replies, total: Number(total), page, totalPages };
}

/** The author's own thread for the edit form (never someone else's, never a removed one). */
export async function getThreadForEdit(viewer: ForumViewer, id: string) {
  if (!forumIdSchema.safeParse(id).success) return null;
  const [row] = await db
    .select({
      id: forumThreads.id,
      title: forumThreads.title,
      body: forumThreads.body,
      status: forumThreads.status,
      category: { slug: forumCategories.slug, name: forumCategories.name, emoji: forumCategories.emoji, tone: forumCategories.tone },
    })
    .from(forumThreads)
    .innerJoin(forumCategories, eq(forumCategories.id, forumThreads.categoryId))
    .where(and(eq(forumThreads.id, id), eq(forumThreads.authorId, viewer.id), isNull(forumThreads.deletedAt)))
    .limit(1);
  return row ?? null;
}

// ---------------------------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------------------------

/**
 * Published discussions whose title, body or a published reply contains `query` (case-insensitive,
 * literal — `%` and `_` are escaped). Title matches first, then the newest activity.
 */
export async function searchThreads(
  viewer: ForumViewer,
  query: string,
  opts: { page?: number; categoryId?: string } = {},
): Promise<{ results: SearchResult[]; total: number; page: number; totalPages: number }> {
  const needle = query.trim();
  if (!needle) return { results: [], total: 0, page: 1, totalPages: 1 };
  const pattern = `%${escapeLike(needle)}%`;
  const replyMatch = exists(
    db
      .select({ one: sql`1` })
      .from(forumPosts)
      .where(
        and(
          eq(forumPosts.threadId, forumThreads.id),
          eq(forumPosts.status, "published"),
          isNull(forumPosts.deletedAt),
          ilike(forumPosts.body, pattern),
        ),
      ),
  );
  const where = and(
    threadVisibility(viewer),
    eq(forumThreads.status, "published"),
    isNull(forumThreads.deletedAt),
    opts.categoryId ? eq(forumThreads.categoryId, opts.categoryId) : undefined,
    or(ilike(forumThreads.title, pattern), ilike(forumThreads.body, pattern), replyMatch),
  );
  const [{ total }] = await db.select({ total: count() }).from(forumThreads).where(where);
  const totalPages = pageCount(Number(total), SEARCH_PER_PAGE);
  const page = clampPage(opts.page ?? 1, totalPages);
  const rows = await summarySelect()
    .where(where)
    .orderBy(sql`case when ${forumThreads.title} ilike ${pattern} then 0 else 1 end`, ...newestActivity)
    .limit(SEARCH_PER_PAGE)
    .offset((page - 1) * SEARCH_PER_PAGE);

  const lowered = needle.toLowerCase();
  const bodies = new Map(
    rows.length
      ? (
          await db
            .select({ id: forumThreads.id, body: forumThreads.body })
            .from(forumThreads)
            .where(inArray(forumThreads.id, rows.map((row) => row.id)))
        ).map((row) => [row.id, plainText(row.body)])
      : [],
  );
  const needsReply = rows
    .filter((row) => !row.title.toLowerCase().includes(lowered) && !(bodies.get(row.id) ?? "").toLowerCase().includes(lowered))
    .map((row) => row.id);
  const replies = needsReply.length
    ? await db
        .selectDistinctOn([forumPosts.threadId], { threadId: forumPosts.threadId, body: forumPosts.body })
        .from(forumPosts)
        .where(
          and(
            inArray(forumPosts.threadId, needsReply),
            eq(forumPosts.status, "published"),
            isNull(forumPosts.deletedAt),
            ilike(forumPosts.body, pattern),
          ),
        )
        .orderBy(forumPosts.threadId, asc(forumPosts.createdAt), asc(forumPosts.id))
    : [];

  const results = rows.map((row): SearchResult => {
    const reply = replies.find((candidate) => candidate.threadId === row.id);
    const body = bodies.get(row.id) ?? "";
    return reply
      ? { ...toSummary(row), snippet: excerptAround(plainText(reply.body), needle, 90), snippetSource: "reply" }
      : { ...toSummary(row), snippet: excerptAround(body, needle, 90), snippetSource: "discussion" };
  });
  return { results, total: Number(total), page, totalPages };
}
