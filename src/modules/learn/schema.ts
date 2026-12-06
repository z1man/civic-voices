import { sql } from "drizzle-orm";
import { check, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { user } from "../../db/schema/auth";
import type { Tone } from "../../lib/tones";
import type { CheckFeedback, CourseSource, KnowledgeCheck, PublicationStatus } from "./types";

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const createdAt = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).defaultNow().notNull();

export const learnCourses = pgTable("learn_courses", {
  id: id(),
  slug: text("slug").notNull(),
  /** Retained when an editor renames a seeded course; routine seeds never overwrite it. */
  seedKey: text("seed_key"),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  description: text("description").notNull(),
  level: text("level").$type<"beginner" | "intermediate">().notNull(),
  pillar: text("pillar").$type<"write" | "speak" | "engage">().notNull(),
  emoji: text("emoji").notNull(),
  tone: text("tone").$type<Tone>().notNull(),
  position: integer("position").default(1).notNull(),
  status: text("status").$type<PublicationStatus>().default("draft").notNull(),
  sources: jsonb("sources").$type<CourseSource[]>().default([]).notNull(),
  createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  uniqueIndex("learn_courses_slug_unique").on(t.slug),
  uniqueIndex("learn_courses_seed_key_unique").on(t.seedKey),
  index("learn_courses_status_position_idx").on(t.status, t.position),
  index("learn_courses_created_by_idx").on(t.createdBy),
  check("learn_courses_status_check", sql`${t.status} in ('draft', 'published')`),
  check("learn_courses_position_check", sql`${t.position} > 0`),
]);

export const learnLessons = pgTable("learn_lessons", {
  id: id(),
  courseId: text("course_id").notNull().references(() => learnCourses.id, { onDelete: "cascade" }),
  slug: text("slug").notNull(),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  body: text("body").notNull(),
  minutes: integer("minutes").notNull(),
  position: integer("position").notNull(),
  status: text("status").$type<PublicationStatus>().default("draft").notNull(),
  checks: jsonb("checks").$type<KnowledgeCheck[]>().notNull(),
  revision: integer("revision").default(1).notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  uniqueIndex("learn_lessons_course_slug_unique").on(t.courseId, t.slug),
  index("learn_lessons_course_status_position_idx").on(t.courseId, t.status, t.position),
  check("learn_lessons_status_check", sql`${t.status} in ('draft', 'published')`),
  check("learn_lessons_numbers_check", sql`${t.position} > 0 and ${t.minutes} > 0 and ${t.revision} > 0`),
]);

export const learnProgress = pgTable("learn_progress", {
  id: id(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  lessonId: text("lesson_id").notNull().references(() => learnLessons.id, { onDelete: "cascade" }),
  lessonRevision: integer("lesson_revision").notNull(),
  correct: integer("correct").notNull(),
  total: integer("total").notNull(),
  /** Original questions, answers, and corrections remain stable after curriculum edits. */
  feedback: jsonb("feedback").$type<CheckFeedback[]>().notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  uniqueIndex("learn_progress_user_lesson_unique").on(t.userId, t.lessonId),
  index("learn_progress_lesson_idx").on(t.lessonId),
  index("learn_progress_user_completed_idx").on(t.userId, t.completedAt),
  check("learn_progress_score_check", sql`${t.total} > 0 and ${t.correct} >= 0 and ${t.correct} <= ${t.total}`),
]);

export const learnCourseCompletions = pgTable("learn_course_completions", {
  id: id(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  courseId: text("course_id").notNull().references(() => learnCourses.id, { onDelete: "cascade" }),
  lessonIds: jsonb("lesson_ids").$type<string[]>().notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  uniqueIndex("learn_course_completions_user_course_unique").on(t.userId, t.courseId),
  index("learn_course_completions_course_idx").on(t.courseId),
]);
