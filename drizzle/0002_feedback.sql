CREATE TABLE "feedback_items" (
	"id" text PRIMARY KEY NOT NULL,
	"number" integer GENERATED ALWAYS AS IDENTITY (sequence name "feedback_items_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"author_id" text NOT NULL,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"status" text DEFAULT 'new' NOT NULL,
	"page_path" text,
	"context" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"flags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"member_activity_at" timestamp with time zone DEFAULT now() NOT NULL,
	"team_reply_at" timestamp with time zone,
	"last_activity_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "feedback_items_kind_check" CHECK ("feedback_items"."kind" in ('bug', 'idea', 'content', 'other')),
	CONSTRAINT "feedback_items_status_check" CHECK ("feedback_items"."status" in ('new', 'acknowledged', 'planned', 'in_progress', 'done', 'declined'))
);
--> statement-breakpoint
CREATE TABLE "feedback_replies" (
	"id" text PRIMARY KEY NOT NULL,
	"item_id" text NOT NULL,
	"author_id" text,
	"author_kind" text NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"internal" boolean DEFAULT false NOT NULL,
	"status_to" text,
	"flags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"hidden_at" timestamp with time zone,
	"hidden_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "feedback_replies_author_kind_check" CHECK ("feedback_replies"."author_kind" in ('member', 'staff', 'agent')),
	CONSTRAINT "feedback_replies_author_check" CHECK (("feedback_replies"."author_kind" = 'agent') = ("feedback_replies"."author_id" is null)),
	CONSTRAINT "feedback_replies_internal_check" CHECK (not ("feedback_replies"."internal" and "feedback_replies"."author_kind" = 'member')),
	CONSTRAINT "feedback_replies_content_check" CHECK (length("feedback_replies"."body") > 0 or "feedback_replies"."status_to" is not null),
	CONSTRAINT "feedback_replies_status_check" CHECK ("feedback_replies"."status_to" is null or "feedback_replies"."status_to" in ('new', 'acknowledged', 'planned', 'in_progress', 'done', 'declined'))
);
--> statement-breakpoint
CREATE TABLE "feedback_update_items" (
	"update_id" text NOT NULL,
	"item_id" text NOT NULL,
	"notified_at" timestamp with time zone,
	CONSTRAINT "feedback_update_items_pk" PRIMARY KEY("update_id","item_id")
);
--> statement-breakpoint
CREATE TABLE "feedback_updates" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"kind" text DEFAULT 'improved' NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"author_kind" text NOT NULL,
	"created_by" text,
	"published_by" text,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "feedback_updates_kind_check" CHECK ("feedback_updates"."kind" in ('new', 'improved', 'fixed')),
	CONSTRAINT "feedback_updates_status_check" CHECK ("feedback_updates"."status" in ('draft', 'published')),
	CONSTRAINT "feedback_updates_author_kind_check" CHECK ("feedback_updates"."author_kind" in ('staff', 'agent')),
	CONSTRAINT "feedback_updates_published_check" CHECK (("feedback_updates"."status" = 'published') = ("feedback_updates"."published_at" is not null))
);
--> statement-breakpoint
ALTER TABLE "feedback_items" ADD CONSTRAINT "feedback_items_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback_replies" ADD CONSTRAINT "feedback_replies_item_id_feedback_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."feedback_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback_replies" ADD CONSTRAINT "feedback_replies_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback_replies" ADD CONSTRAINT "feedback_replies_hidden_by_user_id_fk" FOREIGN KEY ("hidden_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback_update_items" ADD CONSTRAINT "feedback_update_items_update_id_feedback_updates_id_fk" FOREIGN KEY ("update_id") REFERENCES "public"."feedback_updates"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback_update_items" ADD CONSTRAINT "feedback_update_items_item_id_feedback_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."feedback_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback_updates" ADD CONSTRAINT "feedback_updates_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback_updates" ADD CONSTRAINT "feedback_updates_published_by_user_id_fk" FOREIGN KEY ("published_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "feedback_items_number_unique" ON "feedback_items" USING btree ("number");--> statement-breakpoint
CREATE INDEX "feedback_items_author_activity_idx" ON "feedback_items" USING btree ("author_id","last_activity_at");--> statement-breakpoint
CREATE INDEX "feedback_items_status_activity_idx" ON "feedback_items" USING btree ("status","last_activity_at");--> statement-breakpoint
CREATE INDEX "feedback_replies_item_created_idx" ON "feedback_replies" USING btree ("item_id","created_at");--> statement-breakpoint
CREATE INDEX "feedback_replies_author_idx" ON "feedback_replies" USING btree ("author_id");--> statement-breakpoint
CREATE INDEX "feedback_update_items_item_idx" ON "feedback_update_items" USING btree ("item_id");--> statement-breakpoint
CREATE INDEX "feedback_updates_status_published_idx" ON "feedback_updates" USING btree ("status","published_at");