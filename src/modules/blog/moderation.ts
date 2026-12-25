import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/schema";
import type { ModerationItem, ModerationSource } from "@/lib/moderation/types";
import { setPostModerationStatus } from "./mutations";
import { tryRevalidateBlog } from "./revalidate";
import { blogPosts } from "./schema";
import { effectiveExcerpt, isUuid, moderationItemStatus } from "./service";

/**
 * Null for a draft: what someone writes there is private, also when the post was reported or on the blog before. Reports keep
 * a copy of the words they are about.
 */
async function getItem(id: string): Promise<ModerationItem | null> {
  if (!isUuid(id)) return null;
  const [row] = await db
    .select({
      id: blogPosts.id,
      title: blogPosts.title,
      excerpt: blogPosts.excerpt,
      body: blogPosts.body,
      authorId: blogPosts.authorId,
      authorName: user.name,
      status: blogPosts.status,
      moderationStatus: blogPosts.moderationStatus,
      flags: blogPosts.flags,
      submittedAt: blogPosts.submittedAt,
      createdAt: blogPosts.createdAt,
      updatedAt: blogPosts.updatedAt,
    })
    .from(blogPosts)
    .innerJoin(user, eq(user.id, blogPosts.authorId))
    .where(eq(blogPosts.id, id))
    .limit(1);
  if (!row || row.status === "draft") return null;
  return {
    id: row.id,
    type: "blog_post",
    title: row.title,
    excerpt: effectiveExcerpt(row.excerpt, row.body).slice(0, 500),
    fullText: [row.excerpt?.trim(), row.body].filter(Boolean).join("\n\n"),
    version: row.updatedAt.toISOString(),
    authorId: row.authorId,
    authorName: row.authorName,
    createdAt: row.submittedAt ?? row.createdAt,
    status: moderationItemStatus(row),
    // The review page shows any status with full context (the public URL 404s once a post is hidden).
    href: `/admin/blog/${row.id}`,
    flags: row.flags,
  };
}

/**
 * Blog posts in the shared moderation tools (`type: "blog_post"`). Reports (`<ReportButton
 * targetType="blog_post">` on public posts) use `getItem` + `setStatus` to hide or restore a post. New
 * submissions are reviewed in /admin/blog — with the full rendered post and a note back to the writer —
 * so they are not listed in the generic approve/hide queue (`listPending` stays empty).
 */
export const moderationSources: ModerationSource[] = [
  {
    type: "blog_post",
    label: "Blog posts",
    listPending: async () => [],
    countPending: async () => 0,
    getItem,
    setStatus: async (id, status, actorId, _note, expectedVersion) => {
      const { slug } = await setPostModerationStatus(id, status, actorId, expectedVersion);
      tryRevalidateBlog({ id, slug });
    },
  },
];
