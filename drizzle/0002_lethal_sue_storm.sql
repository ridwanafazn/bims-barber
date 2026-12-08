ALTER TABLE "admin_user" ALTER COLUMN "role" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "admin_user" ALTER COLUMN "role" SET DEFAULT 'admin'::text;--> statement-breakpoint
DROP TYPE "public"."admin_role";--> statement-breakpoint
CREATE TYPE "public"."admin_role" AS ENUM('owner', 'cashier', 'barber', 'admin');--> statement-breakpoint
ALTER TABLE "admin_user" ALTER COLUMN "role" SET DEFAULT 'admin'::"public"."admin_role";--> statement-breakpoint
ALTER TABLE "admin_user" ALTER COLUMN "role" SET DATA TYPE "public"."admin_role" USING "role"::"public"."admin_role";--> statement-breakpoint
ALTER TABLE "admin_user" ALTER COLUMN "email" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "admin_user" ADD COLUMN "username" text;--> statement-breakpoint
ALTER TABLE "admin_user" ADD COLUMN "name" text;--> statement-breakpoint
ALTER TABLE "admin_user" ADD COLUMN "phone" text;--> statement-breakpoint
ALTER TABLE "admin_user" ADD COLUMN "barber_id" uuid;--> statement-breakpoint
ALTER TABLE "admin_user" ADD COLUMN "totp_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "admin_user" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "audit_log" ADD COLUMN "actor_role" text;--> statement-breakpoint
ALTER TABLE "audit_log" ADD COLUMN "actor_label" text;--> statement-breakpoint
ALTER TABLE "customer" ADD COLUMN "password_hash" text;--> statement-breakpoint
ALTER TABLE "customer" ADD COLUMN "last_login_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "admin_user" ADD CONSTRAINT "admin_user_barber_id_barber_id_fk" FOREIGN KEY ("barber_id") REFERENCES "public"."barber"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "admin_user_username_key" ON "admin_user" USING btree ("username");--> statement-breakpoint
CREATE UNIQUE INDEX "admin_user_phone_key" ON "admin_user" USING btree ("phone");--> statement-breakpoint
CREATE INDEX "admin_user_barber_idx" ON "admin_user" USING btree ("barber_id");--> statement-breakpoint
CREATE INDEX "admin_user_role_idx" ON "admin_user" USING btree ("role","active");--> statement-breakpoint
UPDATE "admin_user" SET "role" = 'owner' WHERE "role" = 'admin';