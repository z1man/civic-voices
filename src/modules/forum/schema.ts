/**
 * Drizzle tables for the "forum" module. Re-exported from src/db/schema/index.ts.
 * Relative imports only (drizzle-kit loads this file outside Next.js).
 */
import { sql, type SQL } from "drizzle-orm";
import { boolean, check, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, type AnyPgColumn } from "drizzle-orm/pg-core";
import { user } from "../../db/schema/auth";
import type { ContentStatus } from "../../lib/moderation/types";
import type { Tone } from "../../lib/tones";
import { REACTION_KEYS, type ReactionKey, type ReactionTarget } from "./constants";

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const createdAt = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).defaultNow().notNull();
const status = () => text("status").$type<ContentStatus>().notNull().default("pending");
const flags = () => jsonb("flags").$type<string[]>().notNull().default([]);
const statusIn = (column: AnyPgColumn): SQL => sql`${column} in ('pending', 'published', 'hidden', 'rejected')`;

export const forumCategories = pgTable(
  "forum_categories",
  {
    id: id(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    /** Fluent emoji key (`@/lib/emoji`). */
    emoji: text("emoji").notNull().default("speech-balloon"),
    tone: text("tone").$type<Tone>().notNull().default("teal"),
    sort: integer("sort").notNull().default(0),
    /** Only `content.moderate` may start threads here (e.g. Announcements); those threads start locked. */
    staffOnlyThreads: boolean("staff_only_threads").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("forum_categories_slug_unique").on(t.slug), index("forum_categories_sort_idx").on(t.sort)],
);

export const forumThreads = pgTable(
  "forum_threads",
  {
    id: id(),
    categoryId: text("category_id")
      .notNull()
      .references(() => forumCategories.id, { onDelete: "restrict" }),
    authorId: text("author_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    body: text("body").notNull(),
    status: status(),
    flags: flags(),
    pinned: boolean("pinned").notNull().default(false),
    locked: boolean("locked").notNull().default(false),
    /** Published, not-removed replies (maintained by the mutations). */
    replyCount: integer("reply_count").notNull().default(0),
    /** Newest published activity: first publication of the thread or of its latest reply. */
    lastActivityAt: timestamp("last_activity_at", { withTimezone: true }).defaultNow().notNull(),
    /** First time the thread was published; rewards and "new activity" happen once, at this moment. */
    publishedAt: timestamp("published_at", { withTimezone: true }),
    editedAt: timestamp("edited_at", { withTimezone: true }),
    /** Set when the author removed a thread that others had answered (title and body are cleared). */
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("forum_threads_category_activity_idx").on(t.categoryId, t.pinned, t.lastActivityAt),
    index("forum_threads_activity_idx").on(t.lastActivityAt),
    index("forum_threads_author_idx").on(t.authorId),
    index("forum_threads_status_created_idx").on(t.status, t.createdAt),
    check("forum_threads_status_check", statusIn(t.status)),
    check("forum_threads_reply_count_check", sql`${t.replyCount} >= 0`),
  ],
);

export const forumPosts = pgTable(
  "forum_posts",
  {
    id: id(),
    threadId: text("thread_id")
      .notNull()
      .references(() => forumThreads.id, { onDelete: "cascade" }),
    authorId: text("author_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    status: status(),
    flags: flags(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    editedAt: timestamp("edited_at", { withTimezone: true }),
    /** Set when the author removed a reply that later replies follow (the body is cleared). */
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("forum_posts_thread_created_idx").on(t.threadId, t.createdAt),
    index("forum_posts_author_idx").on(t.authorId),
    index("forum_posts_status_created_idx").on(t.status, t.createdAt),
    check("forum_posts_status_check", statusIn(t.status)),
  ],
);

export const forumReactions = pgTable(
  "forum_reactions",
  {
    id: id(),
    /** The thread the target belongs to, so deleting a thread also removes its reactions. */
    threadId: text("thread_id")
      .notNull()
      .references(() => forumThreads.id, { onDelete: "cascade" }),
    targetType: text("target_type").$type<ReactionTarget>().notNull(),
    targetId: text("target_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    emoji: text("emoji").$type<ReactionKey>().notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("forum_reactions_unique").on(t.targetType, t.targetId, t.userId, t.emoji),
    index("forum_reactions_target_idx").on(t.targetType, t.targetId),
    index("forum_reactions_thread_idx").on(t.threadId),
    index("forum_reactions_user_idx").on(t.userId),
    check("forum_reactions_target_check", sql`${t.targetType} in ('thread', 'post')`),
    check(
      "forum_reactions_emoji_check",
      sql`${t.emoji} in (${sql.raw(REACTION_KEYS.map((key) => `'${key}'`).join(", "))})`,
    ),
  ],
);
