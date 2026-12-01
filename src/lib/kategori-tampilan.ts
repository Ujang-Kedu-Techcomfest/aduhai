import type { KodeKategori } from "@/domain/kategori";

/** Nama tampilan kategori (sama dengan seed `scripts/data/semarang.ts`). */
export const NAMA_KATEGORI: Record<KodeKategori, string> = {
  jalan_jembatan: "Jalan & Jembatan",
  drainase: "Drainase & Saluran",
  trotoar: "Trotoar",
  lampu_penerangan: "Lampu Penerangan",
  rambu_marka: "Rambu & Marka",
  pohon_taman: "Pohon & Taman",
  halte: "Halte",
  taman_bermain: "Taman Bermain",
};
