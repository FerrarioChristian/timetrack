CREATE TYPE "public"."daily_plan_type" AS ENUM('WORK_TARGET', 'EVENT', 'PERSONAL');--> statement-breakpoint
CREATE TYPE "public"."focus_level" AS ENUM('LOW', 'MEDIUM', 'HIGH');--> statement-breakpoint
CREATE TYPE "public"."goal_period" AS ENUM('WEEKLY', 'MONTHLY');--> statement-breakpoint
CREATE TYPE "public"."goal_type" AS ENUM('TARGET', 'LIMIT');--> statement-breakpoint
CREATE TYPE "public"."recurrence_type" AS ENUM('DAYS_INTERVAL', 'WEEKLY_DAYS');--> statement-breakpoint
CREATE TYPE "public"."time_slot" AS ENUM('MORNING', 'AFTERNOON', 'EVENING', 'FLEXIBLE');--> statement-breakpoint
CREATE TYPE "public"."todo_status" AS ENUM('OPEN', 'IN_PROGRESS', 'DONE');--> statement-breakpoint
CREATE TABLE "activities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"category_id" uuid,
	"name" text NOT NULL,
	"description" text,
	"focus_level" "focus_level" DEFAULT 'HIGH' NOT NULL,
	"default_estimated_minutes" integer,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "activities_default_est_positive_chk" CHECK ("activities"."default_estimated_minutes" IS NULL OR "activities"."default_estimated_minutes" > 0)
);
--> statement-breakpoint
CREATE TABLE "activity_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"activity_id" uuid NOT NULL,
	"todo_id" uuid,
	"start_at" timestamp with time zone NOT NULL,
	"end_at" timestamp with time zone,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "activity_sessions_valid_range_chk" CHECK ("activity_sessions"."end_at" IS NULL OR "activity_sessions"."end_at" >= "activity_sessions"."start_at")
);
--> statement-breakpoint
CREATE TABLE "activity_todos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"activity_id" uuid NOT NULL,
	"title" text NOT NULL,
	"notes" text,
	"status" "todo_status" DEFAULT 'OPEN' NOT NULL,
	"estimated_minutes" integer,
	"planned_date" date,
	"time_slot" time_slot DEFAULT 'FLEXIBLE' NOT NULL,
	"preferred_time" text,
	"focus_level_override" "focus_level",
	"sort_order" integer DEFAULT 0 NOT NULL,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "activity_todos_estimated_positive_chk" CHECK ("activity_todos"."estimated_minutes" IS NULL OR "activity_todos"."estimated_minutes" > 0)
);
--> statement-breakpoint
CREATE TABLE "auth_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"color" text DEFAULT 'blue' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "daily_plan_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"activity_id" uuid,
	"date" date NOT NULL,
	"title" text NOT NULL,
	"item_type" "daily_plan_type" DEFAULT 'EVENT' NOT NULL,
	"planned_minutes" integer,
	"start_time" text,
	"completed" boolean DEFAULT false NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "daily_plan_items_planned_positive_chk" CHECK ("daily_plan_items"."planned_minutes" IS NULL OR "daily_plan_items"."planned_minutes" > 0)
);
--> statement-breakpoint
CREATE TABLE "goals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"category_id" uuid,
	"activity_id" uuid,
	"period" "goal_period" NOT NULL,
	"goal_type" "goal_type" DEFAULT 'TARGET' NOT NULL,
	"target_minutes" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "goals_target_positive_chk" CHECK ("goals"."target_minutes" > 0),
	CONSTRAINT "goals_single_scope_chk" CHECK (NOT ("goals"."category_id" IS NOT NULL AND "goals"."activity_id" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "routine_checklist_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"routine_id" uuid NOT NULL,
	"label" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "routine_completions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"routine_id" uuid NOT NULL,
	"completed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_date" date NOT NULL,
	"actual_duration_seconds" integer,
	"on_time" boolean DEFAULT true NOT NULL,
	"notes" text,
	"linked_activity_session_id" uuid
);
--> statement-breakpoint
CREATE TABLE "routine_groups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"category_id" uuid,
	"name" text NOT NULL,
	"description" text,
	"default_time_slot" time_slot DEFAULT 'FLEXIBLE' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "routines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"group_id" uuid NOT NULL,
	"category_id" uuid,
	"activity_id" uuid,
	"name" text NOT NULL,
	"description" text,
	"focus_level" "focus_level" DEFAULT 'LOW' NOT NULL,
	"time_slot" time_slot DEFAULT 'FLEXIBLE' NOT NULL,
	"preferred_time" text,
	"estimated_minutes" integer DEFAULT 5 NOT NULL,
	"recurrence_type" "recurrence_type" DEFAULT 'DAYS_INTERVAL' NOT NULL,
	"frequency_days" integer,
	"target_days_of_week" smallint[],
	"last_completed_at" timestamp with time zone,
	"last_completed_date" date,
	"postponed_until" date,
	"skipped_until" date,
	"pulled_to_date" date,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "routines_estimated_positive_chk" CHECK ("routines"."estimated_minutes" > 0),
	CONSTRAINT "routines_frequency_positive_chk" CHECK ("routines"."frequency_days" IS NULL OR "routines"."frequency_days" > 0)
);
--> statement-breakpoint
CREATE TABLE "sleep_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"date" date NOT NULL,
	"bed_at" timestamp with time zone,
	"wake_at" timestamp with time zone,
	"duration_minutes" integer NOT NULL,
	"quality" smallint,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sleep_logs_duration_range_chk" CHECK ("sleep_logs"."duration_minutes" > 0 AND "sleep_logs"."duration_minutes" <= 1440),
	CONSTRAINT "sleep_logs_quality_range_chk" CHECK ("sleep_logs"."quality" IS NULL OR ("sleep_logs"."quality" >= 1 AND "sleep_logs"."quality" <= 5))
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"username" text NOT NULL,
	"password_hash" text NOT NULL,
	"timezone" text DEFAULT 'Europe/Rome' NOT NULL,
	"wake_time" text DEFAULT '08:00' NOT NULL,
	"bed_time" text DEFAULT '23:30' NOT NULL,
	"sleep_target_minutes" integer DEFAULT 480 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_username_unique" UNIQUE("username"),
	CONSTRAINT "users_sleep_target_range_chk" CHECK ("users"."sleep_target_minutes" >= 180 AND "users"."sleep_target_minutes" <= 960)
);
--> statement-breakpoint
ALTER TABLE "activities" ADD CONSTRAINT "activities_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activities" ADD CONSTRAINT "activities_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_sessions" ADD CONSTRAINT "activity_sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_sessions" ADD CONSTRAINT "activity_sessions_activity_id_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."activities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_sessions" ADD CONSTRAINT "activity_sessions_todo_id_activity_todos_id_fk" FOREIGN KEY ("todo_id") REFERENCES "public"."activity_todos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_todos" ADD CONSTRAINT "activity_todos_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_todos" ADD CONSTRAINT "activity_todos_activity_id_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."activities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auth_sessions" ADD CONSTRAINT "auth_sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "categories" ADD CONSTRAINT "categories_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_plan_items" ADD CONSTRAINT "daily_plan_items_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_plan_items" ADD CONSTRAINT "daily_plan_items_activity_id_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."activities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goals" ADD CONSTRAINT "goals_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goals" ADD CONSTRAINT "goals_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goals" ADD CONSTRAINT "goals_activity_id_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."activities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "routine_checklist_items" ADD CONSTRAINT "routine_checklist_items_routine_id_routines_id_fk" FOREIGN KEY ("routine_id") REFERENCES "public"."routines"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "routine_completions" ADD CONSTRAINT "routine_completions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "routine_completions" ADD CONSTRAINT "routine_completions_routine_id_routines_id_fk" FOREIGN KEY ("routine_id") REFERENCES "public"."routines"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "routine_completions" ADD CONSTRAINT "routine_completions_linked_activity_session_id_activity_sessions_id_fk" FOREIGN KEY ("linked_activity_session_id") REFERENCES "public"."activity_sessions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "routine_groups" ADD CONSTRAINT "routine_groups_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "routine_groups" ADD CONSTRAINT "routine_groups_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "routines" ADD CONSTRAINT "routines_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "routines" ADD CONSTRAINT "routines_group_id_routine_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."routine_groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "routines" ADD CONSTRAINT "routines_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "routines" ADD CONSTRAINT "routines_activity_id_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."activities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sleep_logs" ADD CONSTRAINT "sleep_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "activities_user_archived_idx" ON "activities" USING btree ("user_id","archived_at");--> statement-breakpoint
CREATE INDEX "activities_category_id_idx" ON "activities" USING btree ("category_id");--> statement-breakpoint
CREATE UNIQUE INDEX "activity_sessions_active_activity_uidx" ON "activity_sessions" USING btree ("activity_id") WHERE "activity_sessions"."end_at" IS NULL;--> statement-breakpoint
CREATE INDEX "activity_sessions_user_start_idx" ON "activity_sessions" USING btree ("user_id","start_at");--> statement-breakpoint
CREATE INDEX "activity_sessions_activity_start_idx" ON "activity_sessions" USING btree ("activity_id","start_at");--> statement-breakpoint
CREATE INDEX "activity_sessions_todo_id_idx" ON "activity_sessions" USING btree ("todo_id");--> statement-breakpoint
CREATE INDEX "activity_todos_user_planned_idx" ON "activity_todos" USING btree ("user_id","planned_date");--> statement-breakpoint
CREATE INDEX "activity_todos_activity_status_idx" ON "activity_todos" USING btree ("activity_id","status","sort_order");--> statement-breakpoint
CREATE INDEX "auth_sessions_user_id_idx" ON "auth_sessions" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "categories_user_name_uidx" ON "categories" USING btree ("user_id","name");--> statement-breakpoint
CREATE INDEX "categories_user_id_idx" ON "categories" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "daily_plan_items_user_date_order_idx" ON "daily_plan_items" USING btree ("user_id","date","sort_order");--> statement-breakpoint
CREATE INDEX "goals_user_id_idx" ON "goals" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "routine_checklist_routine_order_idx" ON "routine_checklist_items" USING btree ("routine_id","sort_order");--> statement-breakpoint
CREATE INDEX "routine_completions_user_date_idx" ON "routine_completions" USING btree ("user_id","completed_date");--> statement-breakpoint
CREATE INDEX "routine_completions_routine_completed_idx" ON "routine_completions" USING btree ("routine_id","completed_at");--> statement-breakpoint
CREATE UNIQUE INDEX "routine_groups_user_name_uidx" ON "routine_groups" USING btree ("user_id","name");--> statement-breakpoint
CREATE INDEX "routine_groups_user_order_idx" ON "routine_groups" USING btree ("user_id","sort_order");--> statement-breakpoint
CREATE INDEX "routines_user_group_idx" ON "routines" USING btree ("user_id","group_id");--> statement-breakpoint
CREATE UNIQUE INDEX "sleep_logs_user_date_uidx" ON "sleep_logs" USING btree ("user_id","date");--> statement-breakpoint
CREATE INDEX "sleep_logs_user_date_idx" ON "sleep_logs" USING btree ("user_id","date");