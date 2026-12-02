CREATE TYPE "public"."jenis_ulang" AS ENUM('belum_beres', 'otomatis');--> statement-breakpoint
ALTER TABLE "aduan" ADD COLUMN "jenis_ulang" "jenis_ulang";--> statement-breakpoint
UPDATE "aduan" SET "jenis_ulang" = 'belum_beres' WHERE "aduan_asal_id" IS NOT NULL AND "jenis_ulang" IS NULL;--> statement-breakpoint
ALTER TABLE "aduan" ADD CONSTRAINT "aduan_jenis_ulang_asal" CHECK (("aduan"."jenis_ulang" is null) = ("aduan"."aduan_asal_id" is null));