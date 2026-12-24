import "server-only";
import { and, asc, count, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";
import type { ModerationItem, ModerationSource } from "@/lib/moderation/types";
import { contentVersion } from "@/lib/moderation/version";
import { FORUM_POST_TYPE, FORUM_THREAD_TYPE, REMOVED_LABEL } from "./constants";
import { moderatePost, moderateThread } from "./mutations";
import { forumPosts, forumThreads } from "./schema";
import { replyHref, threadHref, truncate } from "./service";

function safeLimit(limit = 50): number {
  return Number.isFinite(limit) ? Math.min(Math.max(Math.floor(limit), 1), 500) : 50;
}

async function threadItems(id?: string, limit?: number): Promise<ModerationItem[]> {
  const rows = await db
    .select({
      id: forumThreads.id,
      title: forumThreads.title,
      body: forumThreads.body,
      authorId: forumThreads.authorId,
      authorName: user.name,
      createdAt: forumThreads.createdAt,
      status: forumThreads.status,
      flags: forumThreads.flags,
      deletedAt: forumThreads.deletedAt,
    })
    .from(forumThreads)
    .innerJoin(user, eq(user.id, forumThreads.authorId))
    .where(id ? eq(forumThreads.id, id) : and(eq(forumThreads.status, "pending"), isNull(forumThreads.deletedAt)))
    .orderBy(asc(forumThreads.createdAt))
    .limit(id ? 1 : safeLimit(limit));
  return rows.map(({ body, deletedAt, ...row }) => ({
    ...row,
    type: FORUM_THREAD_TYPE,
    title: deletedAt ? REMOVED_LABEL : row.title,
    excerpt: deletedAt ? "" : body.slice(0, 500),
    fullText: deletedAt ? undefined : body,
    version: contentVersion(row.title, body),
    href: threadHref(row.id),
  }));
}

async function postItems(id?: string, limit?: number): Promise<ModerationItem[]> {
  const rows = await db
    .select({
      id: forumPosts.id,
      threadId: forumPosts.threadId,
      body: forumPosts.body,
      authorId: forumPosts.authorId,
      authorName: user.name,
      createdAt: forumPosts.createdAt,
      status: forumPosts.status,
      flags: forumPosts.flags,
      deletedAt: forumPosts.deletedAt,
      threadTitle: forumThreads.title,
      threadDeletedAt: forumThreads.deletedAt,
    })
    .from(forumPosts)
    .innerJoin(forumThreads, eq(forumThreads.id, forumPosts.threadId))
    .innerJoin(user, eq(user.id, forumPosts.authorId))
    .where(id ? eq(forumPosts.id, id) : and(eq(forumPosts.status, "pending"), isNull(forumPosts.deletedAt)))
    .orderBy(asc(forumPosts.createdAt))
    .limit(id ? 1 : safeLimit(limit));
  return rows.map(({ body, deletedAt, threadId, threadTitle, threadDeletedAt, ...row }) => ({
    ...row,
    type: FORUM_POST_TYPE,
    title: threadDeletedAt ? "Reply in a removed discussion" : `Reply in “${truncate(threadTitle, 90)}”`,
    excerpt: deletedAt ? REMOVED_LABEL : body.slice(0, 500),
    fullText: deletedAt ? undefined : body,
    version: contentVersion(body),
    href: replyHref(threadId, row.id),
  }));
}

async function countPendingThreads(): Promise<number> {
  const [row] = await db
    .select({ value: count() })
    .from(forumThreads)
    .where(and(eq(forumThreads.status, "pending"), isNull(forumThreads.deletedAt)));
  return Number(row?.value ?? 0);
}

async function countPendingPosts(): Promise<number> {
  const [row] = await db
    .select({ value: count() })
    .from(forumPosts)
    .where(and(eq(forumPosts.status, "pending"), isNull(forumPosts.deletedAt)));
  return Number(row?.value ?? 0);
}

/**
 * Moderation sources for the admin queue and reports (types "forum_thread" and "forum_post"). Items
 * carry their real `authorId`, so the shared queue keeps student leaders away from their own posts;
 * `setStatus` re-checks it too.
 */
export const moderationSources: ModerationSource[] = [
  {
    type: FORUM_THREAD_TYPE,
    label: "Forum discussions",
    listPending: (limit) => threadItems(undefined, limit),
    countPending: countPendingThreads,
    getItem: async (id) => (await threadItems(id))[0] ?? null,
    setStatus: moderateThread,
  },
  {
    type: FORUM_POST_TYPE,
    label: "Forum replies",
    listPending: (limit) => postItems(undefined, limit),
    countPending: countPendingPosts,
    getItem: async (id) => (await postItems(id))[0] ?? null,
    setStatus: moderatePost,
  },
];
