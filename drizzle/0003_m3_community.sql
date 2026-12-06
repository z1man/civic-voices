CREATE TABLE "meetings_attendance" (
	"id" text PRIMARY KEY NOT NULL,
	"meeting_id" text NOT NULL,
	"user_id" text NOT NULL,
	"method" text NOT NULL,
	"checked_in_at" timestamp with time zone DEFAULT now() NOT NULL,
	"marked_by" text,
	CONSTRAINT "meetings_attendance_method_check" CHECK ("meetings_attendance"."method" in ('code', 'staff'))
);
--> statement-breakpoint
CREATE TABLE "meetings_meetings" (
	"id" text PRIMARY KEY NOT NULL,
	"date" text NOT NULL,
	"kind" text DEFAULT 'regular' NOT NULL,
	"status" text DEFAULT 'scheduled' NOT NULL,
	"title" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"location" text NOT NULL,
	"agenda" text DEFAULT '' NOT NULL,
	"minutes" text DEFAULT '' NOT NULL,
	"cancel_reason" text,
	"code" text,
	"check_in_opened_at" timestamp with time zone,
	"check_in_closes_at" timestamp with time zone,
	"reminder_sent_at" timestamp with time zone,
	"created_by" text,
	"edited_by" text,
	"edited_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "meetings_meetings_date_check" CHECK ("meetings_meetings"."date" ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
	CONSTRAINT "meetings_meetings_kind_check" CHECK ("meetings_meetings"."kind" in ('regular', 'special')),
	CONSTRAINT "meetings_meetings_status_check" CHECK ("meetings_meetings"."status" in ('scheduled', 'cancelled')),
	CONSTRAINT "meetings_meetings_time_check" CHECK ("meetings_meetings"."ends_at" > "meetings_meetings"."starts_at"),
	CONSTRAINT "meetings_meetings_check_in_check" CHECK (("meetings_meetings"."check_in_opened_at" is null) = ("meetings_meetings"."check_in_closes_at" is null))
);
--> statement-breakpoint
CREATE TABLE "meetings_rsvps" (
	"id" text PRIMARY KEY NOT NULL,
	"meeting_id" text NOT NULL,
	"user_id" text NOT NULL,
	"response" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "meetings_rsvps_response_check" CHECK ("meetings_rsvps"."response" in ('going', 'maybe', 'not_going'))
);
--> statement-breakpoint
CREATE TABLE "blog_posts" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text,
	"title" text NOT NULL,
	"excerpt" text DEFAULT '' NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"cover_emoji" text DEFAULT 'memo' NOT NULL,
	"tone" text DEFAULT 'teal' NOT NULL,
	"tags" text[] DEFAULT '{}'::text[] NOT NULL,
	"author_id" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"moderation_status" text DEFAULT 'published' NOT NULL,
	"flags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"review_note" text,
	"reviewed_by" text,
	"reviewed_at" timestamp with time zone,
	"submitted_at" timestamp with time zone,
	"published_at" timestamp with time zone,
	"reading_minutes" integer DEFAULT 1 NOT NULL,
	"source" text DEFAULT 'studio' NOT NULL,
	"source_ref" text,
	"takedown_requested_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "blog_posts_status_check" CHECK ("blog_posts"."status" in ('draft', 'in_review', 'changes_requested', 'published', 'declined')),
	CONSTRAINT "blog_posts_moderation_status_check" CHECK ("blog_posts"."moderation_status" in ('pending', 'published', 'hidden', 'rejected')),
	CONSTRAINT "blog_posts_published_check" CHECK ("blog_posts"."status" <> 'published' or ("blog_posts"."slug" is not null and "blog_posts"."published_at" is not null)),
	CONSTRAINT "blog_posts_source_check" CHECK ("blog_posts"."source" in ('studio', 'writing_lab')),
	CONSTRAINT "blog_posts_reading_minutes_check" CHECK ("blog_posts"."reading_minutes" >= 1)
);
--> statement-breakpoint
CREATE TABLE "forum_categories" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"emoji" text DEFAULT 'speech-balloon' NOT NULL,
	"tone" text DEFAULT 'teal' NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"staff_only_threads" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "forum_posts" (
	"id" text PRIMARY KEY NOT NULL,
	"thread_id" text NOT NULL,
	"author_id" text NOT NULL,
	"body" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"flags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"published_at" timestamp with time zone,
	"edited_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "forum_posts_status_check" CHECK ("forum_posts"."status" in ('pending', 'published', 'hidden', 'rejected'))
);
--> statement-breakpoint
CREATE TABLE "forum_reactions" (
	"id" text PRIMARY KEY NOT NULL,
	"thread_id" text NOT NULL,
	"target_type" text NOT NULL,
	"target_id" text NOT NULL,
	"user_id" text NOT NULL,
	"emoji" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "forum_reactions_target_check" CHECK ("forum_reactions"."target_type" in ('thread', 'post')),
	CONSTRAINT "forum_reactions_emoji_check" CHECK ("forum_reactions"."emoji" in ('thumbs-up', 'party-popper', 'light-bulb', 'sparkling-heart'))
);
--> statement-breakpoint
CREATE TABLE "forum_threads" (
	"id" text PRIMARY KEY NOT NULL,
	"category_id" text NOT NULL,
	"author_id" text NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"flags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"pinned" boolean DEFAULT false NOT NULL,
	"locked" boolean DEFAULT false NOT NULL,
	"reply_count" integer DEFAULT 0 NOT NULL,
	"last_activity_at" timestamp with time zone DEFAULT now() NOT NULL,
	"published_at" timestamp with time zone,
	"edited_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "forum_threads_status_check" CHECK ("forum_threads"."status" in ('pending', 'published', 'hidden', 'rejected')),
	CONSTRAINT "forum_threads_reply_count_check" CHECK ("forum_threads"."reply_count" >= 0)
);
--> statement-breakpoint
CREATE TABLE "qa_answers" (
	"id" text PRIMARY KEY NOT NULL,
	"question_id" text NOT NULL,
	"author_id" text NOT NULL,
	"body" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"flags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"first_published_at" timestamp with time zone,
	"first_accepted_at" timestamp with time zone,
	"edited_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "qa_answers_status_check" CHECK ("qa_answers"."status" in ('pending', 'published', 'hidden', 'rejected'))
);
--> statement-breakpoint
CREATE TABLE "qa_questions" (
	"id" text PRIMARY KEY NOT NULL,
	"author_id" text NOT NULL,
	"title" text NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"tags" text[] DEFAULT '{}'::text[] NOT NULL,
	"ask_advisor" boolean DEFAULT false NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"flags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"accepted_answer_id" text,
	"answer_count" integer DEFAULT 0 NOT NULL,
	"last_activity_at" timestamp with time zone DEFAULT now() NOT NULL,
	"first_published_at" timestamp with time zone,
	"advisor_notified_at" timestamp with time zone,
	"edited_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "qa_questions_status_check" CHECK ("qa_questions"."status" in ('pending', 'published', 'hidden', 'rejected')),
	CONSTRAINT "qa_questions_tags_check" CHECK ("qa_questions"."tags" <@ array['writing', 'speaking', 'civics', 'volunteering', 'club', 'site-help', 'other']::text[] and cardinality("qa_questions"."tags") <= 3),
	CONSTRAINT "qa_questions_answer_count_check" CHECK ("qa_questions"."answer_count" >= 0)
);
--> statement-breakpoint
CREATE TABLE "qa_votes" (
	"answer_id" text NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "qa_votes_pk" PRIMARY KEY("answer_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "volunteer_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"opportunity_id" text,
	"organization" text NOT NULL,
	"activity" text NOT NULL,
	"served_on" date NOT NULL,
	"hours" numeric(4, 2) NOT NULL,
	"reflection" text DEFAULT '' NOT NULL,
	"flags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"review_note" text,
	"reviewed_by" text,
	"reviewed_at" timestamp with time zone,
	"rewarded_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "volunteer_logs_status_check" CHECK ("volunteer_logs"."status" in ('pending', 'approved', 'rejected')),
	CONSTRAINT "volunteer_logs_hours_check" CHECK ("volunteer_logs"."hours" >= 0.25 and "volunteer_logs"."hours" <= 12 and mod("volunteer_logs"."hours" * 4, 1) = 0),
	CONSTRAINT "volunteer_logs_review_check" CHECK (("volunteer_logs"."status" = 'pending') = ("volunteer_logs"."reviewed_at" is null))
);
--> statement-breakpoint
CREATE TABLE "volunteer_opportunities" (
	"id" text PRIMARY KEY NOT NULL,
	"org" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"category" text NOT NULL,
	"age_requirement" text NOT NULL,
	"min_age" integer,
	"max_age" integer,
	"with_adult_under" integer,
	"location" text NOT NULL,
	"url" text NOT NULL,
	"verified_at" text NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"source" text DEFAULT 'staff' NOT NULL,
	"created_by" text,
	"edited_by" text,
	"edited_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "volunteer_opportunities_category_check" CHECK ("volunteer_opportunities"."category" in ('environment', 'community', 'education', 'civic', 'arts', 'health')),
	CONSTRAINT "volunteer_opportunities_source_check" CHECK ("volunteer_opportunities"."source" in ('content', 'staff')),
	CONSTRAINT "volunteer_opportunities_verified_check" CHECK ("volunteer_opportunities"."verified_at" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
	CONSTRAINT "volunteer_opportunities_ages_check" CHECK ("volunteer_opportunities"."min_age" is null or "volunteer_opportunities"."max_age" is null or "volunteer_opportunities"."min_age" <= "volunteer_opportunities"."max_age")
);
--> statement-breakpoint
ALTER TABLE "meetings_attendance" ADD CONSTRAINT "meetings_attendance_meeting_id_meetings_meetings_id_fk" FOREIGN KEY ("meeting_id") REFERENCES "public"."meetings_meetings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meetings_attendance" ADD CONSTRAINT "meetings_attendance_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meetings_attendance" ADD CONSTRAINT "meetings_attendance_marked_by_user_id_fk" FOREIGN KEY ("marked_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meetings_meetings" ADD CONSTRAINT "meetings_meetings_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meetings_meetings" ADD CONSTRAINT "meetings_meetings_edited_by_user_id_fk" FOREIGN KEY ("edited_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meetings_rsvps" ADD CONSTRAINT "meetings_rsvps_meeting_id_meetings_meetings_id_fk" FOREIGN KEY ("meeting_id") REFERENCES "public"."meetings_meetings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meetings_rsvps" ADD CONSTRAINT "meetings_rsvps_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_posts" ADD CONSTRAINT "blog_posts_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blog_posts" ADD CONSTRAINT "blog_posts_reviewed_by_user_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_posts" ADD CONSTRAINT "forum_posts_thread_id_forum_threads_id_fk" FOREIGN KEY ("thread_id") REFERENCES "public"."forum_threads"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_posts" ADD CONSTRAINT "forum_posts_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_reactions" ADD CONSTRAINT "forum_reactions_thread_id_forum_threads_id_fk" FOREIGN KEY ("thread_id") REFERENCES "public"."forum_threads"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_reactions" ADD CONSTRAINT "forum_reactions_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_threads" ADD CONSTRAINT "forum_threads_category_id_forum_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."forum_categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "forum_threads" ADD CONSTRAINT "forum_threads_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "qa_answers" ADD CONSTRAINT "qa_answers_question_id_qa_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."qa_questions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "qa_answers" ADD CONSTRAINT "qa_answers_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "qa_questions" ADD CONSTRAINT "qa_questions_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "qa_questions" ADD CONSTRAINT "qa_questions_accepted_answer_id_qa_answers_id_fk" FOREIGN KEY ("accepted_answer_id") REFERENCES "public"."qa_answers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "qa_votes" ADD CONSTRAINT "qa_votes_answer_id_qa_answers_id_fk" FOREIGN KEY ("answer_id") REFERENCES "public"."qa_answers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "qa_votes" ADD CONSTRAINT "qa_votes_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "volunteer_logs" ADD CONSTRAINT "volunteer_logs_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "volunteer_logs" ADD CONSTRAINT "volunteer_logs_opportunity_id_volunteer_opportunities_id_fk" FOREIGN KEY ("opportunity_id") REFERENCES "public"."volunteer_opportunities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "volunteer_logs" ADD CONSTRAINT "volunteer_logs_reviewed_by_user_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "volunteer_opportunities" ADD CONSTRAINT "volunteer_opportunities_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "volunteer_opportunities" ADD CONSTRAINT "volunteer_opportunities_edited_by_user_id_fk" FOREIGN KEY ("edited_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "meetings_attendance_meeting_user_unique" ON "meetings_attendance" USING btree ("meeting_id","user_id");--> statement-breakpoint
CREATE INDEX "meetings_attendance_user_idx" ON "meetings_attendance" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "meetings_meetings_date_unique" ON "meetings_meetings" USING btree ("date");--> statement-breakpoint
CREATE INDEX "meetings_meetings_starts_idx" ON "meetings_meetings" USING btree ("starts_at");--> statement-breakpoint
CREATE INDEX "meetings_meetings_code_idx" ON "meetings_meetings" USING btree ("code");--> statement-breakpoint
CREATE UNIQUE INDEX "meetings_rsvps_meeting_user_unique" ON "meetings_rsvps" USING btree ("meeting_id","user_id");--> statement-breakpoint
CREATE INDEX "meetings_rsvps_user_idx" ON "meetings_rsvps" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "blog_posts_slug_unique" ON "blog_posts" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "blog_posts_public_idx" ON "blog_posts" USING btree ("status","moderation_status","published_at");--> statement-breakpoint
CREATE INDEX "blog_posts_author_updated_idx" ON "blog_posts" USING btree ("author_id","updated_at");--> statement-breakpoint
CREATE INDEX "blog_posts_review_idx" ON "blog_posts" USING btree ("status","submitted_at");--> statement-breakpoint
CREATE UNIQUE INDEX "forum_categories_slug_unique" ON "forum_categories" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "forum_categories_sort_idx" ON "forum_categories" USING btree ("sort");--> statement-breakpoint
CREATE INDEX "forum_posts_thread_created_idx" ON "forum_posts" USING btree ("thread_id","created_at");--> statement-breakpoint
CREATE INDEX "forum_posts_author_idx" ON "forum_posts" USING btree ("author_id");--> statement-breakpoint
CREATE INDEX "forum_posts_status_created_idx" ON "forum_posts" USING btree ("status","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "forum_reactions_unique" ON "forum_reactions" USING btree ("target_type","target_id","user_id","emoji");--> statement-breakpoint
CREATE INDEX "forum_reactions_target_idx" ON "forum_reactions" USING btree ("target_type","target_id");--> statement-breakpoint
CREATE INDEX "forum_reactions_thread_idx" ON "forum_reactions" USING btree ("thread_id");--> statement-breakpoint
CREATE INDEX "forum_reactions_user_idx" ON "forum_reactions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "forum_threads_category_activity_idx" ON "forum_threads" USING btree ("category_id","pinned","last_activity_at");--> statement-breakpoint
CREATE INDEX "forum_threads_activity_idx" ON "forum_threads" USING btree ("last_activity_at");--> statement-breakpoint
CREATE INDEX "forum_threads_author_idx" ON "forum_threads" USING btree ("author_id");--> statement-breakpoint
CREATE INDEX "forum_threads_status_created_idx" ON "forum_threads" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "qa_answers_question_status_idx" ON "qa_answers" USING btree ("question_id","status");--> statement-breakpoint
CREATE INDEX "qa_answers_author_idx" ON "qa_answers" USING btree ("author_id");--> statement-breakpoint
CREATE INDEX "qa_answers_status_created_idx" ON "qa_answers" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "qa_questions_status_activity_idx" ON "qa_questions" USING btree ("status","last_activity_at");--> statement-breakpoint
CREATE INDEX "qa_questions_author_idx" ON "qa_questions" USING btree ("author_id");--> statement-breakpoint
CREATE INDEX "qa_questions_accepted_answer_idx" ON "qa_questions" USING btree ("accepted_answer_id");--> statement-breakpoint
CREATE INDEX "qa_votes_user_idx" ON "qa_votes" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "volunteer_logs_user_served_idx" ON "volunteer_logs" USING btree ("user_id","served_on");--> statement-breakpoint
CREATE INDEX "volunteer_logs_status_created_idx" ON "volunteer_logs" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "volunteer_logs_opportunity_idx" ON "volunteer_logs" USING btree ("opportunity_id");--> statement-breakpoint
CREATE INDEX "volunteer_opportunities_active_category_idx" ON "volunteer_opportunities" USING btree ("active","category");