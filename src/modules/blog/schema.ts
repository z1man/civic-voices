/**
 * Drizzle tables for the "blog" module. Relative imports only (drizzle-kit loads this file).
 * Re-exported from src/db/schema/index.ts. Table: `blog_posts`.
 */
import { sql } from "drizzle-orm";
import { check, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { user } from "../../db/schema/auth";
import type { ContentStatus } from "../../lib/moderation/types";
import type { Tone } from "../../lib/tones";
import type { BlogPostSource, BlogPostStatus, BlogTagId } from "./constants";

/**
 * Posts for the public club blog. Members write drafts; reviewers (`blog.publish`) publish them.
 *
 * - `status` is the editorial workflow: draft → in_review → published | changes_requested | declined.
 * - `moderationStatus` is the safety layer (reports, moderators): a post is public only when it is
 *   `published` AND `moderationStatus = 'published'`. Hiding a post never touches its editorial status.
 * - `slug` is assigned at the first publication and never changes afterwards (links stay stable).
 */
export const blogPosts = pgTable(
  "blog_posts",
  {
    id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
    slug: text("slug"),
    title: text("title").notNull(),
    /** The author's optional summary; empty → the first lines of the body are shown. */
    excerpt: text("excerpt").notNull().default(""),
    body: text("body").notNull().default(""),
    coverEmoji: text("cover_emoji").notNull().default("memo"),
    tone: text("tone").$type<Tone>().notNull().default("teal"),
    tags: text("tags").array().$type<BlogTagId[]>().notNull().default(sql`'{}'::text[]`),
    authorId: text("author_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    status: text("status").$type<BlogPostStatus>().notNull().default("draft"),
    moderationStatus: text("moderation_status").$type<ContentStatus>().notNull().default("published"),
    /** Word / personal-info filter hits from the latest save (shown to the author and reviewers). */
    flags: jsonb("flags").$type<string[]>().notNull().default([]),
    /** The latest reviewer note to the author (changes requested, declined, unpublished). */
    reviewNote: text("review_note"),
    reviewedBy: text("reviewed_by").references(() => user.id, { onDelete: "set null" }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    /** First publication (kept when a post is unpublished and published again). */
    publishedAt: timestamp("published_at", { withTimezone: true }),
    readingMinutes: integer("reading_minutes").notNull().default(1),
    source: text("source").$type<BlogPostSource>().notNull().default("studio"),
    /** Id of the originating item (e.g. a Writing Lab draft). */
    sourceRef: text("source_ref"),
    /** The author asked reviewers to take the published post down. */
    takedownRequestedAt: timestamp("takedown_requested_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("blog_posts_slug_unique").on(t.slug),
    index("blog_posts_public_idx").on(t.status, t.moderationStatus, t.publishedAt),
    index("blog_posts_author_updated_idx").on(t.authorId, t.updatedAt),
    index("blog_posts_review_idx").on(t.status, t.submittedAt),
    check("blog_posts_status_check", sql`${t.status} in ('draft', 'in_review', 'changes_requested', 'published', 'declined')`),
    check("blog_posts_moderation_status_check", sql`${t.moderationStatus} in ('pending', 'published', 'hidden', 'rejected')`),
    check("blog_posts_published_check", sql`${t.status} <> 'published' or (${t.slug} is not null and ${t.publishedAt} is not null)`),
    check("blog_posts_source_check", sql`${t.source} in ('studio', 'writing_lab')`),
    check("blog_posts_reading_minutes_check", sql`${t.readingMinutes} >= 1`),
  ],
);

export type BlogPostRow = typeof blogPosts.$inferSelect;
