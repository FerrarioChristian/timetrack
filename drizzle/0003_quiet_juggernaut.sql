ALTER TABLE "activities" ADD COLUMN "is_favorite" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "routine_groups" ADD COLUMN "preferred_time" text;