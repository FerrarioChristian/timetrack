ALTER TABLE "activity_sessions" ALTER COLUMN "activity_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "activity_sessions" ADD COLUMN "plan_item_id" uuid;--> statement-breakpoint
ALTER TABLE "daily_plan_items" ADD COLUMN "category_id" uuid;--> statement-breakpoint
ALTER TABLE "activity_sessions" ADD CONSTRAINT "activity_sessions_plan_item_id_daily_plan_items_id_fk" FOREIGN KEY ("plan_item_id") REFERENCES "public"."daily_plan_items"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_plan_items" ADD CONSTRAINT "daily_plan_items_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "activity_sessions_active_plan_item_uidx" ON "activity_sessions" USING btree ("plan_item_id") WHERE "activity_sessions"."end_at" IS NULL AND "activity_sessions"."plan_item_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "activity_sessions_plan_item_id_idx" ON "activity_sessions" USING btree ("plan_item_id");