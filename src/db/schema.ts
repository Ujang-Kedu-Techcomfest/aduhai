import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgPolicy,
  pgTable,
  primaryKey,
  real,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { authenticatedRole, authUsers } from "drizzle-orm/supabase";
import { STATUS_ADUAN } from "@/domain/status";
import { multipolygon4326, titik4326 } from "./geometri";

// Konvensi: id uuid, waktu timestamptz, lokasi geometry(point, 4326) mode xy
// (x = longitude, y = latitude). RLS aktif di semua tabel; koneksi Drizzle
// melewati RLS, hak akses ditegakkan di src/server/dal/.

export const statusAduan = pgEnum("status_aduan", STATUS_ADUAN);
export const roleProfil = pgEnum("role_profil", ["warga", "admin", "operator", "petugas"]);
export const jenisLokasiPenting = pgEnum("jenis_lokasi_penting", [
  "sekolah",
  "rumah_sakit",
  "jalan_utama",
  "lainnya",
]);
/** Jenis laporan ulang: `belum_beres` = penilaian warga; `otomatis` = laporan biasa dekat aduan selesai. */
export const jenisUlang = pgEnum("jenis_ulang", ["belum_beres", "otomatis"]);
export const peranLaporan = pgEnum("peran_laporan", ["utama", "pendukung"]);
export const statusLaporan = pgEnum("status_laporan", [
  "menunggu_ai",
  "menunggu_verifikasi",
  "digabung",
  "jadi_aduan",
  "ditolak",
]);
export const keputusanBukti = pgEnum("keputusan_bukti", ["lolos", "perlu_tinjau", "gagal"]);
export const nilaiTanggapan = pgEnum("nilai_tanggapan", ["beres", "belum_beres"]);
export const jenisSengketa = pgEnum("jenis_sengketa", [
  "keberatan_warga",
  "bukti_ragu",
  "banding_opd",
]);
export const statusSengketa = pgEnum("status_sengketa", ["terbuka", "diputuskan"]);
export const alasanKendala = pgEnum("alasan_kendala", [
  "menunggu_material",
  "cuaca",
  "koordinasi_dinas",
  "lainnya",
]);
export const statusKendala = pgEnum("status_kendala", ["baru", "ditindaklanjuti"]);
export const statusPerpanjangan = pgEnum("status_perpanjangan", [
  "diajukan",
  "disetujui",
  "ditolak",
]);

export const statusKandidatDuplikat = pgEnum("status_kandidat_duplikat", [
  "terbuka",
  "digabung",
  "diabaikan",
]);

const waktu = (nama: string) => timestamp(nama, { withTimezone: true }).notNull().defaultNow();
const titik = () => titik4326("lokasi");

export const kabupatenKota = pgTable("kabupaten_kota", {
  id: uuid("id").primaryKey().defaultRandom(),
  nama: text("nama").notNull(),
}).enableRLS();

export const kecamatan = pgTable("kecamatan", {
  id: uuid("id").primaryKey().defaultRandom(),
  kabupatenKotaId: uuid("kabupaten_kota_id")
    .notNull()
    .references(() => kabupatenKota.id),
  nama: text("nama").notNull(),
  batas: multipolygon4326("batas"),
}).enableRLS();

export const kategori = pgTable("kategori", {
  id: uuid("id").primaryKey().defaultRandom(),
  kode: text("kode").notNull().unique(),
  nama: text("nama").notNull(),
  batasWaktuHari: integer("batas_waktu_hari").notNull(),
  aktif: boolean("aktif").notNull().default(true),
  /** Contoh jenis kerusakan, dipakai AI & ditampilkan di Pengaturan. */
  deskripsi: text("deskripsi"),
}).enableRLS();

export const opd = pgTable(
  "opd",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kabupatenKotaId: uuid("kabupaten_kota_id")
      .notNull()
      .references(() => kabupatenKota.id),
    nama: text("nama").notNull(),
    singkatan: text("singkatan").notNull(),
    aktif: boolean("aktif").notNull().default(true),
    /** Titik kantor dinas: titik awal usulan rute & jarak tugas di peta. Kosong = memakai pusat kota. */
    lokasiKantor: titik4326("lokasi_kantor"),
    alamatKantor: text("alamat_kantor"),
  },
  // Singkatan unik per kabupaten/kota tanpa membedakan huruf besar/kecil (menutup balapan antar pembuatan OPD).
  (t) => [uniqueIndex("opd_kota_singkatan_lower_idx").on(t.kabupatenKotaId, sql`lower(${t.singkatan})`)],
).enableRLS();

