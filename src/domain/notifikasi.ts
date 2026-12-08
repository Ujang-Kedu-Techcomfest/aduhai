import type { Role } from "@/lib/role";

/*
 * Satu sumber aturan notifikasi per role penerima: kategori (tab di Figma), pemetaan `jenis` → kategori,
 * dan preferensi (`profil.pref_notifikasi`, jsonb datar `{ kunci: boolean }`). Penulis (`src/server/dal/notifikasi.ts`)
 * dan pembaca memakai modul ini; jangan menyalin pemetaan di tempat lain.
 */

export const KATEGORI_NOTIFIKASI = {
  admin: ["laporan", "verifikasi_bukti", "persetujuan", "batas_waktu"],
  operator: ["tugas", "hasil_cek", "keputusan_admin"],
  petugas: ["tugas", "hasil_cek", "keputusan_admin"],
  warga: ["status", "penilaian"],
} as const satisfies Record<Role, readonly string[]>;

export type KategoriNotifikasi<R extends Role = Role> = (typeof KATEGORI_NOTIFIKASI)[R][number];

type DefPref = { bawaan: boolean; wajib?: true };

/**
 * Kunci preferensi per role. `wajib`: selalu dikirim (dibaca sebagai `true`), tidak bisa dimatikan.
 * Admin: kunci dan bawaan sama dengan format tim (termasuk saluran browser/email/whatsapp yang belum dipakai
 * penulis in-app); notifikasi aksi admin (bukti perlu ditinjau, perpanjangan) wajib.
 */
export const PREF_NOTIFIKASI = {
  admin: {
    laporanBaru: { bawaan: true },
    laporanKritis: { bawaan: true },
    buktiDitinjau: { bawaan: true, wajib: true },
    perpanjangan: { bawaan: true, wajib: true },
    lewatBatas: { bawaan: true },
    ringkasanHarian: { bawaan: false },
    browser: { bawaan: true },
    email: { bawaan: true },
    whatsapp: { bawaan: false },
  },
  operator: {
    tugasBaru: { bawaan: true },
    fotoUlang: { bawaan: true },
    hasilCek: { bawaan: true },
    batasWaktu: { bawaan: true },
    kendalaPetugas: { bawaan: true },
  },
  petugas: {
    tugasBaru: { bawaan: true, wajib: true },
    fotoUlang: { bawaan: true, wajib: true },
    hasilCek: { bawaan: true },
    batasWaktu: { bawaan: true },
  },
  warga: {
    statusLaporan: { bawaan: true },
    penilaian: { bawaan: true },
  },
} as const satisfies { [R in Role]: Record<string, DefPref> };

export type KunciPrefNotifikasi<R extends Role = Role> = keyof (typeof PREF_NOTIFIKASI)[R] & string;
export type PrefNotifikasiPeran<R extends Role = Role> = Record<KunciPrefNotifikasi<R>, boolean>;

type DefJenis<R extends Role> = { kategori: KategoriNotifikasi<R>; pref?: KunciPrefNotifikasi<R> };

/** Jenis notifikasi yang dikenal per role penerima. Jenis tak dikenal: kategori pertama role, tanpa preferensi. */
const JENIS: { [R in Role]: Record<string, DefJenis<R>> } = {
  admin: {
    laporan_baru: { kategori: "laporan", pref: "laporanBaru" },
    laporan_kritis: { kategori: "laporan", pref: "laporanKritis" },
    ringkasan_harian: { kategori: "laporan", pref: "ringkasanHarian" },
    aduan_dibuka_kembali: { kategori: "laporan" },
    aduan_dikembalikan: { kategori: "laporan", pref: "laporanBaru" },
    bukti_ditinjau: { kategori: "verifikasi_bukti", pref: "buktiDitinjau" },
    perpanjangan: { kategori: "persetujuan", pref: "perpanjangan" },
    lewat_batas: { kategori: "batas_waktu", pref: "lewatBatas" },
  },
  operator: {
    aduan_disposisi: { kategori: "tugas", pref: "tugasBaru" },
    // Admin memindahkan aduan ke OPD lain sebelum diterima: selalu dikirim (tugas hilang dari daftar OPD).
    disposisi_dipindah: { kategori: "keputusan_admin" },
    lewat_batas: { kategori: "tugas", pref: "batasWaktu" },
    pengingat_batas: { kategori: "tugas", pref: "batasWaktu" },
    kendala: { kategori: "tugas", pref: "kendalaPetugas" },
    aduan_selesai: { kategori: "hasil_cek", pref: "hasilCek" },
    tanggapan: { kategori: "hasil_cek", pref: "hasilCek" },
    foto_ulang: { kategori: "keputusan_admin", pref: "fotoUlang" },
    aduan_dibuka_kembali: { kategori: "keputusan_admin", pref: "hasilCek" },
    keputusan_perpanjangan: { kategori: "keputusan_admin" },
    laporan_ulang: { kategori: "hasil_cek", pref: "hasilCek" },
    akun_dinonaktifkan: { kategori: "keputusan_admin" },
    akun_dipulihkan: { kategori: "keputusan_admin" },
  },
  petugas: {
    tugas_baru: { kategori: "tugas", pref: "tugasBaru" },
    lewat_batas: { kategori: "tugas", pref: "batasWaktu" },
    pengingat_batas: { kategori: "tugas", pref: "batasWaktu" },
    aduan_selesai: { kategori: "hasil_cek", pref: "hasilCek" },
    bukti_ditinjau: { kategori: "hasil_cek", pref: "hasilCek" },
    foto_ulang: { kategori: "keputusan_admin", pref: "fotoUlang" },
    tindak_lanjut_kendala: { kategori: "tugas" },
    tanggapan: { kategori: "hasil_cek", pref: "hasilCek" },
    akun_dinonaktifkan: { kategori: "keputusan_admin" },
    akun_dipulihkan: { kategori: "keputusan_admin" },
  },
  warga: {
    laporan_diterima: { kategori: "status", pref: "statusLaporan" },
    laporan_diteruskan: { kategori: "status", pref: "statusLaporan" },
    laporan_ditolak: { kategori: "status", pref: "statusLaporan" },
    laporan_digabung: { kategori: "status", pref: "statusLaporan" },
    aduan_dikerjakan: { kategori: "status", pref: "statusLaporan" },
    aduan_selesai: { kategori: "penilaian", pref: "penilaian" },
    masa_penilaian: { kategori: "penilaian", pref: "penilaian" },
    akun_ditangguhkan: { kategori: "status" },
    akun_dipulihkan: { kategori: "status" },
  },
};

