import "server-only";
import { and, desc, eq, isNotNull } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";
import { matchesAll, matchExcerpt, titleRank } from "@/lib/search/match";
import type { SearchSource } from "@/lib/search/types";
import { formatClub } from "@/lib/time";
import { blogPosts } from "./schema";

/** Posts that are public right now: published by a reviewer and not hidden. */
const posts: SearchSource = {
  type: "post",
  label: "Blog posts",
  tone: "berry",
  async search(_viewer, query, limit) {
    const rows = await db
      .select({
        id: blogPosts.id,
        slug: blogPosts.slug,
        title: blogPosts.title,
        excerpt: blogPosts.excerpt,
        body: blogPosts.body,
        emoji: blogPosts.coverEmoji,
        publishedAt: blogPosts.publishedAt,
        authorName: user.name,
      })
      .from(blogPosts)
      .innerJoin(user, eq(user.id, blogPosts.authorId))
      .where(
        and(
          eq(blogPosts.status, "published"),
          eq(blogPosts.moderationStatus, "published"),
          isNotNull(blogPosts.slug),
          isNotNull(blogPosts.publishedAt),
          matchesAll(query, [blogPosts.title, blogPosts.excerpt, blogPosts.body]),
        ),
      )
      .orderBy(titleRank(blogPosts.title, query), desc(blogPosts.publishedAt))
      .limit(limit);
    return rows.map((post) => ({
      id: post.id,
      title: post.title,
      excerpt: matchExcerpt(`${post.excerpt}\n\n${post.body}`, query),
      href: `/blog/${encodeURIComponent(post.slug ?? "")}`,
      meta: `${post.authorName}${post.publishedAt ? ` · ${formatClub(post.publishedAt, "MMM d, yyyy")}` : ""}`,
      emoji: post.emoji,
    }));
  },
};

export const searchSources: SearchSource[] = [posts];
