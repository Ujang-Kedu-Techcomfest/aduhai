ALTER TABLE "laporan" ALTER COLUMN "foto_path" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "pengaturan" ADD COLUMN "batas_foto_ulang_hari" integer DEFAULT 3 NOT NULL;--> statement-breakpoint
ALTER TABLE "sengketa" ADD COLUMN "bukti_id" uuid;--> statement-breakpoint
ALTER TABLE "sengketa" ADD COLUMN "diputuskan_oleh" uuid;--> statement-breakpoint
ALTER TABLE "sengketa" ADD COLUMN "diputuskan_pada" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "tanggapan" ADD COLUMN "laporan_id" uuid;--> statement-breakpoint
ALTER TABLE "sengketa" ADD CONSTRAINT "sengketa_bukti_id_bukti_id_fk" FOREIGN KEY ("bukti_id") REFERENCES "public"."bukti"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sengketa" ADD CONSTRAINT "sengketa_diputuskan_oleh_profil_id_fk" FOREIGN KEY ("diputuskan_oleh") REFERENCES "public"."profil"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tanggapan" ADD CONSTRAINT "tanggapan_laporan_id_laporan_id_fk" FOREIGN KEY ("laporan_id") REFERENCES "public"."laporan"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "aduan_aduan_asal_id_idx" ON "aduan" USING btree ("aduan_asal_id");--> statement-breakpoint
CREATE UNIQUE INDEX "sengketa_satu_terbuka_idx" ON "sengketa" USING btree ("aduan_id","jenis") WHERE "sengketa"."status" = 'terbuka';--> statement-breakpoint
ALTER TABLE "tanggapan" ADD CONSTRAINT "tanggapan_aduan_warga_unik" UNIQUE("aduan_id","warga_id");