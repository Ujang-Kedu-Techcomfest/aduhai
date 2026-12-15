import type { StatusAduan } from "@/domain/status";

/** Lima tahap yang dilihat warga & publik (GAMBARAN.md §3.1). */
export const TAHAP_WARGA = [
  "Dilaporkan",
  "Diverifikasi",
  "Ditangani dinas",
  "Selesai",
  "Dinilai warga",
] as const;

/**
 * Posisi aduan di jalur warga, 1 sampai 5. `null` bila aduan ditolak (keluar dari jalur).
 * Dilaporkan = menunggu verifikasi admin; Diverifikasi = sudah diteruskan ke dinas.
 */
export function tahapWarga(status: StatusAduan): number | null {
  switch (status) {
    case "ditolak":
      return null;
    case "menunggu_verifikasi":
      return 1;
    case "didisposisikan":
      return 2;
    case "dikerjakan":
    case "menunggu_cek_bukti":
    case "perlu_tinjau_bukti":
    case "foto_ulang":
    case "dibuka_kembali":
      return 3;
    case "selesai":
      return 4;
    case "selesai_terverifikasi":
      return 5;
  }
}

/**
 * Kalimat posisi aduan SAAT INI untuk kartu ("Tahap 5/5: Menunggu penilaian warga"), bukan nama tahap.
 * Nama di TAHAP_WARGA tetap dipakai untuk garis waktu/legenda tahap.
 */
export const KETERANGAN_TAHAP_KINI = [
  "Menunggu verifikasi admin",
  "Diteruskan ke dinas",
  "Sedang ditangani dinas",
  "Selesai diperbaiki",
  "Menunggu penilaian warga",
] as const;
