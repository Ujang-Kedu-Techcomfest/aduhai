import { ambangPrioritasAktif } from "@/domain/prioritas";
import { STATUS_ADUAN, type StatusAduan } from "./status";
import type { TingkatPrioritas } from "./prioritas";

/** Batas baris ekspor CSV. */
export const LIMIT_CSV = 10_000;
export const HARI_PRESET = [1, 7, 30, 90] as const;
const CARI_MAKS = 100;
const TEKS_MAKS = 100;
const TINGKAT: readonly TingkatPrioritas[] = ["kritis", "tinggi", "sedang", "rendah"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const KOLOM_CSV_ADUAN = ["No. aduan", "Kategori", "Alamat", "Kecamatan", "OPD", "Status", "Skor prioritas", "Tingkat", "Jumlah laporan", "Masuk"] as const;
export const KOLOM_CSV_RIWAYAT = [
  "No. aduan", "Kategori", "Alamat", "Selesai", "Pengerjaan (hari)", "Hasil", "Penilaian beres", "Penilaian belum beres", "Rata-rata bintang", "Petugas", "Laporan ulang (hari)",
] as const;

/** Filter query tidak sah (pesan aman ditampilkan ke pengguna). */
export class FilterUnduhTidakSahError extends Error {
  constructor(pesan: string) {
    super(pesan);
    this.name = "FilterUnduhTidakSahError";
  }
}

/** Filter yang sama dengan halaman Daftar Aduan; tanggal = tanggal Jakarta (inklusif) pada waktu masuk. */
export type FilterAduanUnduh = {
  status?: StatusAduan;
  /** Id OPD atau `belum` (belum didisposisikan). */
  opd?: string;
  /** Nama persis, seperti pilihan di halaman. */
  kategori?: string;
  kecamatan?: string;
  prioritas?: TingkatPrioritas;
  dari?: string;
  sampai?: string;
  /** Jendela bergulir seperti preset `pilih-periode.tsx`: aduan masuk dalam N x 24 jam terakhir. Tidak bersama dari/sampai. */
  hari?: (typeof HARI_PRESET)[number];
  cari?: string;
};

/** Rentang skor tiap tingkat; sama dengan `tingkatPrioritas`. */
export function rentangSkor(t: TingkatPrioritas): { min: number | null; max: number | null } {
  const a = ambangPrioritasAktif();
  if (t === "kritis") return { min: a.kritis, max: null };
  if (t === "tinggi") return { min: a.tinggi, max: a.kritis - 1 };
  if (t === "sedang") return { min: a.sedang, max: a.tinggi - 1 };
  return { min: null, max: a.sedang - 1 };
}

/** Tanggal `YYYY-MM-DD` nyata, atau undefined bila kosong. */
export function tanggalFilter(v: string | null | undefined, nama: string): string | undefined {
  const s = v?.trim();
  if (!s) return undefined;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new FilterUnduhTidakSahError(`${nama} harus berformat YYYY-MM-DD.`);
  const d = new Date(`${s}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) throw new FilterUnduhTidakSahError(`${nama} tidak ada di kalender.`);
  return s;
}

export function teksFilter(v: string | null | undefined, maks = TEKS_MAKS): string | undefined {
  const s = (v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  return s === "" ? undefined : s.slice(0, maks);
}

export function filterAduanDariQuery(p: URLSearchParams): FilterAduanUnduh {
  const f: FilterAduanUnduh = {};
  const status = teksFilter(p.get("status"));
  if (status !== undefined) {
    if (!(STATUS_ADUAN as readonly string[]).includes(status)) throw new FilterUnduhTidakSahError("Status tidak dikenal.");
    f.status = status as StatusAduan;
  }
  const opd = teksFilter(p.get("opd"));
  if (opd !== undefined) {
    if (opd !== "belum" && !UUID.test(opd)) throw new FilterUnduhTidakSahError("OPD harus berupa id atau \"belum\".");
    f.opd = opd;
  }
  for (const k of ["kategori", "kecamatan"] as const) {
    const mentah = (p.get(k) ?? "").trim();
    if (mentah.length > TEKS_MAKS) throw new FilterUnduhTidakSahError(`${k[0].toUpperCase()}${k.slice(1)} terlalu panjang.`);
    const v = teksFilter(mentah);
    if (v !== undefined) f[k] = v;
  }
  const prioritas = teksFilter(p.get("prioritas"));
  if (prioritas !== undefined) {
    if (!(TINGKAT as readonly string[]).includes(prioritas)) throw new FilterUnduhTidakSahError("Tingkat prioritas tidak dikenal.");
    f.prioritas = prioritas as TingkatPrioritas;
  }
  const dari = tanggalFilter(p.get("dari"), "Tanggal awal");
  const sampai = tanggalFilter(p.get("sampai"), "Tanggal akhir");
  if (dari && sampai && dari > sampai) throw new FilterUnduhTidakSahError("Tanggal awal setelah tanggal akhir.");
  const hari = teksFilter(p.get("hari"));
  if (hari !== undefined) {
    const n = Number(hari);
    if (!/^\d+$/.test(hari) || !(HARI_PRESET as readonly number[]).includes(n)) throw new FilterUnduhTidakSahError("Hari harus 1, 7, 30, atau 90.");
    if (dari || sampai) throw new FilterUnduhTidakSahError("Pilih salah satu: hari atau dari/sampai.");
    f.hari = n as (typeof HARI_PRESET)[number];
  }
  if (dari) f.dari = dari;
  if (sampai) f.sampai = sampai;
  const cari = teksFilter(p.get("cari"), CARI_MAKS);
  if (cari !== undefined) f.cari = cari;
  return f;
}
