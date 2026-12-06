CREATE TABLE "learn_course_completions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"course_id" text NOT NULL,
	"lesson_ids" jsonb NOT NULL,
	"completed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "learn_courses" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"seed_key" text,
	"title" text NOT NULL,
	"summary" text NOT NULL,
	"description" text NOT NULL,
	"level" text NOT NULL,
	"pillar" text NOT NULL,
	"emoji" text NOT NULL,
	"tone" text NOT NULL,
	"position" integer DEFAULT 1 NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"sources" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "learn_courses_status_check" CHECK ("learn_courses"."status" in ('draft', 'published')),
	CONSTRAINT "learn_courses_position_check" CHECK ("learn_courses"."position" > 0)
);
--> statement-breakpoint
CREATE TABLE "learn_lessons" (
	"id" text PRIMARY KEY NOT NULL,
	"course_id" text NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"summary" text NOT NULL,
	"body" text NOT NULL,
	"minutes" integer NOT NULL,
	"position" integer NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"checks" jsonb NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "learn_lessons_status_check" CHECK ("learn_lessons"."status" in ('draft', 'published')),
	CONSTRAINT "learn_lessons_numbers_check" CHECK ("learn_lessons"."position" > 0 and "learn_lessons"."minutes" > 0 and "learn_lessons"."revision" > 0)
);
--> statement-breakpoint
CREATE TABLE "learn_progress" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"lesson_id" text NOT NULL,
	"lesson_revision" integer NOT NULL,
	"correct" integer NOT NULL,
	"total" integer NOT NULL,
	"feedback" jsonb NOT NULL,
	"completed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "learn_progress_score_check" CHECK ("learn_progress"."total" > 0 and "learn_progress"."correct" >= 0 and "learn_progress"."correct" <= "learn_progress"."total")
);
--> statement-breakpoint
CREATE TABLE "practice_attempts" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"quiz_id" text,
	"quiz_slug" text NOT NULL,
	"title" text NOT NULL,
	"mode" text NOT NULL,
	"day_key" text NOT NULL,
	"questions" jsonb NOT NULL,
	"answers" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"correct" integer DEFAULT 0 NOT NULL,
	"total" integer NOT NULL,
	"reward_xp" integer DEFAULT 0 NOT NULL,
	"reward_coins" integer DEFAULT 0 NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "practice_daily_challenges" (
	"day_key" text PRIMARY KEY NOT NULL,
	"quiz_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "practice_daily_completions" (
	"user_id" text NOT NULL,
	"day_key" text NOT NULL,
	"attempt_id" text NOT NULL,
	"completed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "practice_daily_completions_user_id_day_key_pk" PRIMARY KEY("user_id","day_key")
);
--> statement-breakpoint
CREATE TABLE "practice_questions" (
	"id" text PRIMARY KEY NOT NULL,
	"quiz_id" text NOT NULL,
	"position" integer NOT NULL,
	"content" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "practice_quizzes" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"category" text NOT NULL,
	"difficulty" text NOT NULL,
	"emoji" text DEFAULT 'clipboard' NOT NULL,
	"published" boolean DEFAULT false NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "live_answers" (
	"id" text PRIMARY KEY NOT NULL,
	"participant_id" text NOT NULL,
	"question_index" integer NOT NULL,
	"question_id" text NOT NULL,
	"answer" jsonb NOT NULL,
	"correct" boolean NOT NULL,
	"score" integer NOT NULL,
	"elapsed_ms" integer NOT NULL,
	"answered_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "live_answers_score_check" CHECK ("live_answers"."score" >= 0 and "live_answers"."score" <= 1000 and "live_answers"."elapsed_ms" >= 0 and "live_answers"."question_index" >= 0)
);
--> statement-breakpoint
CREATE TABLE "live_participants" (
	"id" text PRIMARY KEY NOT NULL,
	"session_id" text NOT NULL,
	"user_id" text NOT NULL,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL,
	"answered_count" integer DEFAULT 0 NOT NULL,
	"correct_count" integer DEFAULT 0 NOT NULL,
	"score" integer DEFAULT 0 NOT NULL,
	"reward_processed_at" timestamp with time zone,
	"reward_xp" integer DEFAULT 0 NOT NULL,
	"reward_coins" integer DEFAULT 0 NOT NULL,
	"badge_awarded" boolean DEFAULT false NOT NULL,
	CONSTRAINT "live_participants_progress_check" CHECK ("live_participants"."answered_count" >= 0 and "live_participants"."correct_count" >= 0 and "live_participants"."correct_count" <= "live_participants"."answered_count" and "live_participants"."score" >= 0)
);
--> statement-breakpoint
CREATE TABLE "live_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"pin" text NOT NULL,
	"host_id" text NOT NULL,
	"quiz_id" text,
	"snapshot" jsonb NOT NULL,
	"state" text DEFAULT 'lobby' NOT NULL,
	"version" integer DEFAULT 0 NOT NULL,
	"question_index" integer DEFAULT -1 NOT NULL,
	"revealed_question_index" integer DEFAULT -1 NOT NULL,
	"time_limit_seconds" integer NOT NULL,
	"question_started_at" timestamp with time zone,
	"deadline" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone,
	CONSTRAINT "live_sessions_pin_check" CHECK ("live_sessions"."pin" ~ '^[0-9]{6}$'),
	CONSTRAINT "live_sessions_state_check" CHECK ("live_sessions"."state" in ('lobby', 'question', 'reveal', 'finished', 'cancelled')),
	CONSTRAINT "live_sessions_round_check" CHECK ("live_sessions"."question_index" >= -1 and "live_sessions"."revealed_question_index" >= -1 and "live_sessions"."revealed_question_index" <= "live_sessions"."question_index"),
	CONSTRAINT "live_sessions_time_check" CHECK ("live_sessions"."time_limit_seconds" in (15, 30, 45, 60, 90, 120))
);
--> statement-breakpoint
CREATE TABLE "speech_feedback" (
	"id" text PRIMARY KEY NOT NULL,
	"request_id" text NOT NULL,
	"author_id" text NOT NULL,
	"ratings" jsonb NOT NULL,
	"glow" text NOT NULL,
	"grow" text NOT NULL,
	"example" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"flags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "speech_feedback_status_check" CHECK ("speech_feedback"."status" in ('pending', 'published', 'hidden', 'rejected'))
);
--> statement-breakpoint
CREATE TABLE "speech_feedback_requests" (
	"id" text PRIMARY KEY NOT NULL,
	"log_id" text NOT NULL,
	"reviewer_id" text NOT NULL,
	"revoked_at" timestamp with time zone,
	"rewarded_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "speech_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"speaker_id" text NOT NULL,
	"title" text NOT NULL,
	"speech_type_id" text NOT NULL,
	"spoken_at" timestamp with time zone NOT NULL,
	"duration_sec" integer NOT NULL,
	"reflection" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"flags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"rewarded_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "speech_logs_duration_check" CHECK ("speech_logs"."duration_sec" between 1 and 7200),
	CONSTRAINT "speech_logs_status_check" CHECK ("speech_logs"."status" in ('pending', 'published', 'hidden', 'rejected'))
);
--> statement-breakpoint
ALTER TABLE "learn_course_completions" ADD CONSTRAINT "learn_course_completions_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learn_course_completions" ADD CONSTRAINT "learn_course_completions_course_id_learn_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."learn_courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learn_courses" ADD CONSTRAINT "learn_courses_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learn_lessons" ADD CONSTRAINT "learn_lessons_course_id_learn_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."learn_courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learn_progress" ADD CONSTRAINT "learn_progress_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learn_progress" ADD CONSTRAINT "learn_progress_lesson_id_learn_lessons_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."learn_lessons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "practice_attempts" ADD CONSTRAINT "practice_attempts_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "practice_attempts" ADD CONSTRAINT "practice_attempts_quiz_id_practice_quizzes_id_fk" FOREIGN KEY ("quiz_id") REFERENCES "public"."practice_quizzes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "practice_daily_challenges" ADD CONSTRAINT "practice_daily_challenges_quiz_id_practice_quizzes_id_fk" FOREIGN KEY ("quiz_id") REFERENCES "public"."practice_quizzes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "practice_daily_completions" ADD CONSTRAINT "practice_daily_completions_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "practice_daily_completions" ADD CONSTRAINT "practice_daily_completions_day_key_practice_daily_challenges_day_key_fk" FOREIGN KEY ("day_key") REFERENCES "public"."practice_daily_challenges"("day_key") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "practice_daily_completions" ADD CONSTRAINT "practice_daily_completions_attempt_id_practice_attempts_id_fk" FOREIGN KEY ("attempt_id") REFERENCES "public"."practice_attempts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "practice_questions" ADD CONSTRAINT "practice_questions_quiz_id_practice_quizzes_id_fk" FOREIGN KEY ("quiz_id") REFERENCES "public"."practice_quizzes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "practice_quizzes" ADD CONSTRAINT "practice_quizzes_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "live_answers" ADD CONSTRAINT "live_answers_participant_id_live_participants_id_fk" FOREIGN KEY ("participant_id") REFERENCES "public"."live_participants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "live_participants" ADD CONSTRAINT "live_participants_session_id_live_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."live_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "live_participants" ADD CONSTRAINT "live_participants_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "live_sessions" ADD CONSTRAINT "live_sessions_host_id_user_id_fk" FOREIGN KEY ("host_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "live_sessions" ADD CONSTRAINT "live_sessions_quiz_id_practice_quizzes_id_fk" FOREIGN KEY ("quiz_id") REFERENCES "public"."practice_quizzes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "speech_feedback" ADD CONSTRAINT "speech_feedback_request_id_speech_feedback_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."speech_feedback_requests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "speech_feedback" ADD CONSTRAINT "speech_feedback_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "speech_feedback_requests" ADD CONSTRAINT "speech_feedback_requests_log_id_speech_logs_id_fk" FOREIGN KEY ("log_id") REFERENCES "public"."speech_logs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "speech_feedback_requests" ADD CONSTRAINT "speech_feedback_requests_reviewer_id_user_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "speech_logs" ADD CONSTRAINT "speech_logs_speaker_id_user_id_fk" FOREIGN KEY ("speaker_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "learn_course_completions_user_course_unique" ON "learn_course_completions" USING btree ("user_id","course_id");--> statement-breakpoint
CREATE INDEX "learn_course_completions_course_idx" ON "learn_course_completions" USING btree ("course_id");--> statement-breakpoint
CREATE UNIQUE INDEX "learn_courses_slug_unique" ON "learn_courses" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "learn_courses_seed_key_unique" ON "learn_courses" USING btree ("seed_key");--> statement-breakpoint
CREATE INDEX "learn_courses_status_position_idx" ON "learn_courses" USING btree ("status","position");--> statement-breakpoint
CREATE INDEX "learn_courses_created_by_idx" ON "learn_courses" USING btree ("created_by");--> statement-breakpoint
CREATE UNIQUE INDEX "learn_lessons_course_slug_unique" ON "learn_lessons" USING btree ("course_id","slug");--> statement-breakpoint
CREATE INDEX "learn_lessons_course_status_position_idx" ON "learn_lessons" USING btree ("course_id","status","position");--> statement-breakpoint
CREATE UNIQUE INDEX "learn_progress_user_lesson_unique" ON "learn_progress" USING btree ("user_id","lesson_id");--> statement-breakpoint
CREATE INDEX "learn_progress_lesson_idx" ON "learn_progress" USING btree ("lesson_id");--> statement-breakpoint
CREATE INDEX "learn_progress_user_completed_idx" ON "learn_progress" USING btree ("user_id","completed_at");--> statement-breakpoint
CREATE UNIQUE INDEX "practice_active_attempt_idx" ON "practice_attempts" USING btree ("user_id","quiz_id","mode","day_key") WHERE "practice_attempts"."completed_at" is null;--> statement-breakpoint
CREATE INDEX "practice_attempts_user_completed_idx" ON "practice_attempts" USING btree ("user_id","completed_at");--> statement-breakpoint
CREATE INDEX "practice_attempts_quiz_idx" ON "practice_attempts" USING btree ("quiz_id");--> statement-breakpoint
CREATE INDEX "practice_daily_quiz_idx" ON "practice_daily_challenges" USING btree ("quiz_id");--> statement-breakpoint
CREATE UNIQUE INDEX "practice_daily_completion_attempt_idx" ON "practice_daily_completions" USING btree ("attempt_id");--> statement-breakpoint
CREATE UNIQUE INDEX "practice_questions_position_idx" ON "practice_questions" USING btree ("quiz_id","position");--> statement-breakpoint
CREATE UNIQUE INDEX "practice_quizzes_slug_idx" ON "practice_quizzes" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "practice_quizzes_published_category_idx" ON "practice_quizzes" USING btree ("published","category");--> statement-breakpoint
CREATE INDEX "practice_quizzes_creator_idx" ON "practice_quizzes" USING btree ("created_by");--> statement-breakpoint
CREATE UNIQUE INDEX "live_answers_participant_round_idx" ON "live_answers" USING btree ("participant_id","question_index");--> statement-breakpoint
CREATE UNIQUE INDEX "live_answers_participant_question_idx" ON "live_answers" USING btree ("participant_id","question_id");--> statement-breakpoint
CREATE UNIQUE INDEX "live_participants_session_user_idx" ON "live_participants" USING btree ("session_id","user_id");--> statement-breakpoint
CREATE INDEX "live_participants_user_idx" ON "live_participants" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "live_sessions_pin_idx" ON "live_sessions" USING btree ("pin");--> statement-breakpoint
CREATE INDEX "live_sessions_host_created_idx" ON "live_sessions" USING btree ("host_id","created_at");--> statement-breakpoint
CREATE INDEX "live_sessions_quiz_idx" ON "live_sessions" USING btree ("quiz_id");--> statement-breakpoint
CREATE UNIQUE INDEX "speech_feedback_request_unique" ON "speech_feedback" USING btree ("request_id");--> statement-breakpoint
CREATE INDEX "speech_feedback_author_idx" ON "speech_feedback" USING btree ("author_id");--> statement-breakpoint
CREATE INDEX "speech_feedback_status_created_idx" ON "speech_feedback" USING btree ("status","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "speech_requests_log_reviewer_unique" ON "speech_feedback_requests" USING btree ("log_id","reviewer_id");--> statement-breakpoint
CREATE INDEX "speech_requests_reviewer_active_idx" ON "speech_feedback_requests" USING btree ("reviewer_id","revoked_at");--> statement-breakpoint
CREATE INDEX "speech_logs_speaker_spoken_idx" ON "speech_logs" USING btree ("speaker_id","spoken_at");--> statement-breakpoint
CREATE INDEX "speech_logs_status_created_idx" ON "speech_logs" USING btree ("status","created_at");