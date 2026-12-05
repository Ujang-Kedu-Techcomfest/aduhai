ALTER TABLE "notifikasi" ADD COLUMN "kategori" text;--> statement-breakpoint
ALTER TABLE "notifikasi" ADD COLUMN "kunci" text;--> statement-breakpoint
CREATE INDEX "notifikasi_penerima_dibaca_waktu_idx" ON "notifikasi" USING btree ("penerima_id","dibaca","dibuat_pada" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX "notifikasi_penerima_kunci_uq" ON "notifikasi" USING btree ("penerima_id","kunci") WHERE "notifikasi"."kunci" is not null;