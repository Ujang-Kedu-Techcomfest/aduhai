import "server-only";
import type { SesiPengguna } from "@/server/auth";
import {
  getKinerjaSemuaOpd,
  type ItemLaporanUlangOpd,
  type KinerjaSemuaOpd,
  type PeriodeBulan,
} from "./kinerja";

/**
 * Adaptor tampilan halaman admin Kinerja OPD (`/admin/kinerja`). TIDAK menghitung apa pun: semua angka berasal
 * dari `getKinerjaSemuaOpd` (kinerja.ts), rumus tunggal yang juga dipakai papan publik dan halaman OPD. Hanya
 * mengganti nama field ke bentuk yang dirender halaman (`rataRespons`, `persenLolos`).
 */
export type BarisKinerjaAdmin = {
  opdId: string;
  nama: string;
  singkatan: string;
  aktif: boolean;
  /** `null` = belum cukup data (atau OPD nonaktif). */
  peringkat: number | null;
  cukupData: boolean;
  ditangani: number;
  selesai: number;
  /** Hari rata-rata disposisi sampai diterima operator. */
  rataRespons: number | null;
  /** % bukti pertama lolos. */
  persenLolos: number | null;
  kepuasan: number | null;
  laporanUlang: number;
  lewatBatas: number;
};

export type KinerjaAdmin = {
  periode: PeriodeBulan;
  /** Urutan = peringkat papan publik (peringkat dulu, lalu nama). */
  baris: BarisKinerjaAdmin[];
  kpi: { rataRespons: number | null; persenLolos: number | null; laporanUlang: number; lewatBatas: number };
  tren: { bulan: string[]; perOpd: { opdId: string; singkatan: string; titik: (number | null)[] }[] };
  laporanUlang: ItemLaporanUlangOpd[];
};

export function ubahKeTampilanAdmin(h: KinerjaSemuaOpd, periode: PeriodeBulan): KinerjaAdmin {
  return {
    periode,
    baris: h.baris.map((b) => ({
      opdId: b.opd.id,
      nama: b.opd.nama,
      singkatan: b.opd.singkatan,
      aktif: b.opd.aktif,
      peringkat: b.peringkat,
      cukupData: b.cukupData,
      ditangani: b.ditangani,
      selesai: b.selesai,
      rataRespons: b.responsHari,
      persenLolos: b.lolosPertama,
      kepuasan: b.kepuasan,
      laporanUlang: b.laporanUlang,
      lewatBatas: b.lewatBatas,
    })),
    kpi: {
      rataRespons: h.total.responsHari,
      persenLolos: h.total.lolosPertama,
      laporanUlang: h.total.laporanUlang,
      lewatBatas: h.total.lewatBatas,
    },
    tren: {
      bulan: h.trenRespons.bulan,
      perOpd: h.trenRespons.perOpd.map((t) => ({ opdId: t.opd.id, singkatan: t.opd.singkatan, titik: t.titik })),
    },
    laporanUlang: h.laporanUlang,
  };
}

/** Admin saja (ditegakkan `getKinerjaSemuaOpd`). `periode` 1|3|6|12 bulan, selain itu `PeriodeTidakSahError`. */
export async function getKinerjaAdmin(
  sesi: SesiPengguna,
  periode: PeriodeBulan,
  deps: { sekarang?: Date } = {},
): Promise<KinerjaAdmin> {
  return ubahKeTampilanAdmin(await getKinerjaSemuaOpd(sesi, periode, deps), periode);
}
