import type { StatusAduan } from "./status";

export type JenisTindakan = "verifikasi" | "pengerjaan" | "bukti" | "tanggapan" | "perpanjangan" | "akun" | "pengaturan";

export const JENIS_TINDAKAN: JenisTindakan[] = ["verifikasi", "pengerjaan", "bukti", "tanggapan", "perpanjangan", "akun", "pengaturan"];

export const LABEL_JENIS: Record<JenisTindakan, string> = {
  verifikasi: "Verifikasi & disposisi",
  pengerjaan: "Pengerjaan OPD",
  bukti: "Verifikasi bukti",
  tanggapan: "Tanggapan warga",
  perpanjangan: "Perpanjangan & kendala",
  akun: "Akun, warga & OPD",
  pengaturan: "Pengaturan",
};

/**
 * Kode tindakan yang ditulis ke `log_aktivitas` (aksi di luar perubahan status; status ada di `riwayat_status`,
 * pengaturan di `riwayat_pengaturan`).
 */
export type KodeTindakan =
  | "koreksi_aduan"
  | "abaikan_kandidat_duplikat"
  | "ajukan_perpanjangan"
  | "putuskan_perpanjangan"
  | "laporkan_kendala"
  | "tindaklanjuti_kendala"
  | "buat_akun_dinas"
  | "ubah_petugas"
  | "aktifkan_akun"
  | "nonaktifkan_akun"
  | "tangguhkan_warga"
  | "pulihkan_warga"
  | "daftarkan_warga"
  | "hapus_data_warga"
  | "ganti_petugas"
  | "buat_opd"
  | "ubah_opd"
  | "aktifkan_opd"
  | "nonaktifkan_opd";

/** Jenis filter per kode tindakan `log_aktivitas`. Jenis `pengaturan` berasal dari `riwayat_pengaturan`. */
export const TINDAKAN_PER_JENIS: Record<JenisTindakan, KodeTindakan[]> = {
  verifikasi: ["koreksi_aduan", "abaikan_kandidat_duplikat"],
  pengerjaan: ["ganti_petugas"],
  bukti: [],
  tanggapan: [],
  perpanjangan: ["ajukan_perpanjangan", "putuskan_perpanjangan", "laporkan_kendala", "tindaklanjuti_kendala"],
  akun: [
    "buat_akun_dinas", "ubah_petugas", "aktifkan_akun", "nonaktifkan_akun", "tangguhkan_warga", "pulihkan_warga",
    "daftarkan_warga", "hapus_data_warga", "buat_opd", "ubah_opd", "aktifkan_opd", "nonaktifkan_opd",
  ],
  pengaturan: [],
};

/** Kalimat tindakan dari satu baris `log_aktivitas`. Kode tak dikenal dikembalikan apa adanya. */
export function kalimatAktivitas(tindakan: string, objekLabel: string | null, rincian: Record<string, unknown> | null): string {
  const hari = typeof rincian?.tambahanHari === "number" ? ` ${rincian.tambahanHari} hari` : "";
  switch (tindakan as KodeTindakan) {
    case "koreksi_aduan":
      return "Mengoreksi kategori atau keparahan aduan";
    case "abaikan_kandidat_duplikat":
      return "Mengabaikan kandidat duplikat";
    case "ajukan_perpanjangan":
      return `Mengajukan perpanjangan${hari}`;
    case "putuskan_perpanjangan":
      return `${rincian?.setujui ? "Menyetujui" : "Menolak"} perpanjangan${hari}`;
    case "laporkan_kendala":
      return "Melaporkan kendala di lapangan";
    case "tindaklanjuti_kendala":
      return "Menandai kendala sudah ditindaklanjuti";
    case "buat_akun_dinas":
      return `Membuat akun ${rincian?.role === "petugas" ? "petugas" : "operator"}${objekLabel ? ` ${objekLabel}` : ""}`;
    case "ubah_petugas":
      return `Mengubah data petugas${objekLabel ? ` ${objekLabel}` : ""}`;
    case "aktifkan_akun":
      return `Mengaktifkan akun${objekLabel ? ` ${objekLabel}` : ""}`;
    case "nonaktifkan_akun":
      return `Menonaktifkan akun${objekLabel ? ` ${objekLabel}` : ""}`;
    case "tangguhkan_warga":
      return `Menangguhkan akun warga${objekLabel ? ` ${objekLabel}` : ""}`;
    case "pulihkan_warga":
      return `Memulihkan akun warga${objekLabel ? ` ${objekLabel}` : ""}`;
    case "ganti_petugas":
      return typeof rincian?.petugasLama === "string" && typeof rincian?.petugasBaru === "string"
        ? `Mengganti petugas ${rincian.petugasLama} dengan ${rincian.petugasBaru}`
        : "Mengganti petugas aduan";
    case "daftarkan_warga":
      return "Mendaftarkan akun warga atas permintaan warga";
    case "hapus_data_warga":
      return "Menghapus data pribadi warga atas permintaan warga";
    case "buat_opd":
      return `Menambah OPD${objekLabel ? ` ${objekLabel}` : ""}`;
    case "ubah_opd":
      return `Mengubah data OPD${objekLabel ? ` ${objekLabel}` : ""}`;
    case "aktifkan_opd":
      return `Mengaktifkan OPD${objekLabel ? ` ${objekLabel}` : ""}`;
    case "nonaktifkan_opd":
      return `Menonaktifkan OPD${objekLabel ? ` ${objekLabel}` : ""}`;
    default:
      return tindakan;
  }
}

/** Status tujuan → jenis tindakan (untuk filter Log Aktivitas). */
export const STATUS_PER_JENIS: Record<JenisTindakan, StatusAduan[]> = {
  verifikasi: ["menunggu_verifikasi", "didisposisikan", "ditolak"],
  pengerjaan: ["dikerjakan", "menunggu_cek_bukti"],
  bukti: ["selesai", "perlu_tinjau_bukti", "foto_ulang"],
  tanggapan: ["selesai_terverifikasi", "dibuka_kembali"],
  perpanjangan: [],
  akun: [],
  pengaturan: [],
};

/**
 * Kalimat tindakan dari satu baris riwayat status. `opd` = singkatan OPD tujuan aduan. `catatan` dipakai untuk
 * mengenali penggabungan aduan (status `ditolak` dengan catatan "Digabung ke ...").
 */
export function kalimatTindakan(dari: StatusAduan | null, ke: StatusAduan, opd: string | null, catatan?: string | null): string {
  switch (ke) {
    case "menunggu_verifikasi":
      return dari === null ? "Membuat aduan dari laporan warga" : "Mengembalikan aduan ke admin";
    case "didisposisikan":
      if (dari === "didisposisikan") return opd ? `Mengubah disposisi aduan ke ${opd}` : "Mengubah disposisi aduan";
      return opd ? `Mendisposisikan aduan ke ${opd}` : "Mendisposisikan aduan";
    case "ditolak":
      return catatan?.startsWith("Digabung ke ") ? "Menggabungkan aduan ke aduan lain" : "Menolak aduan";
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
