import type { StatusAduan } from "./status";

export type JenisTindakan = "verifikasi" | "pengerjaan" | "bukti" | "tanggapan";

export const LABEL_JENIS: Record<JenisTindakan, string> = {
  verifikasi: "Verifikasi & disposisi",
  pengerjaan: "Pengerjaan OPD",
  bukti: "Verifikasi bukti",
  tanggapan: "Tanggapan warga",
};

/** Status tujuan → jenis tindakan (untuk filter Log Aktivitas). */
export const STATUS_PER_JENIS: Record<JenisTindakan, StatusAduan[]> = {
  verifikasi: ["menunggu_verifikasi", "didisposisikan", "ditolak"],
  pengerjaan: ["dikerjakan", "menunggu_cek_bukti"],
  bukti: ["selesai", "perlu_tinjau_bukti", "foto_ulang"],
  tanggapan: ["selesai_terverifikasi", "dibuka_kembali"],
};

/** Kalimat tindakan dari satu baris riwayat status. `opd` = singkatan OPD tujuan aduan. */
export function kalimatTindakan(dari: StatusAduan | null, ke: StatusAduan, opd: string | null): string {
  switch (ke) {
    case "menunggu_verifikasi":
      return dari === null ? "Membuat aduan dari laporan warga" : "Mengembalikan aduan ke admin";
    case "didisposisikan":
      return opd ? `Mendisposisikan aduan ke ${opd}` : "Mendisposisikan aduan";
    case "ditolak":
      return "Menolak aduan";
    case "dikerjakan":
      return dari === "menunggu_cek_bukti" ? "Bukti tidak lolos cek, aduan dikerjakan ulang" : "Mulai mengerjakan aduan";
    case "menunggu_cek_bukti":
      return "Mengunggah bukti perbaikan";
    case "perlu_tinjau_bukti":
      return "Cek AI ragu, bukti perlu ditinjau admin";
    case "foto_ulang":
      return "Verifikasi bukti: minta foto ulang";
    case "selesai":
      return dari === "perlu_tinjau_bukti" ? "Verifikasi bukti: sahkan selesai" : "Bukti lolos cek, aduan selesai";
    case "selesai_terverifikasi":
      return "Masa tanggapan berakhir, aduan terverifikasi selesai";
    case "dibuka_kembali":
      return "Aduan dibuka kembali";
  }
}

export const LABEL_PERAN: Record<"sistem" | "admin" | "operator" | "petugas" | "warga", string> = {
  sistem: "Sistem",
  admin: "Admin",
  operator: "Operator OPD",
  petugas: "Petugas lapangan",
  warga: "Warga",
};
