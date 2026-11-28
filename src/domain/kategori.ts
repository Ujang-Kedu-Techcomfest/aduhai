export const KODE_KATEGORI = [
  "jalan_jembatan",
  "drainase",
  "trotoar",
  "lampu_penerangan",
  "rambu_marka",
  "pohon_taman",
  "halte",
  "taman_bermain",
] as const;

export type KodeKategori = (typeof KODE_KATEGORI)[number];
