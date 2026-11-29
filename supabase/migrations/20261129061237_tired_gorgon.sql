ALTER TABLE "perpanjangan" ADD COLUMN "diajukan_oleh" uuid;--> statement-breakpoint
ALTER TABLE "perpanjangan" ADD COLUMN "diputuskan_oleh" uuid;--> statement-breakpoint
ALTER TABLE "perpanjangan" ADD COLUMN "diputuskan_pada" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "perpanjangan" ADD COLUMN "catatan_keputusan" text;--> statement-breakpoint
ALTER TABLE "perpanjangan" ADD CONSTRAINT "perpanjangan_diajukan_oleh_profil_id_fk" FOREIGN KEY ("diajukan_oleh") REFERENCES "public"."profil"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "perpanjangan" ADD CONSTRAINT "perpanjangan_diputuskan_oleh_profil_id_fk" FOREIGN KEY ("diputuskan_oleh") REFERENCES "public"."profil"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "perpanjangan_satu_diajukan_idx" ON "perpanjangan" USING btree ("aduan_id") WHERE "perpanjangan"."status" = 'diajukan';