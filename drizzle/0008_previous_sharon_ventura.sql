ALTER TABLE "activity_todos" ADD COLUMN "allow_overlap" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "daily_plan_items" ADD COLUMN "allow_overlap" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "routines" ADD COLUMN "allow_overlap" boolean DEFAULT false NOT NULL;