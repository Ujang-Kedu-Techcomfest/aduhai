export type BobotPrioritas = {
  keparahan: number;
  lokasiPenting: number;
  pelapor: number;
  umur: number;
};

export const BOBOT_BAWAAN: BobotPrioritas = {
  keparahan: 40,
  lokasiPenting: 20,
  pelapor: 20,
  umur: 20,
};

export type TingkatPrioritas = "kritis" | "tinggi" | "sedang" | "rendah";

type InputPrioritas = {
  keparahan: 1 | 2 | 3 | 4 | 5;
  /** Faktor lokasi 0..1 = max(tambahan_skor lokasi penting yang mencakup) ÷ 30. Didahulukan atas `dekatLokasiPenting`. */
  faktorLokasi?: number;
  /** Lama (data contoh/seed): true = faktor 1, false = 0. */
  dekatLokasiPenting?: boolean;
  jumlahPelapor: number;
  umurHari: number;
};

export function hitungSkorPrioritas(
  i: InputPrioritas,
  bobot: BobotPrioritas = BOBOT_BAWAAN,
): number {
  const total = bobot.keparahan + bobot.lokasiPenting + bobot.pelapor + bobot.umur;
  if (!(total > 0)) {
    throw new Error("Jumlah bobot prioritas harus lebih dari 0");
  }
  const fKeparahan = (i.keparahan - 1) / 4;
  const fLokasi = Math.min(Math.max(i.faktorLokasi ?? (i.dekatLokasiPenting ? 1 : 0), 0), 1);
  const fPelapor = Math.min((i.jumlahPelapor - 1) / 4, 1);
  const fUmur = Math.min(Math.max(i.umurHari, 0) / 14, 1);
  const jumlah =
    bobot.keparahan * fKeparahan +
    bobot.lokasiPenting * fLokasi +
    bobot.pelapor * fPelapor +
    bobot.umur * fUmur;
  return Math.round((100 * jumlah) / total);
}

/** Skor minimum tiap tingkat (Pengaturan › Prioritas). */
export type AmbangTingkat = { kritis: number; tinggi: number; sedang: number };
export const AMBANG_BAWAAN: AmbangTingkat = { kritis: 80, tinggi: 60, sedang: 40 };

/** Tingkat dari skor. `ambang` wajib (server: dari `bacaPengaturan`); komponen klien memakai `tingkatPrioritasKlien`. */
export function tingkatPrioritas(skor: number, ambang: AmbangTingkat): TingkatPrioritas {
  if (skor >= ambang.kritis) return "kritis";
  if (skor >= ambang.tinggi) return "tinggi";
  if (skor >= ambang.sedang) return "sedang";
  return "rendah";
}