export const opdKategori = pgTable(
  "opd_kategori",
  {
    opdId: uuid("opd_id")
      .notNull()
      .references(() => opd.id, { onDelete: "cascade" }),
    kategoriId: uuid("kategori_id")
      .notNull()
      .references(() => kategori.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.opdId, t.kategoriId] })],
).enableRLS();

export const profil = pgTable("profil", {
  id: uuid("id")
    .primaryKey()
    .references(() => authUsers.id, { onDelete: "cascade" }),
  nama: text("nama").notNull(),
  role: roleProfil("role").notNull().default("warga"),
  opdId: uuid("opd_id").references(() => opd.id),
  kecamatanId: uuid("kecamatan_id").references(() => kecamatan.id),
  aktif: boolean("aktif").notNull().default(true),
  /** Data warga (null untuk akun admin/dinas). Satu NIK dan satu nomor HP untuk satu akun. */
  nik: text("nik"),
  /** Format 62 + nomor tanpa "+", lihat `normalisasiHp` di `@/domain/data-warga`. */
  noHp: text("no_hp"),
  kelurahan: text("kelurahan"),
  /** Preferensi notifikasi akun admin/dinas (Pengaturan › Notifikasi); null = bawaan. */
  prefNotifikasi: jsonb("pref_notifikasi"),
}, (t) => [
  uniqueIndex("profil_nik_unik").on(t.nik),
  uniqueIndex("profil_no_hp_unik").on(t.noHp),
]).enableRLS();

export const lokasiPenting = pgTable(
  "lokasi_penting",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    nama: text("nama").notNull(),
    jenis: jenisLokasiPenting("jenis").notNull(),
    lokasi: titik().notNull(),
    radiusM: integer("radius_m").notNull(),
    tambahanSkor: smallint("tambahan_skor").notNull().default(10),
  },
  (t) => [index("lokasi_penting_lokasi_gist").using("gist", t.lokasi)],
).enableRLS();

// Satu baris: kolom id boolean dengan check (id) menjamin hanya ada satu baris.
export const pengaturan = pgTable(
  "pengaturan",
  {
    id: boolean("id").primaryKey().default(true),
    bobotKeparahan: smallint("bobot_keparahan").notNull().default(40),
    bobotLokasiPenting: smallint("bobot_lokasi_penting").notNull().default(20),
    bobotPelapor: smallint("bobot_pelapor").notNull().default(20),
    bobotUmur: smallint("bobot_umur").notNull().default(20),
    ambangKeyakinanAi: real("ambang_keyakinan_ai").notNull().default(0.75),
    radiusDuplikatM: integer("radius_duplikat_m").notNull().default(20),
    radiusBuktiM: integer("radius_bukti_m").notNull().default(30),
    radiusVerifikasiWargaM: integer("radius_verifikasi_warga_m").notNull().default(500),
    masaTanggapanHari: integer("masa_tanggapan_hari").notNull().default(14),
    ambangBelumBeres: integer("ambang_belum_beres").notNull().default(2),
    akurasiGpsMaksM: integer("akurasi_gps_maks_m").notNull().default(50),
    batasFotoUlangHari: integer("batas_foto_ulang_hari").notNull().default(3),
    ambangKritis: smallint("ambang_kritis").notNull().default(80),
    ambangTinggi: smallint("ambang_tinggi").notNull().default(60),
    ambangSedang: smallint("ambang_sedang").notNull().default(40),
    maksPerpanjangan: smallint("maks_perpanjangan").notNull().default(1),
    maksTambahanHari: smallint("maks_tambahan_hari").notNull().default(7),
    jamBerhentiSaatCek: boolean("jam_berhenti_saat_cek").notNull().default(true),
    pengingatHari: smallint("pengingat_hari").notNull().default(1),
    izinGaleriWarga: boolean("izin_galeri_warga").notNull().default(true),
    tolakOtomatisTidakRelevan: boolean("tolak_otomatis_tidak_relevan").notNull().default(true),
    notifPelaporSelesai: boolean("notif_pelapor_selesai").notNull().default(true),
  },
  (t) => [check("pengaturan_satu_baris", sql`${t.id}`)],
).enableRLS();

