import { sql } from "drizzle-orm";
import { boolean, check, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { user } from "../../db/schema/auth";
import { practiceQuizzes } from "../practice/schema";
import type { HostQuiz, QuizAnswer } from "../practice/types";
import type { LiveState } from "./types";

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const createdAt = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();

export const liveSessions = pgTable("live_sessions", {
  id: id(),
  pin: text("pin").notNull(),
  hostId: text("host_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  quizId: text("quiz_id").references(() => practiceQuizzes.id, { onDelete: "set null" }),
  snapshot: jsonb("snapshot").$type<HostQuiz>().notNull(),
  state: text("state").$type<LiveState>().notNull().default("lobby"),
  version: integer("version").notNull().default(0),
  questionIndex: integer("question_index").notNull().default(-1),
  revealedQuestionIndex: integer("revealed_question_index").notNull().default(-1),
  timeLimitSeconds: integer("time_limit_seconds").notNull(),
  questionStartedAt: timestamp("question_started_at", { withTimezone: true }),
  deadline: timestamp("deadline", { withTimezone: true }),
  createdAt: createdAt(),
  endedAt: timestamp("ended_at", { withTimezone: true }),
}, (table) => [
  uniqueIndex("live_sessions_pin_idx").on(table.pin),
  index("live_sessions_host_created_idx").on(table.hostId, table.createdAt),
  index("live_sessions_quiz_idx").on(table.quizId),
  check("live_sessions_pin_check", sql`${table.pin} ~ '^[0-9]{6}$'`),
  check("live_sessions_state_check", sql`${table.state} in ('lobby', 'question', 'reveal', 'finished', 'cancelled')`),
  check("live_sessions_round_check", sql`${table.questionIndex} >= -1 and ${table.revealedQuestionIndex} >= -1 and ${table.revealedQuestionIndex} <= ${table.questionIndex}`),
  check("live_sessions_time_check", sql`${table.timeLimitSeconds} in (15, 30, 45, 60, 90, 120)`),
]);

export const liveParticipants = pgTable("live_participants", {
  id: id(),
  sessionId: text("session_id").notNull().references(() => liveSessions.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  joinedAt: timestamp("joined_at", { withTimezone: true }).defaultNow().notNull(),
  answeredCount: integer("answered_count").notNull().default(0),
  correctCount: integer("correct_count").notNull().default(0),
  score: integer("score").notNull().default(0),
  rewardProcessedAt: timestamp("reward_processed_at", { withTimezone: true }),
  rewardXp: integer("reward_xp").notNull().default(0),
  rewardCoins: integer("reward_coins").notNull().default(0),
  badgeAwarded: boolean("badge_awarded").notNull().default(false),
}, (table) => [
  uniqueIndex("live_participants_session_user_idx").on(table.sessionId, table.userId),
  index("live_participants_user_idx").on(table.userId),
  check("live_participants_progress_check", sql`${table.answeredCount} >= 0 and ${table.correctCount} >= 0 and ${table.correctCount} <= ${table.answeredCount} and ${table.score} >= 0`),
]);

export const liveAnswers = pgTable("live_answers", {
  id: id(),
  participantId: text("participant_id").notNull().references(() => liveParticipants.id, { onDelete: "cascade" }),
  questionIndex: integer("question_index").notNull(),
  // Snapshot IDs intentionally survive edits/deletion of the original practice questions.
  questionId: text("question_id").notNull(),
  answer: jsonb("answer").$type<QuizAnswer>().notNull(),
  correct: boolean("correct").notNull(),
  score: integer("score").notNull(),
  elapsedMs: integer("elapsed_ms").notNull(),
  answeredAt: timestamp("answered_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("live_answers_participant_round_idx").on(table.participantId, table.questionIndex),
  uniqueIndex("live_answers_participant_question_idx").on(table.participantId, table.questionId),
  check("live_answers_score_check", sql`${table.score} >= 0 and ${table.score} <= 1000 and ${table.elapsedMs} >= 0 and ${table.questionIndex} >= 0`),
]);
