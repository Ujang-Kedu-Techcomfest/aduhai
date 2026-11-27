ALTER TABLE "perpanjangan" ADD COLUMN "dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "sengketa" ADD COLUMN "dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE INDEX "bukti_aduan_id_idx" ON "bukti" USING btree ("aduan_id");--> statement-breakpoint
CREATE INDEX "laporan_aduan_id_idx" ON "laporan" USING btree ("aduan_id");--> statement-breakpoint
CREATE INDEX "notifikasi_penerima_id_idx" ON "notifikasi" USING btree ("penerima_id");--> statement-breakpoint
CREATE INDEX "perpanjangan_aduan_id_idx" ON "perpanjangan" USING btree ("aduan_id");--> statement-breakpoint
CREATE INDEX "riwayat_status_aduan_id_idx" ON "riwayat_status" USING btree ("aduan_id");--> statement-breakpoint
CREATE INDEX "sengketa_aduan_id_idx" ON "sengketa" USING btree ("aduan_id");--> statement-breakpoint
CREATE INDEX "tanggapan_aduan_id_idx" ON "tanggapan" USING btree ("aduan_id");