// Jejak perubahan Pengaturan (hanya ditambah). Ditampilkan sebagai "Terakhir diubah" dan di Log Aktivitas.
export const riwayatPengaturan = pgTable(
  "riwayat_pengaturan",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    bagian: text("bagian").notNull(),
    ringkasan: text("ringkasan").notNull(),
    oleh: uuid("oleh").references(() => profil.id),
    dibuatPada: waktu("dibuat_pada"),
  },
  (t) => [index("riwayat_pengaturan_bagian_idx").on(t.bagian, t.dibuatPada)],
).enableRLS();

/**
 * Log aktivitas non-status (append-only; trigger di migrasi `log_aktivitas_append_only`). Perubahan status ada di
 * `riwayat_status`, perubahan pengaturan di `riwayat_pengaturan`; pembaca log menyatukan ketiganya.
 * `pelaku_id` dan `objek_id` sengaja tanpa FK: baris tidak boleh ikut berubah/terhapus saat profil atau objek dihapus.
 */
export const logAktivitas = pgTable(
  "log_aktivitas",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    pelakuId: uuid("pelaku_id"),
    peran: text("peran").notNull(),
    tindakan: text("tindakan").notNull(),
    objekJenis: text("objek_jenis").notNull(),
    objekId: uuid("objek_id"),
    objekLabel: text("objek_label"),
    rincian: jsonb("rincian"),
    dibuatPada: waktu("dibuat_pada"),
  },
  (t) => [
    index("log_aktivitas_dibuat_pada_idx").on(t.dibuatPada.desc()),
    index("log_aktivitas_pelaku_idx").on(t.pelakuId, t.dibuatPada.desc()),
    index("log_aktivitas_objek_idx").on(t.objekJenis, t.objekId),
  ],
).enableRLS();

export const aduan = pgTable(
  "aduan",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kode: text("kode").notNull().unique(),
    kategoriId: uuid("kategori_id")
      .notNull()
      .references(() => kategori.id),
    opdId: uuid("opd_id").references(() => opd.id),
    petugasId: uuid("petugas_id").references(() => profil.id),
    status: statusAduan("status").notNull(),
    lokasi: titik().notNull(),
    alamat: text("alamat"),
    kecamatanId: uuid("kecamatan_id").references(() => kecamatan.id),
    keparahan: smallint("keparahan").notNull(),
    skorPrioritas: smallint("skor_prioritas").notNull().default(0),
    targetSelesai: date("target_selesai"),
    dibuatPada: waktu("dibuat_pada"),
    diperbaruiPada: waktu("diperbarui_pada"),
    aduanAsalId: uuid("aduan_asal_id").references((): AnyPgColumn => aduan.id),
    jenisUlang: jenisUlang("jenis_ulang"),
    mulaiDikerjakanPada: timestamp("mulai_dikerjakan_pada", { withTimezone: true }),
  },
  (t) => [
    index("aduan_lokasi_gist").using("gist", t.lokasi),
    index("aduan_status_idx").on(t.status),
    index("aduan_opd_id_idx").on(t.opdId),
    index("aduan_petugas_id_idx").on(t.petugasId),
    index("aduan_aduan_asal_id_idx").on(t.aduanAsalId),
    // Jendela waktu statistik/titik rawan (12 bulan) dan periode bulanan kinerja OPD.
    index("aduan_dibuat_pada_idx").on(t.dibuatPada),
    check("aduan_keparahan_1_5", sql`${t.keparahan} between 1 and 5`),
    check("aduan_skor_0_100", sql`${t.skorPrioritas} between 0 and 100`),
    check("aduan_jenis_ulang_asal", sql`(${t.jenisUlang} is null) = (${t.aduanAsalId} is null)`),
  ],
).enableRLS();

