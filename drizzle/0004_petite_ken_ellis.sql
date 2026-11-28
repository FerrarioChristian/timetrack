CREATE TYPE "public"."routine_timer_mode" AS ENUM('stopwatch', 'countdown');--> statement-breakpoint
CREATE TABLE "active_routine_timers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"routine_id" uuid NOT NULL,
	"mode" "routine_timer_mode" DEFAULT 'stopwatch' NOT NULL,
	"target_seconds" integer NOT NULL,
	"accumulated_seconds" integer DEFAULT 0 NOT NULL,
	"segment_started_at" timestamp with time zone,
	"checked_item_ids" text[] DEFAULT '{}'::text[] NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "active_routine_timers_target_positive_chk" CHECK ("active_routine_timers"."target_seconds" > 0),
	CONSTRAINT "active_routine_timers_accum_nonneg_chk" CHECK ("active_routine_timers"."accumulated_seconds" >= 0)
);
--> statement-breakpoint
ALTER TABLE "activity_sessions" ADD COLUMN "pomodoro_duration_minutes" integer;--> statement-breakpoint
ALTER TABLE "activity_sessions" ADD COLUMN "pomodoro_end_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "active_routine_timers" ADD CONSTRAINT "active_routine_timers_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "active_routine_timers" ADD CONSTRAINT "active_routine_timers_routine_id_routines_id_fk" FOREIGN KEY ("routine_id") REFERENCES "public"."routines"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "active_routine_timers_routine_uidx" ON "active_routine_timers" USING btree ("routine_id");--> statement-breakpoint
CREATE INDEX "active_routine_timers_user_idx" ON "active_routine_timers" USING btree ("user_id","created_at");