function defJenis<R extends Role>(peran: R, jenis: string): DefJenis<R> | undefined {
  return Object.hasOwn(JENIS[peran], jenis) ? JENIS[peran][jenis] : undefined;
}

/** Kategori (tab) notifikasi `jenis` untuk penerima ber-role `peran`. */
export function kategoriNotifikasi<R extends Role>(peran: R, jenis: string): KategoriNotifikasi<R> {
  return defJenis(peran, jenis)?.kategori ?? (KATEGORI_NOTIFIKASI[peran][0] as KategoriNotifikasi<R>);
}

/** Jenis yang dikenal dalam satu kategori (dipakai untuk baris lama yang `kategori`-nya kosong). */
export function jenisDalamKategori<R extends Role>(peran: R, kategori: KategoriNotifikasi<R>): string[] {
  return Object.entries(JENIS[peran])
    .filter(([, d]) => d.kategori === kategori)
    .map(([j]) => j);
}

export function adalahKategori<R extends Role>(peran: R, nilai: string): nilai is KategoriNotifikasi<R> {
  return (KATEGORI_NOTIFIKASI[peran] as readonly string[]).includes(nilai);
}

/** Kunci preferensi yang mengatur `jenis` untuk `peran`; `null` bila selalu dikirim. */
export function kunciPrefJenis<R extends Role>(peran: R, jenis: string): KunciPrefNotifikasi<R> | null {
  return defJenis(peran, jenis)?.pref ?? null;
}

/** Aturan kirim untuk `jenis`: `null` = selalu dikirim (tanpa kunci atau kunci wajib). */
export function aturanPref(peran: Role, jenis: string): { kunci: string; bawaan: boolean } | null {
  const kunci = kunciPrefJenis(peran, jenis);
  if (!kunci) return null;
  const d = (PREF_NOTIFIKASI[peran] as Record<string, DefPref>)[kunci];
  return d.wajib ? null : { kunci, bawaan: d.bawaan };
}

function objek(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

/** Preferensi lengkap role dari jsonb tersimpan: bawaan untuk kunci kosong/bukan boolean, kunci wajib selalu `true`. */
export function normalisasiPref<R extends Role>(peran: R, tersimpan: unknown): PrefNotifikasiPeran<R> {
  const o = objek(tersimpan);
  const hasil: Record<string, boolean> = {};
  for (const [k, d] of Object.entries(PREF_NOTIFIKASI[peran] as Record<string, DefPref>)) {
    hasil[k] = d.wajib ? true : typeof o[k] === "boolean" ? (o[k] as boolean) : d.bawaan;
  }
  return hasil as PrefNotifikasiPeran<R>;
}

/** Hanya kunci role yang bernilai boolean; kunci wajib dibuang (tidak perlu disimpan). */
export function saringPrefMasukan(peran: Role, masukan: unknown): Record<string, boolean> {
  const o = objek(masukan);
  const hasil: Record<string, boolean> = {};
  for (const [k, d] of Object.entries(PREF_NOTIFIKASI[peran] as Record<string, DefPref>)) {
    if (!d.wajib && typeof o[k] === "boolean") hasil[k] = o[k] as boolean;
  }
  return hasil;
}

/** Cermin TypeScript dari saringan SQL penulis: apakah `jenis` dikirim ke penerima dengan preferensi `tersimpan`. */
export function harusDikirim(peran: Role, jenis: string, tersimpan: unknown): boolean {
  const a = aturanPref(peran, jenis);
  if (!a) return true;
  const v = objek(tersimpan)[a.kunci];
  return typeof v === "boolean" ? v : a.bawaan;
}
