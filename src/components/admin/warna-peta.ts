import type { VarianStatus } from "@/lib/status-tampilan";

/** Warna titik peta = warna teks status (DESIGN.md §2.1). Modul ringan: aman diimpor tanpa memuat MapLibre. */
export const WARNA_VARIAN: Record<VarianStatus, string> = {
  menunggu: "#A16207",
  info: "#0F2C59",
  dikerjakan: "#1D4ED8",
  sukses: "#15803D",
  bahaya: "#B91C1C",
  eskalasi: "#7F1D1D",
};
