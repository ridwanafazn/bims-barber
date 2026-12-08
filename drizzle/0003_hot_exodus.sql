CREATE TABLE "schedule_block" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"barber_id" uuid,
	"start_at" timestamp with time zone NOT NULL,
	"end_at" timestamp with time zone NOT NULL,
	"reason" text,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "customer" ADD COLUMN "notes" text;--> statement-breakpoint
ALTER TABLE "service" ADD COLUMN "promo_days" integer[];--> statement-breakpoint
ALTER TABLE "service" ADD COLUMN "promo_start_time" time;--> statement-breakpoint
ALTER TABLE "service" ADD COLUMN "promo_end_time" time;--> statement-breakpoint
ALTER TABLE "schedule_block" ADD CONSTRAINT "schedule_block_barber_id_barber_id_fk" FOREIGN KEY ("barber_id") REFERENCES "public"."barber"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "schedule_block" ADD CONSTRAINT "schedule_block_created_by_admin_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."admin_user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "schedule_block_range_idx" ON "schedule_block" USING btree ("start_at","end_at");--> statement-breakpoint
CREATE INDEX "schedule_block_barber_idx" ON "schedule_block" USING btree ("barber_id","start_at");