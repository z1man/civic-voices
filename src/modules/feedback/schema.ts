import { sql } from "drizzle-orm";
import { boolean, check, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { user } from "../../db/schema/auth";
import type { FeedbackContext, FeedbackKind, FeedbackStatus, ReplyAuthorKind, UpdateKind, UpdateStatus } from "./constants";

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const createdAt = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).defaultNow().notNull();
const STATUS_LIST = sql.raw("'new', 'acknowledged', 'planned', 'in_progress', 'done', 'declined'");

/** Private feedback: visible to its author, admins (`feedback.manage`) and the AI agent API only. */
export const feedbackItems = pgTable("feedback_items", {
  id: id(),
  /** Short public reference (#12) for members, admins and the agent CLI. */
  number: integer("number").generatedAlwaysAsIdentity(),
  authorId: text("author_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  kind: text("kind").$type<FeedbackKind>().notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  status: text("status").$type<FeedbackStatus>().notNull().default("new"),
  pagePath: text("page_path"),
  context: jsonb("context").$type<FeedbackContext>().notNull().default({}),
  flags: jsonb("flags").$type<string[]>().notNull().default([]),
  /** Latest visible message from the author (creation or follow-up). */
  memberActivityAt: timestamp("member_activity_at", { withTimezone: true }).defaultNow().notNull(),
  /** Latest visible public reply or status note from the team (staff or agent). */
  teamReplyAt: timestamp("team_reply_at", { withTimezone: true }),
  lastActivityAt: timestamp("last_activity_at", { withTimezone: true }).defaultNow().notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  uniqueIndex("feedback_items_number_unique").on(t.number),
  index("feedback_items_author_activity_idx").on(t.authorId, t.lastActivityAt),
  index("feedback_items_status_activity_idx").on(t.status, t.lastActivityAt),
  check("feedback_items_kind_check", sql`${t.kind} in ('bug', 'idea', 'content', 'other')`),
  check("feedback_items_status_check", sql`${t.status} in (${STATUS_LIST})`),
]);

/**
 * The conversation on one item. `authorKind` "agent" rows have no author (the AI dev assistant).
 * A row may also record a status change (`statusTo`), with or without a message.
 */
export const feedbackReplies = pgTable("feedback_replies", {
  id: id(),
  itemId: text("item_id").notNull().references(() => feedbackItems.id, { onDelete: "cascade" }),
  authorId: text("author_id").references(() => user.id, { onDelete: "cascade" }),
  authorKind: text("author_kind").$type<ReplyAuthorKind>().notNull(),
  body: text("body").notNull().default(""),
  /** Team-only note (never shown to the author). */
  internal: boolean("internal").notNull().default(false),
  statusTo: text("status_to").$type<FeedbackStatus>(),
  flags: jsonb("flags").$type<string[]>().notNull().default([]),
  hiddenAt: timestamp("hidden_at", { withTimezone: true }),
  hiddenBy: text("hidden_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: createdAt(),
}, (t) => [
  index("feedback_replies_item_created_idx").on(t.itemId, t.createdAt),
  index("feedback_replies_author_idx").on(t.authorId),
  check("feedback_replies_author_kind_check", sql`${t.authorKind} in ('member', 'staff', 'agent')`),
  check("feedback_replies_author_check", sql`(${t.authorKind} = 'agent') = (${t.authorId} is null)`),
  check("feedback_replies_internal_check", sql`not (${t.internal} and ${t.authorKind} = 'member')`),
  check("feedback_replies_content_check", sql`length(${t.body}) > 0 or ${t.statusTo} is not null`),
  check("feedback_replies_status_check", sql`${t.statusTo} is null or ${t.statusTo} in (${STATUS_LIST})`),
]);

/** "You said, we did" posts: drafted by admins or the agent, published by admins to signed-in members. */
export const feedbackUpdates = pgTable("feedback_updates", {
  id: id(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  kind: text("kind").$type<UpdateKind>().notNull().default("improved"),
  status: text("status").$type<UpdateStatus>().notNull().default("draft"),
  authorKind: text("author_kind").$type<"staff" | "agent">().notNull(),
  // Club announcements outlive staff accounts, so these keep the post and drop the link.
  createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
  publishedBy: text("published_by").references(() => user.id, { onDelete: "set null" }),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  index("feedback_updates_status_published_idx").on(t.status, t.publishedAt),
  check("feedback_updates_kind_check", sql`${t.kind} in ('new', 'improved', 'fixed')`),
  check("feedback_updates_status_check", sql`${t.status} in ('draft', 'published')`),
  check("feedback_updates_author_kind_check", sql`${t.authorKind} in ('staff', 'agent')`),
  check("feedback_updates_published_check", sql`(${t.status} = 'published') = (${t.publishedAt} is not null)`),
]);

export const feedbackUpdateItems = pgTable("feedback_update_items", {
  updateId: text("update_id").notNull().references(() => feedbackUpdates.id, { onDelete: "cascade" }),
  itemId: text("item_id").notNull().references(() => feedbackItems.id, { onDelete: "cascade" }),
  /** Set once the item's author was told the update shipped (re-publishing never re-notifies). */
  notifiedAt: timestamp("notified_at", { withTimezone: true }),
}, (t) => [
  primaryKey({ name: "feedback_update_items_pk", columns: [t.updateId, t.itemId] }),
  index("feedback_update_items_item_idx").on(t.itemId),
]);
