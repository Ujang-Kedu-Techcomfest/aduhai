import type { StatusAduan } from "@/domain/status";

export type VarianStatus =
  | "sukses"
  | "menunggu"
  | "info"
  | "dikerjakan"
  | "bahaya"
  | "eskalasi";

export type TampilanStatus = {
  label: string;
  varian: VarianStatus;
};

/**
 * Pemetaan status aduan ke label Indonesia dan varian warna resmi
 * sesuai GAMBARAN.md §3.1 dan DESIGN.md §2.1.
 */
export const STATUS_TAMPILAN: Record<StatusAduan, TampilanStatus> = {
  menunggu_verifikasi: { label: "Menunggu Verifikasi", varian: "menunggu" },
  ditolak: { label: "Ditolak", varian: "bahaya" },
  didisposisikan: { label: "Didisposisikan", varian: "info" },
  dikerjakan: { label: "Dalam Pengerjaan", varian: "dikerjakan" },
  menunggu_cek_bukti: { label: "Menunggu Hasil Cek", varian: "menunggu" },
  perlu_tinjau_bukti: { label: "Bukti Perlu Ditinjau", varian: "menunggu" },
  foto_ulang: { label: "Foto Ulang", varian: "bahaya" },
  selesai: { label: "Selesai", varian: "sukses" },
  selesai_terverifikasi: { label: "Selesai Terverifikasi", varian: "sukses" },
  dibuka_kembali: { label: "Dibuka Kembali", varian: "bahaya" },
};

export function getTampilanStatus(status: StatusAduan): TampilanStatus {
  return STATUS_TAMPILAN[status];
}
