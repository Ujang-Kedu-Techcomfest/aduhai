import type { StatusAduan } from "./status";

/** Fakta per aduan yang sudah didisposisikan, diambil dari jejak audit (bukan input manual). */
export type FaktaKinerja = {
  id: string;
  kode: string;
  opdId: string;
  kategoriNama: string;
  alamat: string | null;
  status: StatusAduan;
  disposisiPada: string;
  mulaiDikerjakanPada: string | null;
  selesaiPada: string | null;
  /** Tanggal YYYY-MM-DD. */
  targetSelesai: string | null;
  /** Keputusan bukti pertama yang sudah dinilai. */
  buktiPertama: "lolos" | "perlu_tinjau" | "gagal" | null;
  rataBintang: number | null;
  jumlahBintang: number;
  /** Waktu warga pertama kali melapor lagi (Belum beres / laporan baru di titik sama). */
  laporanUlangPada: string | null;
};

export type BarisKinerjaOpd = {
  opdId: string;
  ditangani: number;
  /** Hari rata-rata dari disposisi sampai mulai dikerjakan; null bila belum ada data. */
  rataRespons: number | null;
  /** 0–100; null bila belum ada bukti yang dinilai. */
  persenLolos: number | null;
  laporanUlang: number;
  kepuasan: number | null;
  lewatBatas: number;
};

const HARI_MS = 86_400_000;
const STATUS_TUNTAS: StatusAduan[] = ["selesai", "selesai_terverifikasi", "ditolak"];

const tanggalJakarta = (d: string | Date) =>
  new Date(d).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

export function selisihHariDesimal(dari: string, sampai: string): number {
  return (new Date(sampai).getTime() - new Date(dari).getTime()) / HARI_MS;
}

export function lewatBatasWaktu(f: FaktaKinerja, hariIni: string): boolean {
  if (!f.targetSelesai) return false;
  if (f.selesaiPada) return tanggalJakarta(f.selesaiPada) > f.targetSelesai;
  return !STATUS_TUNTAS.includes(f.status) && hariIni > f.targetSelesai;
}

/** Ringkas fakta aduan menjadi metrik per OPD. Rata-rata bintang ditimbang jumlah penilaian. */
export function hitungKinerja(fakta: FaktaKinerja[], hariIni: string): Map<string, BarisKinerjaOpd> {
  const hasil = new Map<string, BarisKinerjaOpd>();
  const akum = new Map<string, { respons: number[]; dinilai: number; lolos: number; bintang: number; nBintang: number }>();
  for (const f of fakta) {
    let b = hasil.get(f.opdId);
    let a = akum.get(f.opdId);
    if (!b || !a) {
      b = { opdId: f.opdId, ditangani: 0, rataRespons: null, persenLolos: null, laporanUlang: 0, kepuasan: null, lewatBatas: 0 };
      a = { respons: [], dinilai: 0, lolos: 0, bintang: 0, nBintang: 0 };
      hasil.set(f.opdId, b);
      akum.set(f.opdId, a);
    }
    b.ditangani++;
    if (f.mulaiDikerjakanPada) a.respons.push(Math.max(0, selisihHariDesimal(f.disposisiPada, f.mulaiDikerjakanPada)));
    if (f.buktiPertama) {
      a.dinilai++;
      if (f.buktiPertama === "lolos") a.lolos++;
    }
    if (f.laporanUlangPada) b.laporanUlang++;
    if (f.rataBintang !== null && f.jumlahBintang > 0) {
      a.bintang += f.rataBintang * f.jumlahBintang;
      a.nBintang += f.jumlahBintang;
    }
    if (lewatBatasWaktu(f, hariIni)) b.lewatBatas++;
  }
  for (const [id, b] of hasil) {
    const a = akum.get(id)!;
    b.rataRespons = a.respons.length ? a.respons.reduce((s, x) => s + x, 0) / a.respons.length : null;
    b.persenLolos = a.dinilai ? Math.round((a.lolos / a.dinilai) * 100) : null;
    b.kepuasan = a.nBintang ? a.bintang / a.nBintang : null;
  }
  return hasil;
}

/** Metrik gabungan seluruh OPD untuk kartu KPI. */
export function ringkasKinerja(fakta: FaktaKinerja[], hariIni: string) {
  const semua = hitungKinerja(fakta.map((f) => ({ ...f, opdId: "*" })), hariIni).get("*");
  return {
    rataRespons: semua?.rataRespons ?? null,
    persenLolos: semua?.persenLolos ?? null,
    laporanUlang: semua?.laporanUlang ?? 0,
    lewatBatas: semua?.lewatBatas ?? 0,
  };
}

/** Rata-rata waktu respons per OPD per bulan (kunci YYYY-MM) untuk `bulan` terakhir. */
export function trenRespons(fakta: FaktaKinerja[], bulan: string[]): Map<string, (number | null)[]> {
  const kumpul = new Map<string, number[][]>();
  for (const f of fakta) {
    if (!f.mulaiDikerjakanPada) continue;
    const idx = bulan.indexOf(tanggalJakarta(f.disposisiPada).slice(0, 7));
    if (idx < 0) continue;
    const per = kumpul.get(f.opdId) ?? bulan.map(() => []);
    per[idx].push(Math.max(0, selisihHariDesimal(f.disposisiPada, f.mulaiDikerjakanPada)));
    kumpul.set(f.opdId, per);
  }
  return new Map(
    [...kumpul].map(([id, per]) => [id, per.map((x) => (x.length ? x.reduce((s, v) => s + v, 0) / x.length : null))]),
  );
}

/** Daftar kunci bulan YYYY-MM, `n` bulan terakhir sampai bulan `hariIni`. */
export function bulanTerakhir(hariIni: string, n: number): string[] {
  const [t, b] = hariIni.split("-").map(Number);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(t, b - 1 - (n - 1 - i), 1));
    return d.toISOString().slice(0, 7);
  });
}
