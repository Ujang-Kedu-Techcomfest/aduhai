import { tambahHari } from "@/lib/tanggal";

/*
 * Periode dashboard admin: aturan murni (tanpa DB) supaya zod di action dan DAL memakai satu definisi.
 * Semua tanggal adalah hari kalender Asia/Jakarta (`YYYY-MM-DD`), batas awal dan akhir ikut.
 */

export const PRESET_HARI_DASHBOARD = [1, 7, 30, 90] as const;
export const MAKS_HARI_RENTANG = 366;
/** Batas jumlah titik tren. */
export const MAKS_TITIK_TREN = 12;
const MAKS_HARI_PER_HARI = 12;
const MAKS_HARI_PER_MINGGU = 84;

export type PeriodeDashboard = { hari: number | null } | { dari: string; sampai: string };

const TANGGAL = /^\d{4}-\d{2}-\d{2}$/;
const MS_HARI = 86_400_000;

function tanggalNyata(s: string): boolean {
  if (!TANGGAL.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}
const selisih = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / MS_HARI);

/** Pesan galat bila periode tidak sah, selain itu `null`. Menerima input mentah (dari JSON/klien). */
export function pesanPeriodeTidakSah(input: unknown): string | null {
  if (typeof input !== "object" || input === null) return "Periode tidak valid.";
  const p = input as Record<string, unknown>;
  const adaRentang = p.dari !== undefined || p.sampai !== undefined;
  if (adaRentang) {
    if (typeof p.dari !== "string" || typeof p.sampai !== "string") return "Tanggal awal dan akhir wajib diisi.";
    if (!tanggalNyata(p.dari) || !tanggalNyata(p.sampai)) return "Tanggal tidak valid (format YYYY-MM-DD).";
    if (p.sampai < p.dari) return "Tanggal akhir tidak boleh sebelum tanggal awal.";
    if (selisih(p.dari, p.sampai) + 1 > MAKS_HARI_RENTANG) return `Rentang maksimal ${MAKS_HARI_RENTANG} hari.`;
    return null;
  }
  if (p.hari === null) return null;
  if (typeof p.hari === "number" && (PRESET_HARI_DASHBOARD as readonly number[]).includes(p.hari)) return null;
  return "Periode harus 1, 7, 30, 90 hari, rentang tanggal, atau semua waktu.";
}

/** Periode sah → bentuk bersih. Panggil hanya setelah `pesanPeriodeTidakSah` bernilai `null`. */
export function bersihkanPeriode(input: unknown): PeriodeDashboard {
  const p = input as { hari?: number | null; dari?: string; sampai?: string };
  if (p.dari !== undefined) return { dari: p.dari as string, sampai: p.sampai as string };
  return { hari: p.hari as number | null };
}

export type Jendela = {
  /** `null` = semua waktu (tanpa batas awal). */
  dari: string | null;
  sampai: string;
  /** Jumlah hari; `null` untuk semua waktu. */
  panjang: number | null;
  /** Jendela sebelumnya yang sama panjang; `null` untuk semua waktu. */
  sebelumnya: { dari: string; sampai: string } | null;
};

export function hitungJendela(p: PeriodeDashboard, hariIni: string): Jendela {
  if ("dari" in p) {
    const panjang = selisih(p.dari, p.sampai) + 1;
    return { dari: p.dari, sampai: p.sampai, panjang, sebelumnya: { dari: tambahHari(p.dari, -panjang), sampai: tambahHari(p.dari, -1) } };
  }
  if (p.hari === null) return { dari: null, sampai: hariIni, panjang: null, sebelumnya: null };
  const dari = tambahHari(hariIni, 1 - p.hari);
  return { dari, sampai: hariIni, panjang: p.hari, sebelumnya: { dari: tambahHari(dari, -p.hari), sampai: tambahHari(dari, -1) } };
}

