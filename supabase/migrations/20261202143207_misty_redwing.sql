CREATE TABLE "riwayat_pengaturan" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"bagian" text NOT NULL,
	"ringkasan" text NOT NULL,
	"oleh" uuid,
	"dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "riwayat_pengaturan" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "kategori" ADD COLUMN "deskripsi" text;--> statement-breakpoint
ALTER TABLE "lokasi_penting" ADD COLUMN "tambahan_skor" smallint DEFAULT 10 NOT NULL;--> statement-breakpoint
ALTER TABLE "pengaturan" ADD COLUMN "ambang_kritis" smallint DEFAULT 80 NOT NULL;--> statement-breakpoint
ALTER TABLE "pengaturan" ADD COLUMN "ambang_tinggi" smallint DEFAULT 60 NOT NULL;--> statement-breakpoint
ALTER TABLE "pengaturan" ADD COLUMN "ambang_sedang" smallint DEFAULT 40 NOT NULL;--> statement-breakpoint
ALTER TABLE "pengaturan" ADD COLUMN "maks_perpanjangan" smallint DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "pengaturan" ADD COLUMN "maks_tambahan_hari" smallint DEFAULT 7 NOT NULL;--> statement-breakpoint
ALTER TABLE "pengaturan" ADD COLUMN "jam_berhenti_saat_cek" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "pengaturan" ADD COLUMN "pengingat_hari" smallint DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "pengaturan" ADD COLUMN "izin_galeri_warga" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "pengaturan" ADD COLUMN "tolak_otomatis_tidak_relevan" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "pengaturan" ADD COLUMN "notif_pelapor_selesai" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "profil" ADD COLUMN "pref_notifikasi" jsonb;--> statement-breakpoint
ALTER TABLE "riwayat_pengaturan" ADD CONSTRAINT "riwayat_pengaturan_oleh_profil_id_fk" FOREIGN KEY ("oleh") REFERENCES "public"."profil"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "riwayat_pengaturan_bagian_idx" ON "riwayat_pengaturan" USING btree ("bagian","dibuat_pada");--> statement-breakpoint
UPDATE "kategori" SET "deskripsi" = CASE "kode"
  WHEN 'jalan_jembatan' THEN 'Lubang, retak, amblas, jembatan rusak'
  WHEN 'drainase' THEN 'Tersumbat, meluap, tutup saluran hilang'
  WHEN 'trotoar' THEN 'Paving rusak, trotoar berlubang'
  WHEN 'lampu_penerangan' THEN 'Lampu mati, tiang miring, kabel terbuka'
  WHEN 'rambu_marka' THEN 'Rambu rusak, marka pudar'
  WHEN 'pohon_taman' THEN 'Pohon tumbang, dahan rawan, taman rusak'
  WHEN 'halte' THEN 'Atap halte bocor, kursi rusak'
  WHEN 'taman_bermain' THEN 'Ayunan rusak, alat bermain berbahaya'
  ELSE "deskripsi" END
WHERE "deskripsi" IS NULL;
