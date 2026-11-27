CREATE TYPE "public"."jenis_lokasi_penting" AS ENUM('sekolah', 'rumah_sakit', 'jalan_utama', 'lainnya');--> statement-breakpoint
CREATE TYPE "public"."jenis_sengketa" AS ENUM('keberatan_warga', 'bukti_ragu', 'banding_opd');--> statement-breakpoint
CREATE TYPE "public"."keputusan_bukti" AS ENUM('lolos', 'perlu_tinjau', 'gagal');--> statement-breakpoint
CREATE TYPE "public"."nilai_tanggapan" AS ENUM('beres', 'belum_beres');--> statement-breakpoint
CREATE TYPE "public"."peran_laporan" AS ENUM('utama', 'pendukung');--> statement-breakpoint
CREATE TYPE "public"."role_profil" AS ENUM('warga', 'admin', 'operator', 'petugas');--> statement-breakpoint
CREATE TYPE "public"."status_aduan" AS ENUM('menunggu_verifikasi', 'ditolak', 'didisposisikan', 'dikerjakan', 'menunggu_cek_bukti', 'perlu_tinjau_bukti', 'foto_ulang', 'selesai', 'selesai_terverifikasi', 'dibuka_kembali');--> statement-breakpoint
CREATE TYPE "public"."status_laporan" AS ENUM('menunggu_ai', 'menunggu_verifikasi', 'digabung', 'jadi_aduan', 'ditolak');--> statement-breakpoint
CREATE TYPE "public"."status_perpanjangan" AS ENUM('diajukan', 'disetujui', 'ditolak');--> statement-breakpoint
CREATE TYPE "public"."status_sengketa" AS ENUM('terbuka', 'diputuskan');--> statement-breakpoint
CREATE TABLE "aduan" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kode" text NOT NULL,
	"kategori_id" uuid NOT NULL,
	"opd_id" uuid,
	"petugas_id" uuid,
	"status" "status_aduan" NOT NULL,
	"lokasi" geometry(point, 4326) NOT NULL,
	"alamat" text,
	"kecamatan_id" uuid,
	"keparahan" smallint NOT NULL,
	"skor_prioritas" smallint DEFAULT 0 NOT NULL,
	"target_selesai" date,
	"dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL,
	"diperbarui_pada" timestamp with time zone DEFAULT now() NOT NULL,
	"aduan_asal_id" uuid,
	CONSTRAINT "aduan_kode_unique" UNIQUE("kode"),
	CONSTRAINT "aduan_keparahan_1_5" CHECK ("aduan"."keparahan" between 1 and 5),
	CONSTRAINT "aduan_skor_0_100" CHECK ("aduan"."skor_prioritas" between 0 and 100)
);
--> statement-breakpoint
ALTER TABLE "aduan" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "bukti" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"aduan_id" uuid NOT NULL,
	"petugas_id" uuid NOT NULL,
	"foto_path" text NOT NULL,
	"lokasi" geometry(point, 4326) NOT NULL,
	"jarak_m" real,
	"diambil_pada" timestamp with time zone DEFAULT now() NOT NULL,
	"catatan" text,
	"hasil_cek" jsonb,
	"keputusan" "keputusan_bukti"
);
--> statement-breakpoint
ALTER TABLE "bukti" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "kabupaten_kota" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nama" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "kabupaten_kota" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "kategori" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kode" text NOT NULL,
	"nama" text NOT NULL,
	"batas_waktu_hari" integer NOT NULL,
	"aktif" boolean DEFAULT true NOT NULL,
	CONSTRAINT "kategori_kode_unique" UNIQUE("kode")
);
--> statement-breakpoint
ALTER TABLE "kategori" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "kecamatan" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kabupaten_kota_id" uuid NOT NULL,
	"nama" text NOT NULL,
	"batas" geometry(multipolygon, 4326)
);
--> statement-breakpoint
ALTER TABLE "kecamatan" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "laporan" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kode" text NOT NULL,
	"aduan_id" uuid,
	"pelapor_id" uuid NOT NULL,
	"peran" "peran_laporan" NOT NULL,
	"foto_path" text NOT NULL,
	"lokasi" geometry(point, 4326) NOT NULL,
	"deskripsi" text,
	"hasil_ai" jsonb,
	"status_laporan" "status_laporan" DEFAULT 'menunggu_ai' NOT NULL,
	"alasan_tolak" text,
	"dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "laporan_kode_unique" UNIQUE("kode")
);
--> statement-breakpoint
ALTER TABLE "laporan" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "lokasi_penting" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nama" text NOT NULL,
	"jenis" "jenis_lokasi_penting" NOT NULL,
	"lokasi" geometry(point, 4326) NOT NULL,
	"radius_m" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "lokasi_penting" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "notifikasi" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"penerima_id" uuid NOT NULL,
	"jenis" text NOT NULL,
	"judul" text NOT NULL,
	"isi" text,
	"tautan" text,
	"dibaca" boolean DEFAULT false NOT NULL,
	"dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "notifikasi" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "opd" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kabupaten_kota_id" uuid NOT NULL,
	"nama" text NOT NULL,
	"singkatan" text NOT NULL,
	"aktif" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
