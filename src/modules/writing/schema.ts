/**
 * Drizzle tables for the "writing" module (Writing Lab). Relative imports only: drizzle-kit loads this file.
 * Re-exported from src/db/schema/index.ts.
 *
 * Privacy model: `writing_drafts` holds the author's private working text. Asking for feedback freezes a copy in
 * `writing_versions`; readers only ever see that frozen row, while `stage = 'sharing'` and `share_status = 'published'`.
 */
import { sql } from "drizzle-orm";
import { boolean, check, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { user } from "../../db/schema/auth";
import type { ContentStatus } from "../../lib/moderation/types";
import { blogPosts } from "../blog/schema";
import { WRITING_GENRES, WRITING_STAGES, type WritingGenre, type WritingStage } from "./constants";

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const createdAt = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).defaultNow().notNull();
const flags = () => jsonb("flags").$type<string[]>().notNull().default([]);
const genre = () => text("genre").$type<WritingGenre>().notNull();
const list = (values: readonly string[]) => sql.raw(values.map((value) => `'${value}'`).join(", "));
const STATUS_LIST = sql.raw("'pending', 'published', 'hidden', 'rejected'");

/** Writing prompts from `content/writing/prompts.json` (ids such as "wp-001" are stable). */
export const writingPrompts = pgTable(
  "writing_prompts",
  {
    id: text("id").primaryKey(),
    /** Order in the content file; the prompt of the week rotates through it. */
    position: integer("position").notNull(),
    title: text("title").notNull(),
    genre: genre(),
    prompt: text("prompt").notNull(),
    wordTarget: integer("word_target").notNull(),
    tips: text("tips").array().notNull().default(sql`'{}'::text[]`),
    /** False once a prompt leaves the content file: old drafts keep it, new ones can't pick it. */
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("writing_prompts_active_position_idx").on(t.active, t.position),
    check("writing_prompts_genre_check", sql`${t.genre} in (${list(WRITING_GENRES)})`),
    check("writing_prompts_target_check", sql`${t.wordTarget} > 0`),
  ],
);
export const writingDrafts = pgTable(
  "writing_drafts",
  {
    id: id(),
    authorId: text("author_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    promptId: text("prompt_id").references(() => writingPrompts.id, { onDelete: "set null" }),
    title: text("title").notNull().default(""),
    genre: genre(),
    body: text("body").notNull().default(""),
    wordCount: integer("word_count").notNull().default(0),
    /** Null: no word goal. */
    wordTarget: integer("word_target"),
    /** Goes up with every change of the working text. A save based on an older revision is refused. */
    revision: integer("revision").notNull().default(1),
    /** "<editor>:<number>" of the last save, so a tab can repeat a save whose answer got lost, and a late one is dropped. */
    savedBy: text("saved_by"),
    stage: text("stage").$type<WritingStage>().notNull().default("drafting"),
    /** The version readers see while `stage = 'sharing'`. Kept afterwards so moderators can still handle a report. */
    sharedVersion: integer("shared_version"),
    /** Moderation status of the shared version. Anything but "published" outlives taking it back: the next share waits, too. */
    shareStatus: text("share_status").$type<ContentStatus>(),
    flags: flags(),
    sharedAt: timestamp("shared_at", { withTimezone: true }),
    /** First time a share was approved: XP and the badge happen once. */
    rewardedAt: timestamp("rewarded_at", { withTimezone: true }),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    /** The Blog Studio draft made from the finished piece. */
    blogPostId: text("blog_post_id").references(() => blogPosts.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    /** Last change of the working text (sharing or finishing doesn't touch it). */
    updatedAt: updatedAt(),
  },
  (t) => [
    index("writing_drafts_author_updated_idx").on(t.authorId, t.updatedAt),
    index("writing_drafts_sharing_idx").on(t.stage, t.shareStatus, t.sharedAt),
    index("writing_drafts_prompt_idx").on(t.promptId),
    index("writing_drafts_blog_post_idx").on(t.blogPostId),
    check("writing_drafts_genre_check", sql`${t.genre} in (${list(WRITING_GENRES)})`),
    check("writing_drafts_stage_check", sql`${t.stage} in (${list(WRITING_STAGES)})`),
    check("writing_drafts_share_status_check", sql`${t.shareStatus} is null or ${t.shareStatus} in (${STATUS_LIST})`),
    check(
      "writing_drafts_sharing_check",
      sql`${t.stage} <> 'sharing' or (${t.sharedVersion} is not null and ${t.shareStatus} is not null and ${t.sharedAt} is not null)`,
    ),
    check("writing_drafts_counts_check", sql`${t.wordCount} >= 0 and (${t.wordTarget} is null or ${t.wordTarget} > 0) and ${t.revision} >= 1`),
  ],
);
/** Saved copies of a draft: by hand, before a restore, when sharing and when finishing. The text never changes afterwards. */
export const writingVersions = pgTable(
  "writing_versions",
  {
    id: id(),
    draftId: text("draft_id")
      .notNull()
      .references(() => writingDrafts.id, { onDelete: "cascade" }),
    number: integer("number").notNull(),
    title: text("title").notNull(),
    genre: genre(),
    body: text("body").notNull(),
    wordCount: integer("word_count").notNull(),
    /** The author's own label. Private: readers never see it. */
    note: text("note").notNull().default(""),
    /** What the author asked readers to look for. Shown (and moderated) with the shared version. */
    focus: text("focus").notNull().default(""),
    /** First time this version went out to readers. */
    sharedAt: timestamp("shared_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("writing_versions_draft_number_unique").on(t.draftId, t.number),
    check("writing_versions_number_check", sql`${t.number} >= 1`),
    check("writing_versions_genre_check", sql`${t.genre} in (${list(WRITING_GENRES)})`),
  ],
);

/**
 * Peer feedback on one shared version: a glow, a grow and one question. No scores. Deleting feedback that wasn't
 * approved leaves an empty row (see `deleteReview`), which nothing shows.
 */
export const writingReviews = pgTable(
  "writing_reviews",
  {
    id: id(),
    draftId: text("draft_id")
      .notNull()
      .references(() => writingDrafts.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    reviewerId: text("reviewer_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    glow: text("glow").notNull(),
    grow: text("grow").notNull(),
    question: text("question").notNull(),
    status: text("status").$type<ContentStatus>().notNull().default("pending"),
    flags: flags(),
    /** First approval: the reward and the writer's notification happen once. */
    firstPublishedAt: timestamp("first_published_at", { withTimezone: true }),
    /** The writer has opened it. */
    seenAt: timestamp("seen_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("writing_reviews_draft_version_reviewer_unique").on(t.draftId, t.version, t.reviewerId),
    index("writing_reviews_reviewer_idx").on(t.reviewerId, t.createdAt),
    index("writing_reviews_status_created_idx").on(t.status, t.createdAt),
    check("writing_reviews_status_check", sql`${t.status} in (${STATUS_LIST})`),
    check("writing_reviews_version_check", sql`${t.version} >= 1`),
  ],
);

export type WritingPromptRow = typeof writingPrompts.$inferSelect;
export type WritingDraftRow = typeof writingDrafts.$inferSelect;
export type WritingVersionRow = typeof writingVersions.$inferSelect;
export type WritingReviewRow = typeof writingReviews.$inferSelect;
