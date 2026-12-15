import type { TingkatPrioritas } from "@/domain/prioritas";
import type { StatusAduan } from "@/domain/status";

/**
 * Aturan titik peta untuk SEMUA peran (tamu, warga, admin, OPD, petugas):
 * warna = tingkat urgensi, ikon di dalam titik = status, cincin (isi putih) = belum terverifikasi,
 * dan aduan selesai tidak ditampilkan kecuali diminta lewat filter.
 */
export const WARNA_URGENSI: Record<TingkatPrioritas, string> = {
  kritis: "#D92D20",
  tinggi: "#EA6C0A",
  sedang: "#F0A500",
  rendah: "#5B6B82",
};

export const LABEL_URGENSI: Record<TingkatPrioritas, string> = {
  kritis: "Kritis",
  tinggi: "Tinggi",
  sedang: "Sedang",
  rendah: "Rendah",
};

export const URUTAN_URGENSI: TingkatPrioritas[] = ["kritis", "tinggi", "sedang", "rendah"];

const SELESAI = new Set<StatusAduan>(["selesai", "selesai_terverifikasi"]);

export function adalahSelesai(status: StatusAduan): boolean {
  return SELESAI.has(status);
}

export function adalahBelumTerverifikasi(status: StatusAduan): boolean {
  return status === "menunggu_verifikasi";
}

/** Zoom mulai tampilnya ikon status di dalam titik. */
export const ZOOM_IKON_STATUS = 14.5;
