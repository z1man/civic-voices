import { sql } from "drizzle-orm";
import { boolean, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { user } from "../../db/schema/auth";
import type { QuestionContent, QuizCategory, QuizDifficulty, QuizQuestion, SubmittedAnswer } from "./types";

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const createdAt = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();

export const practiceQuizzes = pgTable("practice_quizzes", {
  id: id(),
  slug: text("slug").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  category: text("category").$type<QuizCategory>().notNull(),
  difficulty: text("difficulty").$type<QuizDifficulty>().notNull(),
  emoji: text("emoji").notNull().default("clipboard"),
  published: boolean("published").notNull().default(false),
  createdBy: text("created_by").notNull().references(() => user.id, { onDelete: "cascade" }),
  createdAt: createdAt(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("practice_quizzes_slug_idx").on(table.slug),
  index("practice_quizzes_published_category_idx").on(table.published, table.category),
  index("practice_quizzes_creator_idx").on(table.createdBy),
]);

export const practiceQuestions = pgTable("practice_questions", {
  id: id(),
  quizId: text("quiz_id").notNull().references(() => practiceQuizzes.id, { onDelete: "cascade" }),
  position: integer("position").notNull(),
  content: jsonb("content").$type<QuestionContent>().notNull(),
}, (table) => [
  uniqueIndex("practice_questions_position_idx").on(table.quizId, table.position),
]);

export const practiceAttempts = pgTable("practice_attempts", {
  id: id(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  quizId: text("quiz_id").references(() => practiceQuizzes.id, { onDelete: "set null" }),
  quizSlug: text("quiz_slug").notNull(),
  title: text("title").notNull(),
  mode: text("mode").$type<"practice" | "daily">().notNull(),
  dayKey: text("day_key").notNull(),
  questions: jsonb("questions").$type<QuizQuestion[]>().notNull(),
  answers: jsonb("answers").$type<SubmittedAnswer[]>().notNull().default([]),
  correct: integer("correct").notNull().default(0),
  total: integer("total").notNull(),
  rewardXp: integer("reward_xp").notNull().default(0),
  rewardCoins: integer("reward_coins").notNull().default(0),
  startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
}, (table) => [
  uniqueIndex("practice_active_attempt_idx")
    .on(table.userId, table.quizId, table.mode, table.dayKey)
    .where(sql`${table.completedAt} is null`),
  index("practice_attempts_user_completed_idx").on(table.userId, table.completedAt),
  index("practice_attempts_quiz_idx").on(table.quizId),
]);

export const practiceDailyChallenges = pgTable("practice_daily_challenges", {
  dayKey: text("day_key").primaryKey(),
  quizId: text("quiz_id").references(() => practiceQuizzes.id, { onDelete: "set null" }),
  createdAt: createdAt(),
}, (table) => [index("practice_daily_quiz_idx").on(table.quizId)]);

export const practiceDailyCompletions = pgTable("practice_daily_completions", {
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  dayKey: text("day_key").notNull().references(() => practiceDailyChallenges.dayKey, { onDelete: "cascade" }),
  attemptId: text("attempt_id").notNull().references(() => practiceAttempts.id, { onDelete: "cascade" }),
  completedAt: timestamp("completed_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  primaryKey({ columns: [table.userId, table.dayKey] }),
  uniqueIndex("practice_daily_completion_attempt_idx").on(table.attemptId),
]);
