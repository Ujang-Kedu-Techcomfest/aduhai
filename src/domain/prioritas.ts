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

export function tingkatPrioritas(skor: number): TingkatPrioritas {
  if (skor >= 80) return "kritis";
  if (skor >= 60) return "tinggi";
  if (skor >= 40) return "sedang";
  return "rendah";
}
