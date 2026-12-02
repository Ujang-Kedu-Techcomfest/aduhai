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
  dekatLokasiPenting: boolean;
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
  const fLokasi = i.dekatLokasiPenting ? 1 : 0;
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

let ambangAktif: AmbangTingkat = AMBANG_BAWAAN;

/** Ambang dari Pengaturan › Prioritas; diisi layout akar (server & klien) agar seluruh aplikasi seragam. */
export function aturAmbangAktif(a: AmbangTingkat) {
  if (a.kritis > a.tinggi && a.tinggi > a.sedang && a.sedang > 0) ambangAktif = a;
}

export function ambangPrioritasAktif(): AmbangTingkat {
  return ambangAktif;
}

export function tingkatPrioritas(skor: number, ambang: AmbangTingkat = ambangAktif): TingkatPrioritas {
  if (skor >= ambang.kritis) return "kritis";
  if (skor >= ambang.tinggi) return "tinggi";
  if (skor >= ambang.sedang) return "sedang";
  return "rendah";
}
