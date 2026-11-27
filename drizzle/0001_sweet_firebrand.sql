CREATE TABLE "routine_group_memberships" (
	"routine_id" uuid NOT NULL,
	"group_id" uuid NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "routine_group_memberships_routine_id_group_id_pk" PRIMARY KEY("routine_id","group_id")
);
--> statement-breakpoint
ALTER TABLE "routines" DROP CONSTRAINT "routines_group_id_routine_groups_id_fk";
--> statement-breakpoint
DROP INDEX "routines_user_group_idx";--> statement-breakpoint
ALTER TABLE "routine_group_memberships" ADD CONSTRAINT "routine_group_memberships_routine_id_routines_id_fk" FOREIGN KEY ("routine_id") REFERENCES "public"."routines"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "routine_group_memberships" ADD CONSTRAINT "routine_group_memberships_group_id_routine_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."routine_groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "routine_group_memberships_group_idx" ON "routine_group_memberships" USING btree ("group_id","sort_order");--> statement-breakpoint
CREATE INDEX "routines_user_archived_idx" ON "routines" USING btree ("user_id","archived_at");--> statement-breakpoint
INSERT INTO "routine_group_memberships" ("routine_id", "group_id", "sort_order")
SELECT "id", "group_id", 0 FROM "routines" WHERE "group_id" IS NOT NULL
ON CONFLICT DO NOTHING;--> statement-breakpoint
ALTER TABLE "routines" DROP COLUMN "group_id";