export const laporan = pgTable(
  "laporan",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kode: text("kode").notNull().unique(),
    aduanId: uuid("aduan_id").references(() => aduan.id),
    pelaporId: uuid("pelapor_id")
      .notNull()
      .references(() => profil.id),
    peran: peranLaporan("peran").notNull(),
    // Null = laporan tanpa foto (laporan ulang dari penilaian warga); tampilan memakai FOTO_PLACEHOLDER.
    fotoPath: text("foto_path"),
    lokasi: titik().notNull(),
    alamat: text("alamat"),
    deskripsi: text("deskripsi"),
    // Pilihan warga (bisa hasil edit dari saran AI); null untuk data lama.
    kategoriId: uuid("kategori_id").references(() => kategori.id),
    keparahan: smallint("keparahan"),
    hasilAi: jsonb("hasil_ai"),
    statusLaporan: statusLaporan("status_laporan").notNull().default("menunggu_ai"),
    alasanTolak: text("alasan_tolak"),
    // Jumlah percobaan analisis AI cron yang gagal (format/error); 3 = ditolak otomatis.
    percobaanAi: smallint("percobaan_ai").notNull().default(0),
    dibuatPada: waktu("dibuat_pada"),
  },
  (t) => [
    index("laporan_lokasi_gist").using("gist", t.lokasi),
    index("laporan_pelapor_id_idx").on(t.pelaporId),
    index("laporan_aduan_id_idx").on(t.aduanId),
    check("laporan_keparahan_1_5", sql`${t.keparahan} between 1 and 5`),
  ],
).enableRLS();

export const bukti = pgTable(
  "bukti",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    aduanId: uuid("aduan_id")
      .notNull()
      .references(() => aduan.id),
    petugasId: uuid("petugas_id")
      .notNull()
      .references(() => profil.id),
    fotoPath: text("foto_path").notNull(),
    lokasi: titik().notNull(),
    jarakM: real("jarak_m"),
    akurasiM: real("akurasi_m"),
    // Jumlah percobaan analisis AI cron yang gagal; 3 = gagal otomatis.
    percobaanAi: smallint("percobaan_ai").notNull().default(0),
    diambilPada: waktu("diambil_pada"),
    catatan: text("catatan"),
    hasilCek: jsonb("hasil_cek"),
    // null = menunggu AI; perlu_tinjau = menunggu keputusan admin; lolos|gagal = sudah diputuskan.
    keputusan: keputusanBukti("keputusan"),
  },
  (t) => [
    index("bukti_lokasi_gist").using("gist", t.lokasi),
    index("bukti_aduan_id_idx").on(t.aduanId),
    index("bukti_petugas_diambil_idx").on(t.petugasId, t.diambilPada),
    index("bukti_antrean_ai_idx")
      .on(t.percobaanAi, t.diambilPada)
      .where(sql`${t.keputusan} is null`),
  ],
).enableRLS();

export const kendala = pgTable(
  "kendala",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    aduanId: uuid("aduan_id")
      .notNull()
      .references(() => aduan.id),
    petugasId: uuid("petugas_id")
      .notNull()
      .references(() => profil.id),
    alasan: alasanKendala("alasan").notNull(),
    catatan: text("catatan").notNull(),
    usulanHari: smallint("usulan_hari"),
    fotoPath: text("foto_path"),
    status: statusKendala("status").notNull().default("baru"),
    dibuatPada: waktu("dibuat_pada"),
    ditindaklanjutiOleh: uuid("ditindaklanjuti_oleh").references(() => profil.id),
    ditindaklanjutiPada: timestamp("ditindaklanjuti_pada", { withTimezone: true }),
  },
  (t) => [
    index("kendala_aduan_id_idx").on(t.aduanId),
    check("kendala_usulan_hari_1_3_7", sql`${t.usulanHari} in (1, 3, 7)`),
  ],
).enableRLS();

