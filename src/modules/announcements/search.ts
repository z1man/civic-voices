import "server-only";
import { and, desc } from "drizzle-orm";
import { db } from "@/db";
import { matchesAll, matchExcerpt, titleRank } from "@/lib/search/match";
import type { SearchSource } from "@/lib/search/types";
import { formatClub } from "@/lib/time";
import { CATEGORY_META } from "./constants";
import { announcementsPosts as posts } from "./schema";
import { announcementPath } from "./service";
import { visibleTo } from "./visibility";

/** Announcements the viewer can open right now (the notice board's own rule), by title, summary or text. */
const announcements: SearchSource = {
  type: "announcement",
  label: "Announcements",
  tone: "coral",
  async search(viewer, query, limit) {
    const rows = await db
      .select({
        id: posts.id,
        slug: posts.slug,
        title: posts.title,
        summary: posts.summary,
        body: posts.body,
        category: posts.category,
        publishAt: posts.publishAt,
      })
      .from(posts)
      .where(and(visibleTo(viewer, new Date()), matchesAll(query, [posts.title, posts.summary, posts.body])))
      .orderBy(titleRank(posts.title, query), desc(posts.publishAt))
      .limit(limit);
    return rows.map((post) => ({
      id: post.id,
      title: post.title,
      excerpt: matchExcerpt(`${post.summary}\n\n${post.body}`, query),
      href: announcementPath(post.slug),
      meta: `${CATEGORY_META[post.category].label}${post.publishAt ? ` · ${formatClub(post.publishAt, "MMM d, yyyy")}` : ""}`,
      emoji: CATEGORY_META[post.category].emoji,
    }));
  },
};

/** Site-search sources for the "announcements" module (see src/modules/search/sources.ts). */
export const searchSources: SearchSource[] = [announcements];
