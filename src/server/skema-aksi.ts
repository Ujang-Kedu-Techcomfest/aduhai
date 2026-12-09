import { z } from "zod";
import { KODE_KATEGORI } from "@/domain/kategori";
import { BATAS_INDONESIA } from "@/domain/lokasi-penting";
import { adalahKategori } from "@/domain/notifikasi";
import type { Role } from "@/lib/role";
import { bersihkanPeriode, pesanPeriodeTidakSah } from "@/domain/periode-dashboard";
import { hariIniJakarta, tambahHari } from "@/lib/tanggal";

/** Skema input server action admin. Terpisah dari file `"use server"` (hanya boleh mengekspor fungsi async). */
const aduanId = z.string().uuid("Aduan tidak valid.");

function tanggalValid(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Target selesai disposisi paling jauh 365 hari dari hari ini (Asia/Jakarta). */
export const MAKS_HARI_TARGET = 365;
export const PESAN_TARGET_JAUH = "Target selesai maksimal 365 hari dari hari ini.";

export const skemaDisposisi = z.object({
  aduanId,
  opdId: z.string().uuid("OPD tidak valid."),
  targetSelesai: z
    .string()
    .refine(tanggalValid, "Target selesai harus berformat YYYY-MM-DD.")
    .refine((t) => !tanggalValid(t) || t <= tambahHari(hariIniJakarta(), MAKS_HARI_TARGET), PESAN_TARGET_JAUH)
    .optional(),
  catatan: z.string().trim().max(500, "Catatan maksimal 500 karakter.").optional(),
});

export const skemaTolak = z.object({
  aduanId,
  alasan: z
    .string()
    .trim()
    .min(5, "Alasan penolakan 5–500 karakter.")
    .max(500, "Alasan penolakan 5–500 karakter."),
});

export const skemaKoreksi = z
  .object({
    aduanId,
    kategoriKode: z.enum(KODE_KATEGORI, { message: "Kategori tidak valid." }).optional(),
    keparahan: z
      .number({ message: "Keparahan harus 1–5." })
      .int("Keparahan harus 1–5.")
      .min(1, "Keparahan harus 1–5.")
      .max(5, "Keparahan harus 1–5.")
      .optional(),
    jenisKerusakan: z.string().trim().min(3, "Jenis kerusakan minimal 3 karakter.").max(60, "Jenis kerusakan maksimal 60 karakter.").optional(),
  })
  .refine((v) => v.kategoriKode !== undefined || v.keparahan !== undefined || v.jenisKerusakan !== undefined, {
    message: "Isi kategori, jenis kerusakan, atau keparahan yang dikoreksi.",
  });

export const skemaGabung = z.object({
  sumberId: z.string().uuid("Aduan tidak valid."),
  tujuanId: z.string().uuid("Aduan tidak valid."),
  catatan: z.string().trim().max(500, "Catatan maksimal 500 karakter.").optional(),
});

export const skemaAbaikanDuplikat = z.object({
  kandidatId: z.string().uuid("Kandidat tidak valid."),
});

const PESAN_HARI = "Tambahan waktu 1–14 hari.";
const PESAN_ALASAN_PJG = "Alasan 5–500 karakter.";

export const skemaAjukanPerpanjangan = z.object({
  aduanId,
  tambahanHari: z
    .number({ message: PESAN_HARI })
    .int(PESAN_HARI)
    .min(1, PESAN_HARI)
    .max(14, PESAN_HARI),
  alasan: z.string().trim().min(5, PESAN_ALASAN_PJG).max(500, PESAN_ALASAN_PJG),
});

export const skemaPutuskanPerpanjangan = z.object({
  perpanjanganId: z.string().uuid("Pengajuan tidak valid."),
  setujui: z.boolean({ message: "Keputusan tidak valid." }),
  catatan: z.string().trim().max(500, "Catatan maksimal 500 karakter.").optional(),
});

export const skemaUbahDisposisi = skemaDisposisi.omit({ catatan: true }).extend({
  alasan: z.string().trim().min(5, "Alasan minimal 5 karakter.").max(500, "Alasan maksimal 500 karakter."),
});

export type InputDisposisi = z.infer<typeof skemaDisposisi>;
export type InputTolak = z.infer<typeof skemaTolak>;
export type InputKoreksi = z.infer<typeof skemaKoreksi>;

export const skemaTerimaTugaskan = z.object({
  aduanId,
  petugasId: z.string().uuid("Petugas tidak valid."),
});

export const skemaKembalikan = z.object({
  aduanId,
  alasan: z
    .string()
    .trim()
    .min(5, "Alasan pengembalian 5–500 karakter.")
    .max(500, "Alasan pengembalian 5–500 karakter."),
  saranOpdId: z.string().uuid("OPD saran tidak valid.").optional(),
});

export const skemaGantiPetugas = skemaTerimaTugaskan;

export const skemaMulaiKerjakan = z.object({ aduanId });

export const skemaCekAwalBukti = z.object({
  aduanId,
  lat: z.number({ message: "Lokasi GPS tidak valid." }).min(-90, "Lokasi GPS tidak valid.").max(90, "Lokasi GPS tidak valid."),
  lng: z.number({ message: "Lokasi GPS tidak valid." }).min(-180, "Lokasi GPS tidak valid.").max(180, "Lokasi GPS tidak valid."),
  akurasiM: z.number({ message: "Akurasi GPS tidak valid." }).min(0, "Akurasi GPS tidak valid."),
});

export const skemaKirimBukti = skemaCekAwalBukti.extend({
  catatan: z
    .string({ message: "Catatan tidak valid." })
    .trim()
    .max(500, "Catatan maksimal 500 karakter.")
    .optional()
    .transform((v) => (v ? v : undefined)),
});

const PESAN_USULAN = "Usulan tambahan waktu hanya 1, 3, atau 7 hari.";
const PESAN_CATATAN_KENDALA = "Catatan 5–500 karakter.";

/** Usulan hari: absen/null/"" = tidak ada; string angka (FormData) diubah ke angka; selain itu divalidasi 1|3|7. */
const usulanHari = z.preprocess(
  (v) => (v === undefined || v === null || (typeof v === "string" && v.trim() === "") ? undefined : typeof v === "string" ? Number(v) : v),
  z.union([z.literal(1), z.literal(3), z.literal(7)], { message: PESAN_USULAN }).optional(),
);

export const skemaLaporkanKendala = z.object({
  aduanId,
  alasan: z.enum(["menunggu_material", "cuaca", "koordinasi_dinas", "lainnya"], { message: "Alasan kendala tidak valid." }),
  catatan: z
    .string({ message: PESAN_CATATAN_KENDALA })
    .trim()
    .min(5, PESAN_CATATAN_KENDALA)
    .max(500, PESAN_CATATAN_KENDALA),
  usulanHari,
});

export const skemaTindaklanjutiKendala = z.object({ kendalaId: z.string().uuid("Kendala tidak valid.") });

const namaPetugas = z.string().trim().min(2, "Nama 2–80 karakter.").max(80, "Nama 2–80 karakter.");
const petugasId = z.string().uuid("Petugas tidak valid.");
const kecamatanId = z.string().uuid("Kecamatan tidak valid.");

export const skemaTambahPetugas = z.object({
  nama: namaPetugas,
  email: z.string().trim().email("Format email tidak valid."),
  password: z.string().min(8, "Password sementara minimal 8 karakter."),
  kecamatanId: kecamatanId.nullable().optional(),
});

export const skemaUbahPetugas = z
  .object({ petugasId, nama: namaPetugas.optional(), kecamatanId: kecamatanId.nullable().optional() })
  .refine((v) => v.nama !== undefined || v.kecamatanId !== undefined, {
    message: "Isi nama atau kecamatan yang diubah.",
  });

export const skemaAturAktifPetugas = z.object({
  petugasId,
  aktif: z.boolean({ message: "Status aktif tidak valid." }),
});

const PESAN_NAMA_OPD = "Nama OPD 3–120 karakter.";
const PESAN_SINGKATAN = "Singkatan 2–20 karakter.";
const opdIdUuid = z.string().uuid("OPD tidak valid.");
const namaOpd = z.string().trim().min(3, PESAN_NAMA_OPD).max(120, PESAN_NAMA_OPD);
const singkatanOpd = z.string().trim().min(2, PESAN_SINGKATAN).max(20, PESAN_SINGKATAN);
const kategoriOpd = z
  .array(z.enum(KODE_KATEGORI, { message: "Kategori tidak valid." }), { message: "Kategori tidak valid." })
  .min(1, "Pilih minimal satu kategori.");

const namaAkun = z.string().trim().min(2, "Nama 2–80 karakter.").max(80, "Nama 2–80 karakter.");
const emailAkun = z.string().trim().email("Format email tidak valid.");
const passwordAkun = z.string().min(8, "Password sementara minimal 8 karakter.");

/** Titik kantor OPD (opsional). `null` saat ubah = hapus titik. */
const kantorOpd = z
  .object({
    lat: z.number({ message: "Titik kantor tidak valid." }).min(BATAS_INDONESIA.latMin, "Titik kantor di luar Indonesia.").max(BATAS_INDONESIA.latMax, "Titik kantor di luar Indonesia."),
    lng: z.number({ message: "Titik kantor tidak valid." }).min(BATAS_INDONESIA.lngMin, "Titik kantor di luar Indonesia.").max(BATAS_INDONESIA.lngMax, "Titik kantor di luar Indonesia."),
    alamat: z.string().trim().max(200, "Alamat kantor maksimal 200 karakter.").optional(),
  })
  .nullable();

export const skemaTambahOpd = z.object({
  nama: namaOpd,
  singkatan: singkatanOpd,
  kategoriKode: kategoriOpd,
  kantor: kantorOpd.optional(),
  operator: z.object({ nama: namaAkun, email: emailAkun, password: passwordAkun }),
});

export const skemaUbahOpd = z
  .object({
    opdId: opdIdUuid,
    nama: namaOpd.optional(),
    singkatan: singkatanOpd.optional(),
    kategoriKode: kategoriOpd.optional(),
    kantor: kantorOpd.optional(),
  })
  .refine((v) => v.nama !== undefined || v.singkatan !== undefined || v.kategoriKode !== undefined || v.kantor !== undefined, {
    message: "Isi data OPD yang diubah.",
  });

export const skemaAturAktifOpd = z.object({
  opdId: opdIdUuid,
  aktif: z.boolean({ message: "Status aktif tidak valid." }),
});

export const skemaTambahOperator = z.object({
  opdId: opdIdUuid,
  nama: namaAkun,
  email: emailAkun,
  password: passwordAkun,
});

export type InputTambahOpd = z.infer<typeof skemaTambahOpd>;
export type InputUbahOpd = Omit<z.infer<typeof skemaUbahOpd>, "opdId">;

export const skemaPutuskanVerifikasiBukti = z.object({
  sengketaId: z.string().uuid("Permintaan verifikasi tidak valid."),
  keputusan: z.enum(["sahkan", "foto_ulang"], { message: "Keputusan tidak valid." }),
  catatan: z.string().trim().min(5, "Catatan 5–500 karakter.").max(500, "Catatan 5–500 karakter."),
});

const kosong = (v: unknown) => (v === null || v === "" ? undefined : v);

/** Bagian umum penilaian; cabangnya `skemaTanggapanBeres` / `skemaTanggapanBelumBeres` menurut `nilai`. */
export const skemaTanggapan = z.object({
  aduanId,
  nilai: z.enum(["beres", "belum_beres"], { message: "Penilaian tidak valid." }),
});

export const skemaTanggapanBeres = z.object({
  // Absen/null/"" = tanpa bintang; string FormData hanya persis "1".."5".
  bintang: z.preprocess(
    (v) => (typeof v === "string" && /^[1-5]$/.test(v) ? Number(v) : kosong(v)),
    z.literal([1, 2, 3, 4, 5], { message: "Bintang harus 1–5." }).optional(),
  ),
  komentar: z.preprocess(
    kosong,
    z
      .string({ message: "Komentar tidak valid." })
      .trim()
      .max(500, "Komentar maksimal 500 karakter.")
      .optional()
      .transform((v) => (v ? v : undefined)),
  ),
});

const PESAN_ALASAN_TANGGAPAN = "Alasan 5–500 karakter.";
export const skemaTanggapanBelumBeres = z.object({
  bintang: z.preprocess(kosong, z.undefined({ message: "Bintang hanya untuk perbaikan yang sudah beres." })),
  alasan: z
    .string({ message: PESAN_ALASAN_TANGGAPAN })
    .trim()
    .min(5, PESAN_ALASAN_TANGGAPAN)
    .max(500, PESAN_ALASAN_TANGGAPAN),
});

/**
 * Periode dashboard admin: `{ hari: 1|7|30|90|null }` atau `{ dari, sampai }` (YYYY-MM-DD Jakarta, ≤ 366 hari).
 * Menerima juga bentuk komponen (`jenis: "preset" | "rentang"`). Hasil sudah dibersihkan.
 */
export const skemaPeriodeDashboard = z.unknown().transform((v, ctx) => {
  const pesan = pesanPeriodeTidakSah(v);
  if (pesan) {
    ctx.addIssue({ code: "custom", message: pesan });
    return z.NEVER;
  }
  return bersihkanPeriode(v);
});

// ── Notifikasi (semua role) ────────────────────────────────────────────

/** Pesan generik bila id notifikasi bukan milik sesi / tidak ada (tidak membedakan keduanya). */
export const PESAN_NOTIF_TIDAK_ADA = "Notifikasi tidak ditemukan.";

export const skemaIdNotifikasi = z.object({ id: z.string().uuid(PESAN_NOTIF_TIDAK_ADA) });

export const skemaListNotifikasi = z.object({
  tab: z.enum(["semua", "belum_dibaca"]).default("semua"),
  kategori: z.string().max(40).optional(),
  halaman: z.number().int().min(1).max(10_000).default(1),
  ukuran: z.number().int().min(1).max(100).default(20),
});

/** Kategori opsional yang harus salah satu kategori tab role itu (`src/domain/notifikasi.ts`); selain itu pesan validasi. */
export const skemaTandaiSemuaNotifikasi = (peran: Role) =>
  z.object({
    kategori: z
      .string()
      .max(40)
      .refine((k) => adalahKategori(peran, k), "Kategori notifikasi tidak valid.")
      .optional(),
  });

export const skemaPrefNotifPetugas = z.object({
  tugasBaru: z.boolean(),
  fotoUlang: z.boolean(),
  hasilCek: z.boolean(),
  batasWaktu: z.boolean(),
});

export const skemaPrefNotifWarga = z.object({ statusLaporan: z.boolean(), penilaian: z.boolean() });