export const tanggapan = pgTable(
  "tanggapan",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    aduanId: uuid("aduan_id")
      .notNull()
      .references(() => aduan.id),
    wargaId: uuid("warga_id")
      .notNull()
      .references(() => profil.id),
    nilai: nilaiTanggapan("nilai").notNull(),
    bintang: smallint("bintang"),
    komentar: text("komentar"),
    fotoPath: text("foto_path"),
    lokasi: titik(),
    // Laporan ulang yang dibuat/digabung oleh penilaian "belum beres" ini (bila ada).
    laporanId: uuid("laporan_id").references(() => laporan.id),
    dibuatPada: waktu("dibuat_pada"),
  },
  (t) => [
    index("tanggapan_lokasi_gist").using("gist", t.lokasi),
    index("tanggapan_aduan_id_idx").on(t.aduanId),
    // Hapus/cari laporan ulang dan sengketa laporan lewat tanggapan (FK tanpa indeks otomatis).
    index("tanggapan_laporan_id_idx").on(t.laporanId),
    // Satu penilaian per warga per aduan.
    unique("tanggapan_aduan_warga_unik").on(t.aduanId, t.wargaId),
    check("tanggapan_bintang_1_5", sql`${t.bintang} is null or ${t.bintang} between 1 and 5`),
  ],
).enableRLS();

export const sengketa = pgTable(
  "sengketa",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    aduanId: uuid("aduan_id")
      .notNull()
      .references(() => aduan.id),
    jenis: jenisSengketa("jenis").notNull(),
    alasan: text("alasan"),
    status: statusSengketa("status").notNull().default("terbuka"),
    keputusan: text("keputusan"),
    catatanAdmin: text("catatan_admin"),
    // Bukti yang diragukan AI (jenis bukti_ragu); null untuk jenis lain dan data lama.
    buktiId: uuid("bukti_id").references(() => bukti.id),
    diputuskanOleh: uuid("diputuskan_oleh").references(() => profil.id),
    diputuskanPada: timestamp("diputuskan_pada", { withTimezone: true }),
    dibuatPada: waktu("dibuat_pada"),
  },
  (t) => [
    index("sengketa_aduan_id_idx").on(t.aduanId),
    // Paling banyak satu sengketa terbuka per aduan per jenis.
    uniqueIndex("sengketa_satu_terbuka_idx").on(t.aduanId, t.jenis).where(sql`${t.status} = 'terbuka'`),
  ],
).enableRLS();

export const perpanjangan = pgTable(
  "perpanjangan",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    aduanId: uuid("aduan_id")
      .notNull()
      .references(() => aduan.id),
    tambahanHari: integer("tambahan_hari").notNull(),
    alasan: text("alasan"),
    status: statusPerpanjangan("status").notNull().default("diajukan"),
    dibuatPada: waktu("dibuat_pada"),
    diajukanOleh: uuid("diajukan_oleh").references(() => profil.id),
    diputuskanOleh: uuid("diputuskan_oleh").references(() => profil.id),
    diputuskanPada: timestamp("diputuskan_pada", { withTimezone: true }),
    catatanKeputusan: text("catatan_keputusan"),
  },
  (t) => [
    index("perpanjangan_aduan_id_idx").on(t.aduanId),
    // Paling banyak satu pengajuan menunggu keputusan per aduan (menutup balapan antar transaksi).
    uniqueIndex("perpanjangan_satu_diajukan_idx").on(t.aduanId).where(sql`${t.status} = 'diajukan'`),
  ],
).enableRLS();

// Hanya ditambah, tidak diubah (trigger `riwayat_status_append_only`). Juga dipakai sebagai Log Aktivitas.
export const riwayatStatus = pgTable(
  "riwayat_status",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    aduanId: uuid("aduan_id")
      .notNull()
      .references(() => aduan.id),
    dari: statusAduan("dari"),
    ke: statusAduan("ke").notNull(),
    oleh: uuid("oleh").references(() => profil.id),
    catatan: text("catatan"),
    dibuatPada: waktu("dibuat_pada"),
  },
  (t) => [
    index("riwayat_status_aduan_id_idx").on(t.aduanId),
    // Statistik publik dan kinerja OPD: peristiwa tertentu (`selesai`, `dikerjakan`) dalam periode.
    index("riwayat_status_ke_dibuat_pada_idx").on(t.ke, t.dibuatPada),
  ],
).enableRLS();