ALTER TABLE "opd" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "opd_kategori" (
	"opd_id" uuid NOT NULL,
	"kategori_id" uuid NOT NULL,
	CONSTRAINT "opd_kategori_opd_id_kategori_id_pk" PRIMARY KEY("opd_id","kategori_id")
);
--> statement-breakpoint
ALTER TABLE "opd_kategori" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "pengaturan" (
	"id" boolean PRIMARY KEY DEFAULT true NOT NULL,
	"bobot_keparahan" smallint DEFAULT 40 NOT NULL,
	"bobot_lokasi_penting" smallint DEFAULT 20 NOT NULL,
	"bobot_pelapor" smallint DEFAULT 20 NOT NULL,
	"bobot_umur" smallint DEFAULT 20 NOT NULL,
	"ambang_keyakinan_ai" real DEFAULT 0.75 NOT NULL,
	"radius_duplikat_m" integer DEFAULT 20 NOT NULL,
	"radius_bukti_m" integer DEFAULT 30 NOT NULL,
	"radius_verifikasi_warga_m" integer DEFAULT 500 NOT NULL,
	"masa_tanggapan_hari" integer DEFAULT 14 NOT NULL,
	"ambang_belum_beres" integer DEFAULT 2 NOT NULL,
	CONSTRAINT "pengaturan_satu_baris" CHECK ("pengaturan"."id")
);
--> statement-breakpoint
ALTER TABLE "pengaturan" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "perpanjangan" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"aduan_id" uuid NOT NULL,
	"tambahan_hari" integer NOT NULL,
	"alasan" text,
	"status" "status_perpanjangan" DEFAULT 'diajukan' NOT NULL
);
--> statement-breakpoint
ALTER TABLE "perpanjangan" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "profil" (
	"id" uuid PRIMARY KEY NOT NULL,
	"nama" text NOT NULL,
	"role" "role_profil" DEFAULT 'warga' NOT NULL,
	"opd_id" uuid,
	"kecamatan_id" uuid,
	"aktif" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
ALTER TABLE "profil" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "riwayat_status" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"aduan_id" uuid NOT NULL,
	"dari" "status_aduan",
	"ke" "status_aduan" NOT NULL,
	"oleh" uuid,
	"catatan" text,
	"dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "riwayat_status" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "sengketa" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"aduan_id" uuid NOT NULL,
	"jenis" "jenis_sengketa" NOT NULL,
	"alasan" text,
	"status" "status_sengketa" DEFAULT 'terbuka' NOT NULL,
	"keputusan" text,
	"catatan_admin" text
);
--> statement-breakpoint
ALTER TABLE "sengketa" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "tanggapan" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"aduan_id" uuid NOT NULL,
	"warga_id" uuid NOT NULL,
	"nilai" "nilai_tanggapan" NOT NULL,
	"bintang" smallint,
	"komentar" text,
	"foto_path" text,
	"lokasi" geometry(point, 4326),
	"dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tanggapan_bintang_1_5" CHECK ("tanggapan"."bintang" is null or "tanggapan"."bintang" between 1 and 5)
);
--> statement-breakpoint
ALTER TABLE "tanggapan" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "aduan" ADD CONSTRAINT "aduan_kategori_id_kategori_id_fk" FOREIGN KEY ("kategori_id") REFERENCES "public"."kategori"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "aduan" ADD CONSTRAINT "aduan_opd_id_opd_id_fk" FOREIGN KEY ("opd_id") REFERENCES "public"."opd"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "aduan" ADD CONSTRAINT "aduan_petugas_id_profil_id_fk" FOREIGN KEY ("petugas_id") REFERENCES "public"."profil"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "aduan" ADD CONSTRAINT "aduan_kecamatan_id_kecamatan_id_fk" FOREIGN KEY ("kecamatan_id") REFERENCES "public"."kecamatan"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "aduan" ADD CONSTRAINT "aduan_aduan_asal_id_aduan_id_fk" FOREIGN KEY ("aduan_asal_id") REFERENCES "public"."aduan"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bukti" ADD CONSTRAINT "bukti_aduan_id_aduan_id_fk" FOREIGN KEY ("aduan_id") REFERENCES "public"."aduan"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bukti" ADD CONSTRAINT "bukti_petugas_id_profil_id_fk" FOREIGN KEY ("petugas_id") REFERENCES "public"."profil"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kecamatan" ADD CONSTRAINT "kecamatan_kabupaten_kota_id_kabupaten_kota_id_fk" FOREIGN KEY ("kabupaten_kota_id") REFERENCES "public"."kabupaten_kota"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "laporan" ADD CONSTRAINT "laporan_aduan_id_aduan_id_fk" FOREIGN KEY ("aduan_id") REFERENCES "public"."aduan"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "laporan" ADD CONSTRAINT "laporan_pelapor_id_profil_id_fk" FOREIGN KEY ("pelapor_id") REFERENCES "public"."profil"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifikasi" ADD CONSTRAINT "notifikasi_penerima_id_profil_id_fk" FOREIGN KEY ("penerima_id") REFERENCES "public"."profil"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "opd" ADD CONSTRAINT "opd_kabupaten_kota_id_kabupaten_kota_id_fk" FOREIGN KEY ("kabupaten_kota_id") REFERENCES "public"."kabupaten_kota"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "opd_kategori" ADD CONSTRAINT "opd_kategori_opd_id_opd_id_fk" FOREIGN KEY ("opd_id") REFERENCES "public"."opd"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "opd_kategori" ADD CONSTRAINT "opd_kategori_kategori_id_kategori_id_fk" FOREIGN KEY ("kategori_id") REFERENCES "public"."kategori"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "perpanjangan" ADD CONSTRAINT "perpanjangan_aduan_id_aduan_id_fk" FOREIGN KEY ("aduan_id") REFERENCES "public"."aduan"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profil" ADD CONSTRAINT "profil_id_users_id_fk" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profil" ADD CONSTRAINT "profil_opd_id_opd_id_fk" FOREIGN KEY ("opd_id") REFERENCES "public"."opd"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profil" ADD CONSTRAINT "profil_kecamatan_id_kecamatan_id_fk" FOREIGN KEY ("kecamatan_id") REFERENCES "public"."kecamatan"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "riwayat_status" ADD CONSTRAINT "riwayat_status_aduan_id_aduan_id_fk" FOREIGN KEY ("aduan_id") REFERENCES "public"."aduan"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "riwayat_status" ADD CONSTRAINT "riwayat_status_oleh_profil_id_fk" FOREIGN KEY ("oleh") REFERENCES "public"."profil"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sengketa" ADD CONSTRAINT "sengketa_aduan_id_aduan_id_fk" FOREIGN KEY ("aduan_id") REFERENCES "public"."aduan"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tanggapan" ADD CONSTRAINT "tanggapan_aduan_id_aduan_id_fk" FOREIGN KEY ("aduan_id") REFERENCES "public"."aduan"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tanggapan" ADD CONSTRAINT "tanggapan_warga_id_profil_id_fk" FOREIGN KEY ("warga_id") REFERENCES "public"."profil"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "aduan_lokasi_gist" ON "aduan" USING gist ("lokasi");--> statement-breakpoint
CREATE INDEX "aduan_status_idx" ON "aduan" USING btree ("status");--> statement-breakpoint
CREATE INDEX "aduan_opd_id_idx" ON "aduan" USING btree ("opd_id");--> statement-breakpoint
CREATE INDEX "aduan_petugas_id_idx" ON "aduan" USING btree ("petugas_id");--> statement-breakpoint
CREATE INDEX "bukti_lokasi_gist" ON "bukti" USING gist ("lokasi");--> statement-breakpoint
CREATE INDEX "laporan_lokasi_gist" ON "laporan" USING gist ("lokasi");--> statement-breakpoint
CREATE INDEX "laporan_pelapor_id_idx" ON "laporan" USING btree ("pelapor_id");--> statement-breakpoint
CREATE INDEX "lokasi_penting_lokasi_gist" ON "lokasi_penting" USING gist ("lokasi");--> statement-breakpoint
CREATE INDEX "tanggapan_lokasi_gist" ON "tanggapan" USING gist ("lokasi");--> statement-breakpoint
CREATE POLICY "notifikasi_milik_sendiri" ON "notifikasi" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("notifikasi"."penerima_id" = (select auth.uid()));