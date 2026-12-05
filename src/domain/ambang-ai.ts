/** Ambang keyakinan AI tiga tingkat (keputusan 07 poin 7). Hanya nilai-nilai ini yang boleh disimpan. */
export const AMBANG_AI = [
  { kunci: "sedang", nilai: 0.65, label: "Sedang" },
  { kunci: "tinggi", nilai: 0.75, label: "Tinggi" },
  { kunci: "sangat_tinggi", nilai: 0.85, label: "Sangat tinggi" },
] as const;

export type TingkatAmbangAi = (typeof AMBANG_AI)[number]["kunci"];

const TOLERANSI = 1e-4; // kolom `real` (float4) membaca balik 0,65 dengan sedikit selisih

/** Sah bila sama dengan salah satu dari tiga nilai (toleransi float). */
export function ambangAiSah(nilai: number): boolean {
  return Number.isFinite(nilai) && AMBANG_AI.some((a) => Math.abs(a.nilai - nilai) < TOLERANSI);
}

/** Tingkat terdekat (nilai lama di luar himpunan dipetakan hanya untuk tampilan; seri → lebih ketat). */
export function tingkatAmbangAi(nilai: number): TingkatAmbangAi {
  let terbaik: (typeof AMBANG_AI)[number] = AMBANG_AI[0];
  let jarak = Infinity;
  for (const a of AMBANG_AI) {
    const j = Math.round(Math.abs(a.nilai - nilai) * 1e6);
    if (j <= jarak) {
      jarak = j;
      terbaik = a;
    }
  }
  return terbaik.kunci;
}

export function nilaiAmbangAi(kunci: TingkatAmbangAi): number {
  return AMBANG_AI.find((a) => a.kunci === kunci)!.nilai;
}

/** Label tingkat untuk nilai (dipetakan ke terdekat bila nilai lama tidak sah). */
export function labelAmbangAi(nilai: number): string {
  const k = tingkatAmbangAi(nilai);
  return AMBANG_AI.find((a) => a.kunci === k)!.label;
}
