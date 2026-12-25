ALTER TABLE "practice_quizzes" DROP CONSTRAINT "practice_quizzes_created_by_user_id_fk";
--> statement-breakpoint
ALTER TABLE "practice_quizzes" ALTER COLUMN "created_by" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "practice_quizzes" ADD CONSTRAINT "practice_quizzes_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;