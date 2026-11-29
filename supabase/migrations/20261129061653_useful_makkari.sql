ALTER TABLE "cek_kemiripan" ADD COLUMN "batch_id" uuid NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "opd_kota_singkatan_lower_idx" ON "opd" USING btree ("kabupaten_kota_id",lower("singkatan"));
