CREATE TABLE "learn_notes" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"lesson_id" text NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "learn_notes_body_check" CHECK (char_length("learn_notes"."body") between 1 and 5000)
);
--> statement-breakpoint
CREATE TABLE "writing_drafts" (
	"id" text PRIMARY KEY NOT NULL,
	"author_id" text NOT NULL,
	"prompt_id" text,
	"title" text DEFAULT '' NOT NULL,
	"genre" text NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"word_count" integer DEFAULT 0 NOT NULL,
	"word_target" integer,
	"revision" integer DEFAULT 1 NOT NULL,
	"saved_by" text,
	"stage" text DEFAULT 'drafting' NOT NULL,
	"shared_version" integer,
	"share_status" text,
	"flags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"shared_at" timestamp with time zone,
	"rewarded_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"blog_post_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "writing_drafts_genre_check" CHECK ("writing_drafts"."genre" in ('persuasive', 'narrative', 'informative', 'technical', 'reflective', 'speech')),
	CONSTRAINT "writing_drafts_stage_check" CHECK ("writing_drafts"."stage" in ('drafting', 'sharing', 'finished')),
	CONSTRAINT "writing_drafts_share_status_check" CHECK ("writing_drafts"."share_status" is null or "writing_drafts"."share_status" in ('pending', 'published', 'hidden', 'rejected')),
	CONSTRAINT "writing_drafts_sharing_check" CHECK ("writing_drafts"."stage" <> 'sharing' or ("writing_drafts"."shared_version" is not null and "writing_drafts"."share_status" is not null and "writing_drafts"."shared_at" is not null)),
	CONSTRAINT "writing_drafts_counts_check" CHECK ("writing_drafts"."word_count" >= 0 and ("writing_drafts"."word_target" is null or "writing_drafts"."word_target" > 0) and "writing_drafts"."revision" >= 1)
);
--> statement-breakpoint
CREATE TABLE "writing_prompts" (
	"id" text PRIMARY KEY NOT NULL,
	"position" integer NOT NULL,
	"title" text NOT NULL,
	"genre" text NOT NULL,
	"prompt" text NOT NULL,
	"word_target" integer NOT NULL,
	"tips" text[] DEFAULT '{}'::text[] NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "writing_prompts_genre_check" CHECK ("writing_prompts"."genre" in ('persuasive', 'narrative', 'informative', 'technical', 'reflective', 'speech')),
	CONSTRAINT "writing_prompts_target_check" CHECK ("writing_prompts"."word_target" > 0)
);
--> statement-breakpoint
CREATE TABLE "writing_reviews" (
	"id" text PRIMARY KEY NOT NULL,
	"draft_id" text NOT NULL,
	"version" integer NOT NULL,
	"reviewer_id" text NOT NULL,
	"glow" text NOT NULL,
	"grow" text NOT NULL,
	"question" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"flags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"first_published_at" timestamp with time zone,
	"seen_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "writing_reviews_status_check" CHECK ("writing_reviews"."status" in ('pending', 'published', 'hidden', 'rejected')),
	CONSTRAINT "writing_reviews_version_check" CHECK ("writing_reviews"."version" >= 1)
);
--> statement-breakpoint
CREATE TABLE "writing_versions" (
	"id" text PRIMARY KEY NOT NULL,
	"draft_id" text NOT NULL,
	"number" integer NOT NULL,
	"title" text NOT NULL,
	"genre" text NOT NULL,
	"body" text NOT NULL,
	"word_count" integer NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"focus" text DEFAULT '' NOT NULL,
	"shared_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "writing_versions_number_check" CHECK ("writing_versions"."number" >= 1),
	CONSTRAINT "writing_versions_genre_check" CHECK ("writing_versions"."genre" in ('persuasive', 'narrative', 'informative', 'technical', 'reflective', 'speech'))
);
--> statement-breakpoint
CREATE TABLE "classes_assignments" (
	"id" text PRIMARY KEY NOT NULL,
	"class_id" text NOT NULL,
	"session_id" text,
	"title" text NOT NULL,
	"instructions" text DEFAULT '' NOT NULL,
	"kind" text DEFAULT 'writing' NOT NULL,
	"points" integer,
	"due_at" timestamp with time zone,
	"allow_late" boolean DEFAULT true NOT NULL,
	"allow_resubmit" boolean DEFAULT true NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"published_at" timestamp with time zone,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "classes_assignments_kind_check" CHECK ("classes_assignments"."kind" in ('writing', 'speech', 'reading', 'project', 'reflection')),
	CONSTRAINT "classes_assignments_status_check" CHECK ("classes_assignments"."status" in ('draft', 'published', 'closed')),
	CONSTRAINT "classes_assignments_points_check" CHECK ("classes_assignments"."points" is null or ("classes_assignments"."points" > 0 and "classes_assignments"."points" <= 1000))
);
--> statement-breakpoint
CREATE TABLE "classes_attendance" (
	"id" text PRIMARY KEY NOT NULL,
	"session_id" text NOT NULL,
	"user_id" text NOT NULL,
	"status" text NOT NULL,
	"marked_by" text,
	"marked_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "classes_attendance_status_check" CHECK ("classes_attendance"."status" in ('present', 'late', 'excused', 'absent'))
);
--> statement-breakpoint
CREATE TABLE "classes_classes" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"summary" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"emoji" text DEFAULT 'school' NOT NULL,
	"tone" text DEFAULT 'grape' NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"enrollment" text DEFAULT 'code' NOT NULL,
	"join_code" text NOT NULL,
	"capacity" integer,
	"schedule_note" text DEFAULT '' NOT NULL,
	"location" text DEFAULT '' NOT NULL,
	"online_url" text,
	"course_id" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "classes_classes_status_check" CHECK ("classes_classes"."status" in ('draft', 'active', 'archived')),
	CONSTRAINT "classes_classes_enrollment_check" CHECK ("classes_classes"."enrollment" in ('open', 'code', 'closed')),
	CONSTRAINT "classes_classes_capacity_check" CHECK ("classes_classes"."capacity" is null or "classes_classes"."capacity" > 0)
);
--> statement-breakpoint
CREATE TABLE "classes_materials" (
	"id" text PRIMARY KEY NOT NULL,
	"class_id" text NOT NULL,
	"session_id" text,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"url" text,
	"href" text,
	"body" text DEFAULT '' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "classes_materials_kind_check" CHECK ("classes_materials"."kind" in ('page', 'link', 'course', 'lesson', 'quiz', 'resource')),
	CONSTRAINT "classes_materials_target_check" CHECK (case "classes_materials"."kind" when 'page' then "classes_materials"."url" is null and "classes_materials"."href" is null when 'link' then "classes_materials"."url" is not null and "classes_materials"."href" is null else "classes_materials"."href" is not null and "classes_materials"."url" is null end)
);
--> statement-breakpoint
CREATE TABLE "classes_members" (
	"id" text PRIMARY KEY NOT NULL,
	"class_id" text NOT NULL,
	"user_id" text NOT NULL,
	"role" text NOT NULL,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "classes_members_role_check" CHECK ("classes_members"."role" in ('teacher', 'student'))
);
--> statement-breakpoint
CREATE TABLE "classes_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"class_id" text NOT NULL,
	"title" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"location" text DEFAULT '' NOT NULL,
	"online_url" text,
	"plan" text DEFAULT '' NOT NULL,
	"recap" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'scheduled' NOT NULL,
	"cancel_reason" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "classes_sessions_time_check" CHECK ("classes_sessions"."ends_at" > "classes_sessions"."starts_at"),
	CONSTRAINT "classes_sessions_status_check" CHECK ("classes_sessions"."status" in ('scheduled', 'cancelled'))
);
--> statement-breakpoint
CREATE TABLE "classes_submissions" (
	"id" text PRIMARY KEY NOT NULL,
	"assignment_id" text NOT NULL,
	"user_id" text NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"link_url" text,
	"flags" text[] DEFAULT '{}' NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"attempt" integer DEFAULT 0 NOT NULL,
	"submitted_at" timestamp with time zone,
	"late" boolean DEFAULT false NOT NULL,
	"score" numeric(6, 2),
	"feedback" text DEFAULT '' NOT NULL,
	"graded_by" text,
	"graded_at" timestamp with time zone,
	"returned_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "classes_submissions_status_check" CHECK ("classes_submissions"."status" in ('draft', 'submitted', 'returned')),
	CONSTRAINT "classes_submissions_score_check" CHECK ("classes_submissions"."score" is null or "classes_submissions"."score" >= 0),
	CONSTRAINT "classes_submissions_submitted_check" CHECK ("classes_submissions"."status" = 'draft' or "classes_submissions"."submitted_at" is not null)
);
--> statement-breakpoint
CREATE TABLE "classes_updates" (
	"id" text PRIMARY KEY NOT NULL,
	"class_id" text NOT NULL,
	"author_id" text,
	"body" text NOT NULL,
	"pinned" boolean DEFAULT false NOT NULL,
	"edited_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "events_attendance" (
	"id" text PRIMARY KEY NOT NULL,
	"event_id" text NOT NULL,
	"user_id" text NOT NULL,
	"method" text NOT NULL,
	"checked_in_at" timestamp with time zone DEFAULT now() NOT NULL,
	"marked_by" text,
	CONSTRAINT "events_attendance_method_check" CHECK ("events_attendance"."method" in ('code', 'staff'))
);
--> statement-breakpoint
CREATE TABLE "events_events" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"summary" text DEFAULT '' NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"kind" text DEFAULT 'workshop' NOT NULL,
	"emoji" text DEFAULT 'confetti-ball' NOT NULL,
	"tone" text DEFAULT 'sun' NOT NULL,
	"audience" text DEFAULT 'members' NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"location" text DEFAULT '' NOT NULL,
	"location_public" boolean DEFAULT false NOT NULL,
	"online_url" text,
	"capacity" integer,
	"waitlist" boolean DEFAULT true NOT NULL,
	"registration_closes_at" timestamp with time zone,
	"family_note" text DEFAULT '' NOT NULL,
	"cancel_reason" text,
	"recap" text DEFAULT '' NOT NULL,
	"code" text,
	"check_in_opened_at" timestamp with time zone,
	"check_in_closes_at" timestamp with time zone,
	"reminder_sent_at" timestamp with time zone,
	"published_at" timestamp with time zone,
	"created_by" text,
	"edited_by" text,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "events_events_kind_check" CHECK ("events_events"."kind" in ('workshop', 'talk', 'competition', 'service', 'social', 'field_trip', 'showcase', 'other')),
	CONSTRAINT "events_events_status_check" CHECK ("events_events"."status" in ('draft', 'published', 'cancelled')),
	CONSTRAINT "events_events_audience_check" CHECK ("events_events"."audience" in ('members', 'public')),
	CONSTRAINT "events_events_time_check" CHECK ("events_events"."ends_at" > "events_events"."starts_at"),
	CONSTRAINT "events_events_closes_check" CHECK ("events_events"."registration_closes_at" is null or "events_events"."registration_closes_at" <= "events_events"."starts_at"),
	CONSTRAINT "events_events_capacity_check" CHECK ("events_events"."capacity" is null or "events_events"."capacity" > 0),
	CONSTRAINT "events_events_check_in_check" CHECK (("events_events"."check_in_opened_at" is null) = ("events_events"."check_in_closes_at" is null))
);
--> statement-breakpoint
CREATE TABLE "events_idea_votes" (
	"id" text PRIMARY KEY NOT NULL,
	"idea_id" text NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "events_ideas" (
	"id" text PRIMARY KEY NOT NULL,
	"author_id" text NOT NULL,
	"title" text NOT NULL,
	"details" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"flags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"outcome" text DEFAULT 'open' NOT NULL,
	"staff_note" text,
	"event_id" text,
	"decided_by" text,
	"decided_at" timestamp with time zone,
	"edited_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "events_ideas_status_check" CHECK ("events_ideas"."status" in ('pending', 'published', 'hidden', 'rejected')),
	CONSTRAINT "events_ideas_outcome_check" CHECK ("events_ideas"."outcome" in ('open', 'planned', 'declined'))
);
--> statement-breakpoint
CREATE TABLE "events_registrations" (
	"id" text PRIMARY KEY NOT NULL,
	"event_id" text NOT NULL,
	"user_id" text NOT NULL,
	"status" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "events_registrations_status_check" CHECK ("events_registrations"."status" in ('registered', 'waitlisted', 'cancelled'))
);
--> statement-breakpoint
CREATE TABLE "events_role_signups" (
	"id" text PRIMARY KEY NOT NULL,
	"role_id" text NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "events_roles" (
	"id" text PRIMARY KEY NOT NULL,
	"event_id" text NOT NULL,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"slots" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "events_roles_slots_check" CHECK ("events_roles"."slots" > 0)
);
--> statement-breakpoint
CREATE TABLE "announcements_posts" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"summary" text DEFAULT '' NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"category" text DEFAULT 'news' NOT NULL,
	"audience" text DEFAULT 'members' NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"publish_at" timestamp with time zone,
	"expires_at" timestamp with time zone,
	"pinned" boolean DEFAULT false NOT NULL,
	"needs_ack" boolean DEFAULT false NOT NULL,
	"link_url" text,
	"link_label" text,
	"author_id" text,
	"edited_by" text,
	"notified_at" timestamp with time zone,
	"notified_count" integer,
	"closed_at" timestamp with time zone,
	"confirm_since" timestamp with time zone,
	"edited_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "announcements_posts_category_check" CHECK ("announcements_posts"."category" in ('news', 'reminder', 'deadline', 'celebration', 'safety')),
	CONSTRAINT "announcements_posts_audience_check" CHECK ("announcements_posts"."audience" in ('public', 'members', 'leaders')),
	CONSTRAINT "announcements_posts_status_check" CHECK ("announcements_posts"."status" in ('draft', 'published', 'archived')),
	CONSTRAINT "announcements_posts_published_check" CHECK ("announcements_posts"."status" = 'draft' or "announcements_posts"."publish_at" is not null),
	CONSTRAINT "announcements_posts_dates_check" CHECK ("announcements_posts"."status" = 'draft' or "announcements_posts"."expires_at" is null or "announcements_posts"."expires_at" > "announcements_posts"."publish_at"),
	CONSTRAINT "announcements_posts_link_check" CHECK ("announcements_posts"."link_label" is null or "announcements_posts"."link_url" is not null),
	CONSTRAINT "announcements_posts_version_check" CHECK ("announcements_posts"."version" > 0)
);
--> statement-breakpoint
CREATE TABLE "announcements_reads" (
	"id" text PRIMARY KEY NOT NULL,
	"post_id" text NOT NULL,
	"user_id" text NOT NULL,
	"read_at" timestamp with time zone DEFAULT now() NOT NULL,
	"acknowledged_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "resources_collection_items" (
	"collection_id" text NOT NULL,
	"item_id" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "resources_collection_items_pk" PRIMARY KEY("collection_id","item_id")
);
--> statement-breakpoint
CREATE TABLE "resources_collections" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"emoji" text DEFAULT 'books' NOT NULL,
	"tone" text DEFAULT 'leaf' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"published" boolean DEFAULT false NOT NULL,
	"source" text DEFAULT 'staff' NOT NULL,
	"created_by" text,
	"edited_by" text,
	"edited_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "resources_collections_source_check" CHECK ("resources_collections"."source" in ('content', 'staff'))
);
--> statement-breakpoint
CREATE TABLE "resources_items" (
	"id" text PRIMARY KEY NOT NULL,
	"author_id" text,
	"created_by" text,
	"kind" text NOT NULL,
	"topic" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"audience" text DEFAULT '' NOT NULL,
	"url" text,
	"url_key" text,
	"body" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"flags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"featured" boolean DEFAULT false NOT NULL,
	"featured_at" timestamp with time zone,
	"source" text NOT NULL,
	"seed_key" text,
	"verified_at" text,
	"helpful_count" integer DEFAULT 0 NOT NULL,
	"save_count" integer DEFAULT 0 NOT NULL,
	"published_at" timestamp with time zone,
	"reviewed_by" text,
	"reviewed_at" timestamp with time zone,
	"edited_by" text,
	"edited_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "resources_items_kind_check" CHECK ("resources_items"."kind" in ('article', 'video', 'tool', 'template', 'guide', 'website')),
	CONSTRAINT "resources_items_topic_check" CHECK ("resources_items"."topic" in ('writing', 'speaking', 'civics', 'media', 'service', 'study')),
	CONSTRAINT "resources_items_status_check" CHECK ("resources_items"."status" in ('pending', 'published', 'hidden', 'rejected')),
	CONSTRAINT "resources_items_source_check" CHECK ("resources_items"."source" in ('content', 'staff', 'member')),
	CONSTRAINT "resources_items_format_check" CHECK (("resources_items"."url" is null) = ("resources_items"."body" <> '') and ("resources_items"."url" is null) = ("resources_items"."url_key" is null)),
	CONSTRAINT "resources_items_url_check" CHECK ("resources_items"."url" is null or "resources_items"."url" like 'https://%'),
	CONSTRAINT "resources_items_author_check" CHECK (("resources_items"."source" = 'member') = ("resources_items"."author_id" is not null)),
	CONSTRAINT "resources_items_featured_check" CHECK (not "resources_items"."featured" or "resources_items"."status" = 'published'),
	CONSTRAINT "resources_items_verified_check" CHECK ("resources_items"."verified_at" is null or "resources_items"."verified_at" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
	CONSTRAINT "resources_items_counts_check" CHECK ("resources_items"."helpful_count" >= 0 and "resources_items"."save_count" >= 0)
);
--> statement-breakpoint
CREATE TABLE "resources_marks" (
	"item_id" text NOT NULL,
	"user_id" text NOT NULL,
	"kind" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "resources_marks_pk" PRIMARY KEY("item_id","user_id","kind"),
	CONSTRAINT "resources_marks_kind_check" CHECK ("resources_marks"."kind" in ('save', 'helpful'))
);
--> statement-breakpoint
ALTER TABLE "reports" ADD COLUMN "snapshot" jsonb;--> statement-breakpoint
ALTER TABLE "learn_course_completions" ADD COLUMN "certificate_code" text;--> statement-breakpoint
ALTER TABLE "learn_course_completions" ADD COLUMN "certificate_title" text;--> statement-breakpoint
ALTER TABLE "learn_courses" ADD COLUMN "public_listed" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "learn_notes" ADD CONSTRAINT "learn_notes_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learn_notes" ADD CONSTRAINT "learn_notes_lesson_id_learn_lessons_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."learn_lessons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "writing_drafts" ADD CONSTRAINT "writing_drafts_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "writing_drafts" ADD CONSTRAINT "writing_drafts_prompt_id_writing_prompts_id_fk" FOREIGN KEY ("prompt_id") REFERENCES "public"."writing_prompts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "writing_drafts" ADD CONSTRAINT "writing_drafts_blog_post_id_blog_posts_id_fk" FOREIGN KEY ("blog_post_id") REFERENCES "public"."blog_posts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "writing_reviews" ADD CONSTRAINT "writing_reviews_draft_id_writing_drafts_id_fk" FOREIGN KEY ("draft_id") REFERENCES "public"."writing_drafts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "writing_reviews" ADD CONSTRAINT "writing_reviews_reviewer_id_user_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "writing_versions" ADD CONSTRAINT "writing_versions_draft_id_writing_drafts_id_fk" FOREIGN KEY ("draft_id") REFERENCES "public"."writing_drafts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classes_assignments" ADD CONSTRAINT "classes_assignments_class_id_classes_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes_classes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classes_assignments" ADD CONSTRAINT "classes_assignments_session_id_classes_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."classes_sessions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classes_assignments" ADD CONSTRAINT "classes_assignments_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classes_attendance" ADD CONSTRAINT "classes_attendance_session_id_classes_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."classes_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classes_attendance" ADD CONSTRAINT "classes_attendance_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classes_attendance" ADD CONSTRAINT "classes_attendance_marked_by_user_id_fk" FOREIGN KEY ("marked_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classes_classes" ADD CONSTRAINT "classes_classes_course_id_learn_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."learn_courses"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classes_classes" ADD CONSTRAINT "classes_classes_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classes_materials" ADD CONSTRAINT "classes_materials_class_id_classes_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes_classes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classes_materials" ADD CONSTRAINT "classes_materials_session_id_classes_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."classes_sessions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classes_materials" ADD CONSTRAINT "classes_materials_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classes_members" ADD CONSTRAINT "classes_members_class_id_classes_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes_classes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classes_members" ADD CONSTRAINT "classes_members_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classes_sessions" ADD CONSTRAINT "classes_sessions_class_id_classes_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes_classes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classes_sessions" ADD CONSTRAINT "classes_sessions_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classes_submissions" ADD CONSTRAINT "classes_submissions_assignment_id_classes_assignments_id_fk" FOREIGN KEY ("assignment_id") REFERENCES "public"."classes_assignments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classes_submissions" ADD CONSTRAINT "classes_submissions_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classes_submissions" ADD CONSTRAINT "classes_submissions_graded_by_user_id_fk" FOREIGN KEY ("graded_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classes_updates" ADD CONSTRAINT "classes_updates_class_id_classes_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes_classes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classes_updates" ADD CONSTRAINT "classes_updates_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events_attendance" ADD CONSTRAINT "events_attendance_event_id_events_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events_events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events_attendance" ADD CONSTRAINT "events_attendance_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events_attendance" ADD CONSTRAINT "events_attendance_marked_by_user_id_fk" FOREIGN KEY ("marked_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events_events" ADD CONSTRAINT "events_events_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events_events" ADD CONSTRAINT "events_events_edited_by_user_id_fk" FOREIGN KEY ("edited_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events_idea_votes" ADD CONSTRAINT "events_idea_votes_idea_id_events_ideas_id_fk" FOREIGN KEY ("idea_id") REFERENCES "public"."events_ideas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events_idea_votes" ADD CONSTRAINT "events_idea_votes_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events_ideas" ADD CONSTRAINT "events_ideas_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events_ideas" ADD CONSTRAINT "events_ideas_event_id_events_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events_events"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events_ideas" ADD CONSTRAINT "events_ideas_decided_by_user_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events_registrations" ADD CONSTRAINT "events_registrations_event_id_events_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events_events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events_registrations" ADD CONSTRAINT "events_registrations_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events_role_signups" ADD CONSTRAINT "events_role_signups_role_id_events_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."events_roles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events_role_signups" ADD CONSTRAINT "events_role_signups_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events_roles" ADD CONSTRAINT "events_roles_event_id_events_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events_events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "announcements_posts" ADD CONSTRAINT "announcements_posts_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "announcements_posts" ADD CONSTRAINT "announcements_posts_edited_by_user_id_fk" FOREIGN KEY ("edited_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "announcements_reads" ADD CONSTRAINT "announcements_reads_post_id_announcements_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."announcements_posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "announcements_reads" ADD CONSTRAINT "announcements_reads_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resources_collection_items" ADD CONSTRAINT "resources_collection_items_collection_id_resources_collections_id_fk" FOREIGN KEY ("collection_id") REFERENCES "public"."resources_collections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resources_collection_items" ADD CONSTRAINT "resources_collection_items_item_id_resources_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."resources_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resources_collections" ADD CONSTRAINT "resources_collections_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resources_collections" ADD CONSTRAINT "resources_collections_edited_by_user_id_fk" FOREIGN KEY ("edited_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resources_items" ADD CONSTRAINT "resources_items_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resources_items" ADD CONSTRAINT "resources_items_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resources_items" ADD CONSTRAINT "resources_items_reviewed_by_user_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resources_items" ADD CONSTRAINT "resources_items_edited_by_user_id_fk" FOREIGN KEY ("edited_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resources_marks" ADD CONSTRAINT "resources_marks_item_id_resources_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."resources_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resources_marks" ADD CONSTRAINT "resources_marks_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "learn_notes_user_lesson_unique" ON "learn_notes" USING btree ("user_id","lesson_id");--> statement-breakpoint
CREATE INDEX "learn_notes_lesson_idx" ON "learn_notes" USING btree ("lesson_id");--> statement-breakpoint
CREATE INDEX "writing_drafts_author_updated_idx" ON "writing_drafts" USING btree ("author_id","updated_at");--> statement-breakpoint
CREATE INDEX "writing_drafts_sharing_idx" ON "writing_drafts" USING btree ("stage","share_status","shared_at");--> statement-breakpoint
CREATE INDEX "writing_drafts_prompt_idx" ON "writing_drafts" USING btree ("prompt_id");--> statement-breakpoint
CREATE INDEX "writing_drafts_blog_post_idx" ON "writing_drafts" USING btree ("blog_post_id");--> statement-breakpoint
CREATE INDEX "writing_prompts_active_position_idx" ON "writing_prompts" USING btree ("active","position");--> statement-breakpoint
CREATE UNIQUE INDEX "writing_reviews_draft_version_reviewer_unique" ON "writing_reviews" USING btree ("draft_id","version","reviewer_id");--> statement-breakpoint
CREATE INDEX "writing_reviews_reviewer_idx" ON "writing_reviews" USING btree ("reviewer_id","created_at");--> statement-breakpoint
CREATE INDEX "writing_reviews_status_created_idx" ON "writing_reviews" USING btree ("status","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "writing_versions_draft_number_unique" ON "writing_versions" USING btree ("draft_id","number");--> statement-breakpoint
CREATE INDEX "classes_assignments_class_due_idx" ON "classes_assignments" USING btree ("class_id","due_at");--> statement-breakpoint
CREATE INDEX "classes_assignments_due_idx" ON "classes_assignments" USING btree ("due_at");--> statement-breakpoint
CREATE INDEX "classes_assignments_session_idx" ON "classes_assignments" USING btree ("session_id");--> statement-breakpoint
CREATE UNIQUE INDEX "classes_attendance_session_user_unique" ON "classes_attendance" USING btree ("session_id","user_id");--> statement-breakpoint
CREATE INDEX "classes_attendance_user_idx" ON "classes_attendance" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "classes_classes_join_code_unique" ON "classes_classes" USING btree ("join_code");--> statement-breakpoint
CREATE INDEX "classes_classes_status_idx" ON "classes_classes" USING btree ("status");--> statement-breakpoint
CREATE INDEX "classes_classes_course_idx" ON "classes_classes" USING btree ("course_id");--> statement-breakpoint
CREATE INDEX "classes_materials_class_position_idx" ON "classes_materials" USING btree ("class_id","position");--> statement-breakpoint
CREATE INDEX "classes_materials_session_idx" ON "classes_materials" USING btree ("session_id");--> statement-breakpoint
CREATE UNIQUE INDEX "classes_members_class_user_unique" ON "classes_members" USING btree ("class_id","user_id");--> statement-breakpoint
CREATE INDEX "classes_members_user_idx" ON "classes_members" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "classes_sessions_class_starts_idx" ON "classes_sessions" USING btree ("class_id","starts_at");--> statement-breakpoint
CREATE INDEX "classes_sessions_starts_idx" ON "classes_sessions" USING btree ("starts_at");--> statement-breakpoint
CREATE UNIQUE INDEX "classes_submissions_assignment_user_unique" ON "classes_submissions" USING btree ("assignment_id","user_id");--> statement-breakpoint
CREATE INDEX "classes_submissions_user_status_idx" ON "classes_submissions" USING btree ("user_id","status");--> statement-breakpoint
CREATE INDEX "classes_submissions_assignment_status_idx" ON "classes_submissions" USING btree ("assignment_id","status");--> statement-breakpoint
CREATE INDEX "classes_updates_class_created_idx" ON "classes_updates" USING btree ("class_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "events_attendance_event_user_unique" ON "events_attendance" USING btree ("event_id","user_id");--> statement-breakpoint
CREATE INDEX "events_attendance_user_idx" ON "events_attendance" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "events_events_slug_unique" ON "events_events" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "events_events_status_starts_idx" ON "events_events" USING btree ("status","starts_at");--> statement-breakpoint
CREATE INDEX "events_events_code_idx" ON "events_events" USING btree ("code");--> statement-breakpoint
CREATE UNIQUE INDEX "events_idea_votes_idea_user_unique" ON "events_idea_votes" USING btree ("idea_id","user_id");--> statement-breakpoint
CREATE INDEX "events_idea_votes_user_idx" ON "events_idea_votes" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "events_ideas_status_created_idx" ON "events_ideas" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "events_ideas_author_idx" ON "events_ideas" USING btree ("author_id");--> statement-breakpoint
CREATE INDEX "events_ideas_event_idx" ON "events_ideas" USING btree ("event_id");--> statement-breakpoint
CREATE UNIQUE INDEX "events_registrations_event_user_unique" ON "events_registrations" USING btree ("event_id","user_id");--> statement-breakpoint
CREATE INDEX "events_registrations_event_line_idx" ON "events_registrations" USING btree ("event_id","status","created_at");--> statement-breakpoint
CREATE INDEX "events_registrations_user_idx" ON "events_registrations" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "events_role_signups_role_user_unique" ON "events_role_signups" USING btree ("role_id","user_id");--> statement-breakpoint
CREATE INDEX "events_role_signups_user_idx" ON "events_role_signups" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "events_roles_event_idx" ON "events_roles" USING btree ("event_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "announcements_posts_slug_unique" ON "announcements_posts" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "announcements_posts_live_idx" ON "announcements_posts" USING btree ("status","publish_at");--> statement-breakpoint
CREATE INDEX "announcements_posts_author_idx" ON "announcements_posts" USING btree ("author_id");--> statement-breakpoint
CREATE INDEX "announcements_posts_edited_by_idx" ON "announcements_posts" USING btree ("edited_by");--> statement-breakpoint
CREATE UNIQUE INDEX "announcements_reads_post_user_unique" ON "announcements_reads" USING btree ("post_id","user_id");--> statement-breakpoint
CREATE INDEX "announcements_reads_user_idx" ON "announcements_reads" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "resources_collection_items_item_idx" ON "resources_collection_items" USING btree ("item_id");--> statement-breakpoint
CREATE UNIQUE INDEX "resources_collections_slug_unique" ON "resources_collections" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "resources_collections_position_idx" ON "resources_collections" USING btree ("published","position");--> statement-breakpoint
CREATE UNIQUE INDEX "resources_items_url_key_unique" ON "resources_items" USING btree ("url_key");--> statement-breakpoint
CREATE UNIQUE INDEX "resources_items_seed_key_unique" ON "resources_items" USING btree ("seed_key");--> statement-breakpoint
CREATE INDEX "resources_items_status_published_idx" ON "resources_items" USING btree ("status","published_at");--> statement-breakpoint
CREATE INDEX "resources_items_status_topic_idx" ON "resources_items" USING btree ("status","topic");--> statement-breakpoint
CREATE INDEX "resources_items_author_idx" ON "resources_items" USING btree ("author_id");--> statement-breakpoint
CREATE INDEX "resources_items_created_by_idx" ON "resources_items" USING btree ("created_by");--> statement-breakpoint
CREATE INDEX "resources_marks_user_kind_idx" ON "resources_marks" USING btree ("user_id","kind","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "learn_course_completions_certificate_code_unique" ON "learn_course_completions" USING btree ("certificate_code");--> statement-breakpoint
-- The club's own courses were written for the public catalog. Later courses are public only when the advisor says so, and
-- so are courses someone other than an advisor has changed since: nobody has read those changes for the public website.
UPDATE "learn_courses" SET "public_listed" = true
WHERE "seed_key" IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM "audit_log" a LEFT JOIN "user" u ON u."id" = a."actor_id"
  WHERE a."action" LIKE 'learn.%' AND "learn_courses"."id" IN (a."target_id", a."meta"->>'courseId') AND u."role" IS DISTINCT FROM 'admin'
);
