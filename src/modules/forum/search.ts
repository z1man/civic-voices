import "server-only";
import { and, desc, eq, exists, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { matchesAll, matchExcerpt, titleRank } from "@/lib/search/match";
import type { SearchSource } from "@/lib/search/types";
import { formatClub } from "@/lib/time";
import { forumCategories, forumPosts, forumThreads } from "./schema";
import { plural, threadHref } from "./service";

/** Published discussions only (like the forum's own search), matched on the title, body or a reply. */
const threads: SearchSource = {
  type: "thread",
  label: "Forum discussions",
  tone: "teal",
  async search(_viewer, query, limit) {
    const replyMatch = exists(
      db
        .select({ one: sql`1` })
        .from(forumPosts)
        .where(
          and(
            eq(forumPosts.threadId, forumThreads.id),
            eq(forumPosts.status, "published"),
            isNull(forumPosts.deletedAt),
            matchesAll(query, [forumPosts.body]),
          ),
        ),
    );
    const rows = await db
      .select({
        id: forumThreads.id,
        title: forumThreads.title,
        body: forumThreads.body,
        replyCount: forumThreads.replyCount,
        lastActivityAt: forumThreads.lastActivityAt,
        category: forumCategories.name,
        emoji: forumCategories.emoji,
      })
      .from(forumThreads)
      .innerJoin(forumCategories, eq(forumCategories.id, forumThreads.categoryId))
      .where(
        and(
          eq(forumThreads.status, "published"),
          isNull(forumThreads.deletedAt),
          or(matchesAll(query, [forumThreads.title, forumThreads.body]), replyMatch),
        ),
      )
      .orderBy(titleRank(forumThreads.title, query), desc(forumThreads.lastActivityAt))
      .limit(limit);
    return rows.map((thread) => ({
      id: thread.id,
      title: thread.title,
      excerpt: matchExcerpt(thread.body, query),
      href: threadHref(thread.id),
      meta: `${thread.category} · ${plural(thread.replyCount, "reply", "replies")} · ${formatClub(thread.lastActivityAt, "MMM d")}`,
      emoji: thread.emoji,
    }));
  },
};

export const searchSources: SearchSource[] = [threads];
