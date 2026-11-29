CREATE TYPE "public"."alasan_kendala" AS ENUM('menunggu_material', 'cuaca', 'koordinasi_dinas', 'lainnya');--> statement-breakpoint
CREATE TYPE "public"."status_kendala" AS ENUM('baru', 'ditindaklanjuti');--> statement-breakpoint
CREATE TABLE "kendala" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"aduan_id" uuid NOT NULL,
	"petugas_id" uuid NOT NULL,
	"alasan" "alasan_kendala" NOT NULL,
	"catatan" text NOT NULL,
	"usulan_hari" smallint,
	"foto_path" text,
	"status" "status_kendala" DEFAULT 'baru' NOT NULL,
	"dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL,
	"ditindaklanjuti_oleh" uuid,
	"ditindaklanjuti_pada" timestamp with time zone,
	CONSTRAINT "kendala_usulan_hari_1_3_7" CHECK ("kendala"."usulan_hari" in (1, 3, 7))
);
--> statement-breakpoint
ALTER TABLE "kendala" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "aduan" ADD COLUMN "mulai_dikerjakan_pada" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "bukti" ADD COLUMN "akurasi_m" real;--> statement-breakpoint
ALTER TABLE "bukti" ADD COLUMN "percobaan_ai" smallint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "pengaturan" ADD COLUMN "akurasi_gps_maks_m" integer DEFAULT 50 NOT NULL;--> statement-breakpoint
ALTER TABLE "kendala" ADD CONSTRAINT "kendala_aduan_id_aduan_id_fk" FOREIGN KEY ("aduan_id") REFERENCES "public"."aduan"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kendala" ADD CONSTRAINT "kendala_petugas_id_profil_id_fk" FOREIGN KEY ("petugas_id") REFERENCES "public"."profil"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kendala" ADD CONSTRAINT "kendala_ditindaklanjuti_oleh_profil_id_fk" FOREIGN KEY ("ditindaklanjuti_oleh") REFERENCES "public"."profil"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "kendala_aduan_id_idx" ON "kendala" USING btree ("aduan_id");