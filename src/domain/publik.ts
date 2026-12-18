import { STATUS_ADUAN, type StatusAduan } from "@/domain/status";

/*
 * Normalisasi input halaman publik (tanpa login). Semua fungsi cache publik hanya menerima hasil normalisasi
 * ini, jadi ruang kunci cache dibatasi oleh enum, uuid yang valid, dan batas angka; bukan oleh teks bebas.
 */

/** Kode aduan `ADH-000042` (6-9 digit) atau kode laporan `ADU-2026-0391` (tahun 4 digit, urutan 4-9 digit). */
const KODE_PUBLIK = /^(?:ADH-\d{6,9}|ADU-\d{4}-\d{4,9})$/;
/** Hanya kode aduan; dipakai route foto. */
const KODE_ADUAN = /^ADH-\d{6,9}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const UKURAN_HALAMAN = [10, 12, 25, 50, 100] as const;
export const HALAMAN_MAKS = 1000;
export const BATAS_PETA = 2000;
export const CARI_MAKS_PANJANG = 100;
/** Halaman di atas ini tidak di-cache (ujung daftar jarang dibuka; mempersempit ruang kunci cache). */
export const HALAMAN_CACHE_MAKS = 20;
export const CARI_MIN_ALAMAT = 3;

/** Kode yang dipangkas dan dijadikan huruf besar bila formatnya valid; selain itu `null`. */
export function bentukKodePublik(mentah: unknown): string | null {
  if (typeof mentah !== "string" || mentah.length > 40) return null;
  const k = mentah.trim().toUpperCase();
  return KODE_PUBLIK.test(k) ? k : null;
}

/** Kode aduan `ADH-` persis (tanpa pemangkasan atau perubahan huruf); selain itu `false`. */
export function kodeAduanValid(mentah: unknown): mentah is string {
  return typeof mentah === "string" && KODE_ADUAN.test(mentah);
}

export type FilterPublik = { status?: StatusAduan; kategoriId?: string; kecamatanId?: string };

const ada = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";

/**
 * Filter status/kategori/kecamatan yang sudah dibersihkan. `null` = ada filter yang tidak valid (status di luar
 * enum atau `ditolak`, uuid rusak): pemanggil mengembalikan hasil kosong, bukan error dan bukan mengabaikan filter.
 */
export function normalisasiFilterPublik(mentah: {
  status?: unknown;
  kategoriId?: unknown;
  kecamatanId?: unknown;
}): FilterPublik | null {
  const hasil: FilterPublik = {};
  if (ada(mentah.status)) {
    const s = mentah.status.trim();
    if (s === "ditolak" || !(STATUS_ADUAN as readonly string[]).includes(s)) return null;
    hasil.status = s as StatusAduan;
  }
  for (const k of ["kategoriId", "kecamatanId"] as const) {
    const v = mentah[k];
    if (!ada(v)) continue;
    const u = v.trim();
    if (!UUID.test(u)) return null;
    hasil[k] = u.toLowerCase();
  }
  return hasil;
}

/** Urutan daftar aduan publik: terbaru (bawaan), skor prioritas tertinggi, atau jumlah pelapor terbanyak. */
export const URUT_PUBLIK = ["terbaru", "prioritas", "pelapor"] as const;
export type UrutPublik = (typeof URUT_PUBLIK)[number];

/** Nilai urutan yang tidak dikenal menjadi `terbaru` (aman untuk query string bebas). */
export function normalisasiUrut(urut: unknown): UrutPublik {
  return (URUT_PUBLIK as readonly unknown[]).includes(urut) ? (urut as UrutPublik) : "terbaru";
}

/** Halaman bilangan bulat 1..`HALAMAN_MAKS`; ukuran harus 10/12/25/50/100 (selain itu 10). */
export function normalisasiHalaman(halaman: unknown, ukuran: unknown): { halaman: number; ukuran: number } {
  const h = typeof halaman === "number" && Number.isFinite(halaman) ? Math.trunc(halaman) : 1;
  const u = (UKURAN_HALAMAN as readonly unknown[]).includes(ukuran) ? (ukuran as number) : 10;
  return { halaman: Math.min(HALAMAN_MAKS, Math.max(1, h)), ukuran: u };
}

/** Escape `\`, `%`, dan `_` untuk pola `ILIKE ... escape '\'`. */
export function escapeLike(s: string): string {
  return s.replace(/[\\%_]/g, (c) => `\\${c}`);
}

export type CariTernormalisasi =
  | { kosong: true }
  | { kosong: false; kode: string | null; polaAlamat: string | null };

/**
 * Kata kunci pencarian: kode `ADH-`/`ADU-` persis, atau alamat (pola `%...%` ter-escape, minimal 3 karakter).
 * Teks dipangkas, spasi ganda dirapatkan, dan dipotong 100 karakter.
 */
export function normalisasiCari(mentah: unknown): CariTernormalisasi {
  if (typeof mentah !== "string") return { kosong: true };
  const teks = mentah.replace(/[\t\n\r]/g, " ").replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim().slice(0, CARI_MAKS_PANJANG);
  if (teks === "") return { kosong: true };
  const kode = bentukKodePublik(teks);
  const polaAlamat = teks.length >= CARI_MIN_ALAMAT ? `%${escapeLike(teks)}%` : null;
  return { kosong: false, kode, polaAlamat };
}

/** Batas laporan pendukung yang ditampilkan per aduan. */
export const MAKS_PENDUKUNG_TAMPIL = 50;

/** Nomor urut laporan pendukung dari URL ("1".."50", tanpa nol di depan); selain itu null. */
export function nomorPendukung(teks: unknown): number | null {
  if (typeof teks !== "string" || !/^[1-9]\d?$/.test(teks)) return null;
  const n = Number(teks);
  return n <= MAKS_PENDUKUNG_TAMPIL ? n : null;
}