export const notifikasi = pgTable(
  "notifikasi",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    penerimaId: uuid("penerima_id")
      .notNull()
      .references(() => profil.id, { onDelete: "cascade" }),
    jenis: text("jenis").notNull(),
    judul: text("judul").notNull(),
    isi: text("isi"),
    tautan: text("tautan"),
    dibaca: boolean("dibaca").notNull().default(false),
    dibuatPada: waktu("dibuat_pada"),
    /** Tab di halaman notifikasi, per role penerima (`src/domain/notifikasi.ts`). Kosong pada baris sebelum 07A. */
    kategori: text("kategori"),
    /** Penanda unik per penerima untuk notifikasi terjadwal/berulang (`on conflict do nothing`). */
    kunci: text("kunci"),
  },
  (t) => [
    index("notifikasi_penerima_id_idx").on(t.penerimaId),
    index("notifikasi_penerima_dibaca_waktu_idx").on(t.penerimaId, t.dibaca, t.dibuatPada.desc()),
    uniqueIndex("notifikasi_penerima_kunci_uq").on(t.penerimaId, t.kunci).where(sql`${t.kunci} is not null`),
    pgPolicy("notifikasi_milik_sendiri", {
      for: "select",
      to: authenticatedRole,
      using: sql`${t.penerimaId} = (select auth.uid())`,
    }),
  ],
).enableRLS();

// Hasil perbandingan foto warga dengan aduan kandidat (server-side). Dibaca saat kirim laporan
// untuk mencatat kandidat duplikat; klien tidak pernah mengirim penilaian ini.
export const cekKemiripan = pgTable(
  "cek_kemiripan",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    pelaporId: uuid("pelapor_id")
      .notNull()
      .references(() => profil.id),
    fotoSha256: text("foto_sha256").notNull(),
    // Satu pemanggilan AI (satu batch) menghasilkan satu baris per kandidat; dipakai untuk membatasi jumlah panggilan.
    batchId: uuid("batch_id").notNull(),
    aduanId: uuid("aduan_id")
      .notNull()
      .references(() => aduan.id),
    sama: boolean("sama").notNull(),
    keyakinan: real("keyakinan").notNull(),
    alasan: text("alasan").notNull(),
    dibuatPada: waktu("dibuat_pada"),
  },
  (t) => [index("cek_kemiripan_pelapor_foto_idx").on(t.pelaporId, t.fotoSha256)],
).enableRLS();

// Aduan baru yang menurut AI sama dengan aduan lain tetapi warga menyatakan beda: bahan cek silang admin.
export const kandidatDuplikat = pgTable(
  "kandidat_duplikat",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    aduanId: uuid("aduan_id")
      .notNull()
      .references(() => aduan.id),
    aduanMiripId: uuid("aduan_mirip_id")
      .notNull()
      .references(() => aduan.id),
    keyakinan: real("keyakinan").notNull(),
    alasan: text("alasan").notNull(),
    status: statusKandidatDuplikat("status").notNull().default("terbuka"),
    dibuatPada: waktu("dibuat_pada"),
    diputuskanOleh: uuid("diputuskan_oleh").references(() => profil.id),
    diputuskanPada: timestamp("diputuskan_pada", { withTimezone: true }),
  },
  (t) => [unique("kandidat_duplikat_pasangan_unik").on(t.aduanId, t.aduanMiripId)],
).enableRLS();

// Kuota analisis AI (Gemini, free tier) per akun per hari Asia/Jakarta. Ditambah atomik di `ambilKuotaAi`.
export const pemakaianAi = pgTable(
  "pemakaian_ai",
  {
    profilId: uuid("profil_id")
      .notNull()
      .references(() => profil.id, { onDelete: "cascade" }),
    tanggal: date("tanggal").notNull(),
    jumlah: integer("jumlah").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.profilId, t.tanggal] })],
).enableRLS();

// Penghitung login gagal per email (kunci = sha256 email huruf kecil, tanpa menyimpan email). Lihat `batas-masuk.ts`.
export const percobaanMasuk = pgTable("percobaan_masuk", {
  kunci: text("kunci").primaryKey(),
  gagal: integer("gagal").notNull().default(0),
  jendelaMulai: timestamp("jendela_mulai", { withTimezone: true }).notNull().defaultNow(),
  terkunciSampai: timestamp("terkunci_sampai", { withTimezone: true }),
}).enableRLS();