/** Awal (inklusif) dan akhir (eksklusif) sebagai timestamptz string WIB. */
export const awalHari = (tgl: string) => `${tgl}T00:00:00+07:00`;
export const akhirHari = (tgl: string) => `${tambahHari(tgl, 1)}T00:00:00+07:00`;

export type SatuanTren = "hari" | "minggu" | "bulan";
export type BucketTren = { kunci: string; awal: string; akhir: string };
export type RencanaTren = { satuan: SatuanTren; /** Hari pertama bucket pertama. */ mulai: string; sampai: string; bucket: BucketTren[] };

const awalBulan = (tgl: string) => `${tgl.slice(0, 7)}-01`;
function tambahBulan(tgl: string, n: number): string {
  const [y, m] = tgl.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 10);
}
const akhirBulan = (awal: string) => tambahHari(tambahBulan(awal, 1), -1);

/**
 * Bucket tren. Hari (periode ≤ 12 hari), minggu (≤ 84 hari, blok 7 hari dari tanggal awal; kunci = indeks),
 * selain itu bulan kalender (kunci `YYYY-MM`, maksimal 12 titik: bila rentang menyentuh 13 bulan, bulan
 * paling awal dibuang dari tren). Semua waktu = 12 bulan terakhir. Bucket pertama/terakhir dipotong ke jendela.
 */
export function rencanaTren(j: Jendela): RencanaTren {
  const panjang = j.panjang;
  if (panjang !== null && panjang <= MAKS_HARI_PER_HARI) {
    const bucket = Array.from({ length: panjang }, (_, i) => {
      const t = tambahHari(j.dari as string, i);
      return { kunci: t, awal: t, akhir: t };
    });
    return { satuan: "hari", mulai: j.dari as string, sampai: j.sampai, bucket };
  }
  if (panjang !== null && panjang <= MAKS_HARI_PER_MINGGU) {
    const n = Math.ceil(panjang / 7);
    const bucket = Array.from({ length: n }, (_, i) => {
      const awal = tambahHari(j.dari as string, i * 7);
      const akhir = tambahHari(awal, 6);
      return { kunci: String(i), awal, akhir: akhir > j.sampai ? j.sampai : akhir };
    });
    return { satuan: "minggu", mulai: j.dari as string, sampai: j.sampai, bucket };
  }
  const awalPertama = j.dari === null ? tambahBulan(j.sampai, -(MAKS_TITIK_TREN - 1)) : awalBulan(j.dari);
  const awalTerakhir = awalBulan(j.sampai);
  const bucket: BucketTren[] = [];
  for (let a = awalPertama; a <= awalTerakhir; a = tambahBulan(a, 1)) bucket.push({ kunci: a.slice(0, 7), awal: a, akhir: akhirBulan(a) });
  while (bucket.length > MAKS_TITIK_TREN) bucket.shift();
  if (j.dari !== null && bucket[0].awal < j.dari) bucket[0].awal = j.dari;
  if (bucket[bucket.length - 1].akhir > j.sampai) bucket[bucket.length - 1].akhir = j.sampai;
  return { satuan: "bulan", mulai: bucket[0].awal, sampai: j.sampai, bucket };
}

/** Persen perubahan terhadap pembanding; `null` bila tanpa pembanding atau pembanding 0. */
export function perubahanPersen(nilai: number, sebelumnya: number | null): number | null {
  if (sebelumnya === null || sebelumnya === 0) return null;
  return Math.round((100 * (nilai - sebelumnya)) / sebelumnya);
}

/** Periode kinerja (bulan, preset `kinerja.ts`) yang mencakup jendela: ≤31 hari → 1, ≤93 → 3, ≤186 → 6, selebihnya dan semua waktu → 12. */
export function periodeBulanKinerja(panjang: number | null): 1 | 3 | 6 | 12 {
  if (panjang === null) return 12;
  if (panjang <= 31) return 1;
  if (panjang <= 93) return 3;
  if (panjang <= 186) return 6;
  return 12;
}
