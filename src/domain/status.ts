export const STATUS_ADUAN = [
  "menunggu_verifikasi",
  "ditolak",
  "didisposisikan",
  "dikerjakan",
  "menunggu_cek_bukti",
  "perlu_tinjau_bukti",
  "foto_ulang",
  "selesai",
  "selesai_terverifikasi",
  "dibuka_kembali",
] as const;

export type StatusAduan = (typeof STATUS_ADUAN)[number];
export type Aktor = "sistem" | "admin" | "operator" | "petugas" | "warga";

type Transisi = [dari: StatusAduan | null, ke: StatusAduan];

// Sumber kebenaran: spec §7 dan §16 (tidak ada buka kembali; dibuka_kembali lama hanya bisa diselesaikan petugas). Transisi lain ditolak.
const TABEL_TRANSISI: Record<Aktor, Transisi[]> = {
  sistem: [
    [null, "menunggu_verifikasi"],
    ["menunggu_cek_bukti", "selesai"],
    ["menunggu_cek_bukti", "perlu_tinjau_bukti"],
    ["menunggu_cek_bukti", "dikerjakan"],
    ["selesai", "selesai_terverifikasi"],
  ],
  admin: [
    // Self-loop dibuka_kembali -> dibuka_kembali dari spec §7 sengaja dikecualikan (no-op, tidak mengubah status).
    ["menunggu_verifikasi", "didisposisikan"],
    ["menunggu_verifikasi", "ditolak"],
    ["perlu_tinjau_bukti", "selesai"],
    ["perlu_tinjau_bukti", "foto_ulang"],
  ],
  operator: [
    ["didisposisikan", "dikerjakan"],
    ["didisposisikan", "menunggu_verifikasi"],
  ],
  petugas: [
    ["dikerjakan", "menunggu_cek_bukti"],
    ["foto_ulang", "menunggu_cek_bukti"],
    ["dibuka_kembali", "menunggu_cek_bukti"],
  ],
  warga: [],
};

export class TransisiTidakSahError extends Error {
  constructor(
    readonly dari: StatusAduan | null,
    readonly ke: StatusAduan,
    readonly aktor: Aktor,
  ) {
    super(`Transisi tidak sah: ${dari ?? "(baru)"} -> ${ke} oleh ${aktor}`);
    this.name = "TransisiTidakSahError";
  }
}

export function bolehTransisi(
  dari: StatusAduan | null,
  ke: StatusAduan,
  aktor: Aktor,
): boolean {
  return TABEL_TRANSISI[aktor].some(([d, k]) => d === dari && k === ke);
}

export function assertTransisi(
  dari: StatusAduan | null,
  ke: StatusAduan,
  aktor: Aktor,
): void {
  if (!bolehTransisi(dari, ke, aktor)) {
    throw new TransisiTidakSahError(dari, ke, aktor);
  }
}

/**
 * Spec §7/§16: catatan wajib untuk operator yang mengembalikan disposisi
 * (didisposisikan -> menunggu_verifikasi, alasan wajib) dan untuk keputusan
 * admin atas bukti yang diragukan AI (keluar dari perlu_tinjau_bukti).
 */
export function catatanWajib(
  dari: StatusAduan | null,
  ke: StatusAduan,
  aktor: Aktor,
): boolean {
  if (aktor === "operator") {
    return dari === "didisposisikan" && ke === "menunggu_verifikasi";
  }
  if (aktor === "admin") {
    return dari === "perlu_tinjau_bukti";
  }
  return false;
}

/**
 * SATU aturan "tanpa sisa hari / tidak lewat batas" untuk semua perhitungan batas waktu (sisa hari petugas dan
 * operator, lewat batas di dashboard admin, kinerja, beranda operator, daftar petugas, notifikasi). Mengikuti saklar
 * Pengaturan "Jam berhenti saat bukti diperiksa":
 * - nyala (bawaan): `menunggu_cek_bukti` dan `perlu_tinjau_bukti` dibekukan, jadi dikecualikan;
 * - mati: kedua status itu dihitung berjalan (ada sisa hari, bisa lewat batas).
 * `ditolak`, `selesai`, `selesai_terverifikasi` selalu dikecualikan.
 */
export function statusTanpaSisa(jamBerhentiSaatCek: boolean): StatusAduan[] {
  const s: StatusAduan[] = ["ditolak", "selesai", "selesai_terverifikasi"];
  return jamBerhentiSaatCek ? [...s, "menunggu_cek_bukti", "perlu_tinjau_bukti"] : s;
}

/**
 * Bukti disahkan admin (bukan lolos otomatis): tepat sebelum `selesai` terakhir, aduan ada di `perlu_tinjau_bukti`.
 * `riwayat` urut dari yang terlama.
 */
export function buktiDisahkanAdmin(riwayat: ReadonlyArray<{ ke: StatusAduan }>): boolean {
  const i = riwayat.map((r) => r.ke).lastIndexOf("selesai");
  return i > 0 && riwayat[i - 1].ke === "perlu_tinjau_bukti";
}
