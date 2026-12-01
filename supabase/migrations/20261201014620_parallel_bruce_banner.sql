ALTER TABLE "profil" ADD COLUMN "nik" text;--> statement-breakpoint
ALTER TABLE "profil" ADD COLUMN "no_hp" text;--> statement-breakpoint
ALTER TABLE "profil" ADD COLUMN "kelurahan" text;--> statement-breakpoint
CREATE UNIQUE INDEX "profil_nik_unik" ON "profil" USING btree ("nik");--> statement-breakpoint
CREATE UNIQUE INDEX "profil_no_hp_unik" ON "profil" USING btree ("no_hp");