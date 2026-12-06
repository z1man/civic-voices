/**
 * Drizzle tables for the "qa" module (members-only questions and answers).
 * Relative imports only: drizzle-kit loads this file outside Next.js.
 */
import { sql } from "drizzle-orm";
import { boolean, check, index, integer, jsonb, pgTable, primaryKey, text, timestamp, type AnyPgColumn } from "drizzle-orm/pg-core";
import { user } from "../../db/schema/auth";
import type { ContentStatus } from "../../lib/moderation/types";
import { QA_TAGS, type QaTag } from "./constants";

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const createdAt = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).defaultNow().notNull();
const status = () => text("status").$type<ContentStatus>().notNull().default("pending");
const flags = () => jsonb("flags").$type<string[]>().notNull().default([]);
const STATUS_LIST = sql.raw("'pending', 'published', 'hidden', 'rejected'");
const TAG_LIST = sql.raw(QA_TAGS.map((tag) => `'${tag}'`).join(", "));

export const qaQuestions = pgTable("qa_questions", {
  id: id(),
  authorId: text("author_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  /** Optional Markdown details. */
  body: text("body").notNull().default(""),
  /** One to three topics from `QA_TAGS` (empty once the author removes the question). */
  tags: text("tags").array().$type<QaTag[]>().notNull().default(sql`'{}'::text[]`),
  /** The asker wants the advisor to weigh in (admins are notified once). */
  askAdvisor: boolean("ask_advisor").notNull().default(false),
  status: status(),
  flags: flags(),
  /** Chosen by the asker or a moderator. Only shown as accepted while that answer is published. */
  acceptedAnswerId: text("accepted_answer_id").references((): AnyPgColumn => qaAnswers.id, { onDelete: "set null" }),
  /** Published answers (kept by the services; the seed re-counts after account deletions). */
  answerCount: integer("answer_count").notNull().default(0),
  lastActivityAt: timestamp("last_activity_at", { withTimezone: true }).defaultNow().notNull(),
  /** First approval: rewards and the activity bump happen once. */
  firstPublishedAt: timestamp("first_published_at", { withTimezone: true }),
  advisorNotifiedAt: timestamp("advisor_notified_at", { withTimezone: true }),
  editedAt: timestamp("edited_at", { withTimezone: true }),
  /** Removed by the author while others had answered: the text is wiped, the answers stay. */
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  index("qa_questions_status_activity_idx").on(t.status, t.lastActivityAt),
  index("qa_questions_author_idx").on(t.authorId),
  index("qa_questions_accepted_answer_idx").on(t.acceptedAnswerId),
  check("qa_questions_status_check", sql`${t.status} in (${STATUS_LIST})`),
  check("qa_questions_tags_check", sql`${t.tags} <@ array[${TAG_LIST}]::text[] and cardinality(${t.tags}) <= 3`),
  check("qa_questions_answer_count_check", sql`${t.answerCount} >= 0`),
]);

export const qaAnswers = pgTable("qa_answers", {
  id: id(),
  questionId: text("question_id").notNull().references(() => qaQuestions.id, { onDelete: "cascade" }),
  authorId: text("author_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  status: status(),
  flags: flags(),
  /** First approval: the answer reward and the asker's notification happen once. */
  firstPublishedAt: timestamp("first_published_at", { withTimezone: true }),
  /** First acceptance: the accepted reward, badge and notification happen once. */
  firstAcceptedAt: timestamp("first_accepted_at", { withTimezone: true }),
  editedAt: timestamp("edited_at", { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  index("qa_answers_question_status_idx").on(t.questionId, t.status),
  index("qa_answers_author_idx").on(t.authorId),
  index("qa_answers_status_created_idx").on(t.status, t.createdAt),
  check("qa_answers_status_check", sql`${t.status} in (${STATUS_LIST})`),
]);

/** "Helpful" marks — no downvotes, one per member and answer, never on your own answer. */
export const qaVotes = pgTable("qa_votes", {
  answerId: text("answer_id").notNull().references(() => qaAnswers.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  createdAt: createdAt(),
}, (t) => [
  primaryKey({ name: "qa_votes_pk", columns: [t.answerId, t.userId] }),
  index("qa_votes_user_idx").on(t.userId),
]);
