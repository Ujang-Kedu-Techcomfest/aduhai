CREATE TYPE "public"."status_kandidat_duplikat" AS ENUM('terbuka', 'digabung', 'diabaikan');--> statement-breakpoint
CREATE TABLE "cek_kemiripan" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pelapor_id" uuid NOT NULL,
	"foto_sha256" text NOT NULL,
	"aduan_id" uuid NOT NULL,
	"sama" boolean NOT NULL,
	"keyakinan" real NOT NULL,
	"alasan" text NOT NULL,
	"dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cek_kemiripan" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "kandidat_duplikat" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"aduan_id" uuid NOT NULL,
	"aduan_mirip_id" uuid NOT NULL,
	"keyakinan" real NOT NULL,
	"alasan" text NOT NULL,
	"status" "status_kandidat_duplikat" DEFAULT 'terbuka' NOT NULL,
	"dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL,
	"diputuskan_oleh" uuid,
	"diputuskan_pada" timestamp with time zone,
	CONSTRAINT "kandidat_duplikat_pasangan_unik" UNIQUE("aduan_id","aduan_mirip_id")
);
--> statement-breakpoint
ALTER TABLE "kandidat_duplikat" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cek_kemiripan" ADD CONSTRAINT "cek_kemiripan_pelapor_id_profil_id_fk" FOREIGN KEY ("pelapor_id") REFERENCES "public"."profil"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cek_kemiripan" ADD CONSTRAINT "cek_kemiripan_aduan_id_aduan_id_fk" FOREIGN KEY ("aduan_id") REFERENCES "public"."aduan"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kandidat_duplikat" ADD CONSTRAINT "kandidat_duplikat_aduan_id_aduan_id_fk" FOREIGN KEY ("aduan_id") REFERENCES "public"."aduan"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kandidat_duplikat" ADD CONSTRAINT "kandidat_duplikat_aduan_mirip_id_aduan_id_fk" FOREIGN KEY ("aduan_mirip_id") REFERENCES "public"."aduan"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kandidat_duplikat" ADD CONSTRAINT "kandidat_duplikat_diputuskan_oleh_profil_id_fk" FOREIGN KEY ("diputuskan_oleh") REFERENCES "public"."profil"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cek_kemiripan_pelapor_foto_idx" ON "cek_kemiripan" USING btree ("pelapor_id","foto_sha256");