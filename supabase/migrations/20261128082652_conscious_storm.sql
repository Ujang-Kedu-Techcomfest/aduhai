ALTER TABLE "laporan" ADD COLUMN "kategori_id" uuid;--> statement-breakpoint
ALTER TABLE "laporan" ADD COLUMN "keparahan" smallint;--> statement-breakpoint
ALTER TABLE "laporan" ADD CONSTRAINT "laporan_kategori_id_kategori_id_fk" FOREIGN KEY ("kategori_id") REFERENCES "public"."kategori"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "laporan" ADD CONSTRAINT "laporan_keparahan_1_5" CHECK ("laporan"."keparahan" between 1 and 5);