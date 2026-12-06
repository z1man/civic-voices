import { sql } from "drizzle-orm";
import { check, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { user } from "../../db/schema/auth";
import type { ContentStatus } from "../../lib/moderation/types";
import type { RubricRatings } from "./content";

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const createdAt = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).defaultNow().notNull();
const status = () => text("status").$type<ContentStatus>().notNull().default("pending");

export const speechLogs = pgTable("speech_logs", {
  id: id(),
  speakerId: text("speaker_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  speechTypeId: text("speech_type_id").notNull(),
  spokenAt: timestamp("spoken_at", { withTimezone: true }).notNull(),
  durationSec: integer("duration_sec").notNull(),
  reflection: text("reflection").notNull().default(""),
  status: status(),
  flags: jsonb("flags").$type<string[]>().notNull().default([]),
  // Also records capped reward attempts, so an edit on another day cannot claim again.
  rewardedAt: timestamp("rewarded_at", { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  index("speech_logs_speaker_spoken_idx").on(t.speakerId, t.spokenAt),
  index("speech_logs_status_created_idx").on(t.status, t.createdAt),
  check("speech_logs_duration_check", sql`${t.durationSec} between 1 and 7200`),
  check("speech_logs_status_check", sql`${t.status} in ('pending', 'published', 'hidden', 'rejected')`),
]);

export const speechFeedbackRequests = pgTable("speech_feedback_requests", {
  id: id(),
  logId: text("log_id").notNull().references(() => speechLogs.id, { onDelete: "cascade" }),
  reviewerId: text("reviewer_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  rewardedAt: timestamp("rewarded_at", { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  uniqueIndex("speech_requests_log_reviewer_unique").on(t.logId, t.reviewerId),
  index("speech_requests_reviewer_active_idx").on(t.reviewerId, t.revokedAt),
]);

export const speechFeedback = pgTable("speech_feedback", {
  id: id(),
  requestId: text("request_id").notNull().references(() => speechFeedbackRequests.id, { onDelete: "cascade" }),
  authorId: text("author_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  ratings: jsonb("ratings").$type<RubricRatings>().notNull(),
  glow: text("glow").notNull(),
  grow: text("grow").notNull(),
  example: text("example").notNull(),
  status: status(),
  flags: jsonb("flags").$type<string[]>().notNull().default([]),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  uniqueIndex("speech_feedback_request_unique").on(t.requestId),
  index("speech_feedback_author_idx").on(t.authorId),
  index("speech_feedback_status_created_idx").on(t.status, t.createdAt),
  check("speech_feedback_status_check", sql`${t.status} in ('pending', 'published', 'hidden', 'rejected')`),
]);
