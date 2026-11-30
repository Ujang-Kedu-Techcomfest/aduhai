import type { Aktor, StatusAduan } from "../../src/domain/status";

export const KABUPATEN_KOTA = "Kota Semarang";

export const KECAMATAN = [
  "Banyumanik",
  "Candisari",
  "Gajahmungkur",
  "Gayamsari",
  "Genuk",
  "Gunungpati",
  "Mijen",
  "Ngaliyan",
  "Pedurungan",
  "Semarang Barat",
  "Semarang Selatan",
  "Semarang Tengah",
  "Semarang Timur",
  "Semarang Utara",
  "Tembalang",
  "Tugu",
] as const;

export const KATEGORI = [
  { kode: "jalan_jembatan", nama: "Jalan & Jembatan", batasWaktuHari: 14 },
  { kode: "drainase", nama: "Drainase & Saluran", batasWaktuHari: 7 },
  { kode: "trotoar", nama: "Trotoar", batasWaktuHari: 14 },
  { kode: "lampu_penerangan", nama: "Lampu Penerangan", batasWaktuHari: 5 },
  { kode: "rambu_marka", nama: "Rambu & Marka", batasWaktuHari: 7 },
  { kode: "pohon_taman", nama: "Pohon & Taman", batasWaktuHari: 7 },
  { kode: "halte", nama: "Halte", batasWaktuHari: 14 },
  { kode: "taman_bermain", nama: "Taman Bermain", batasWaktuHari: 14 },
] as const;

export type KodeKategori = (typeof KATEGORI)[number]["kode"];

export const OPD = [
  { nama: "Dinas Pekerjaan Umum", singkatan: "DPU", kategori: ["jalan_jembatan", "drainase", "trotoar"] },
  { nama: "Dinas Perhubungan", singkatan: "Dishub", kategori: ["lampu_penerangan", "rambu_marka", "halte"] },
  { nama: "Dinas Lingkungan Hidup", singkatan: "DLH", kategori: ["pohon_taman"] },
  { nama: "Dinas Perumahan dan Kawasan Permukiman", singkatan: "Disperkim", kategori: ["taman_bermain"] },
] as const;

export const LOKASI_PENTING = [
  { nama: "RSUP Dr. Kariadi", jenis: "rumah_sakit", x: 110.4237, y: -7.0074, radiusM: 200 },
  { nama: "Universitas Diponegoro (Tembalang)", jenis: "sekolah", x: 110.4382, y: -7.0503, radiusM: 300 },
  { nama: "SMA Negeri 3 Semarang", jenis: "sekolah", x: 110.4196, y: -6.9918, radiusM: 150 },
  { nama: "Jalan Pandanaran", jenis: "jalan_utama", x: 110.4222, y: -6.9871, radiusM: 150 },
  { nama: "Jalan Brigjen Sudiarto", jenis: "jalan_utama", x: 110.4789, y: -7.0004, radiusM: 150 },
] as const;

type Ke = StatusAduan;

export type AduanContoh = {
  n: number;
  kategori: KodeKategori;
  status: Ke;
  kecamatan: string;
  alamat: string;
  x: number;
  y: number;
  keparahan: 1 | 2 | 3 | 4 | 5;
  umurHari: number;
  deskripsi: string;
  jenisKerusakan: string;
  /** Laporan ulang: nomor aduan asal (harus `selesai`, n lebih kecil). Kategori, lokasi, dan keparahan disalin. */
  asalN?: number;
};

// Koordinat mengikuti jalan nyata di Kota Semarang (x = lng, y = lat).
export const ADUAN_CONTOH: AduanContoh[] = [
  { n: 1, kategori: "jalan_jembatan", status: "menunggu_verifikasi", kecamatan: "Pedurungan", alamat: "Jl. Brigjen Sudiarto, Pedurungan", x: 110.4792, y: -7.0011, keparahan: 4, umurHari: 1, deskripsi: "Lubang besar di badan jalan dekat pertigaan, berbahaya bagi pengendara motor.", jenisKerusakan: "lubang" },
  { n: 2, kategori: "lampu_penerangan", status: "menunggu_verifikasi", kecamatan: "Tembalang", alamat: "Jl. Prof. Soedarto, Tembalang", x: 110.4391, y: -7.0518, keparahan: 3, umurHari: 2, deskripsi: "Lampu PJU mati sepanjang sekitar 100 meter, jalan gelap saat malam.", jenisKerusakan: "lampu_mati" },
  { n: 3, kategori: "pohon_taman", status: "menunggu_verifikasi", kecamatan: "Semarang Selatan", alamat: "Jl. Pandanaran, Semarang Selatan", x: 110.4214, y: -6.9868, keparahan: 3, umurHari: 1, deskripsi: "Dahan pohon besar patah menjuntai di atas trotoar.", jenisKerusakan: "pohon_patah" },
  { n: 4, kategori: "drainase", status: "didisposisikan", kecamatan: "Pedurungan", alamat: "Jl. Pedurungan Tengah, Pedurungan", x: 110.4693, y: -7.0107, keparahan: 4, umurHari: 4, deskripsi: "Saluran tersumbat sampah, air meluap ke jalan saat hujan.", jenisKerusakan: "saluran_tersumbat" },
  { n: 5, kategori: "rambu_marka", status: "didisposisikan", kecamatan: "Semarang Selatan", alamat: "Jl. Veteran, Semarang Selatan", x: 110.4163, y: -6.9934, keparahan: 2, umurHari: 3, deskripsi: "Marka zebra cross di depan sekolah sudah pudar.", jenisKerusakan: "marka_pudar" },
  { n: 6, kategori: "jalan_jembatan", status: "dikerjakan", kecamatan: "Tembalang", alamat: "Jl. Mulawarman Raya, Tembalang", x: 110.4561, y: -7.0624, keparahan: 5, umurHari: 8, deskripsi: "Aspal amblas dan retak memanjang, sebagian badan jalan runtuh.", jenisKerusakan: "amblas" },
  { n: 7, kategori: "lampu_penerangan", status: "dikerjakan", kecamatan: "Pedurungan", alamat: "Jl. Majapahit, Pedurungan", x: 110.4658, y: -6.9894, keparahan: 3, umurHari: 6, deskripsi: "Tiga tiang lampu jalan mati berurutan di dekat halte.", jenisKerusakan: "lampu_mati" },
  { n: 8, kategori: "trotoar", status: "dikerjakan", kecamatan: "Semarang Selatan", alamat: "Jl. Imam Barjo, Semarang Selatan", x: 110.4271, y: -6.9917, keparahan: 3, umurHari: 10, deskripsi: "Ubin trotoar terangkat dan pecah, menyulitkan pejalan kaki.", jenisKerusakan: "ubin_rusak" },
  { n: 9, kategori: "jalan_jembatan", status: "perlu_tinjau_bukti", kecamatan: "Tembalang", alamat: "Jl. Ngesrep Timur, Tembalang", x: 110.4412, y: -7.0562, keparahan: 3, umurHari: 12, deskripsi: "Jalan berlubang di tikungan menuju kampus.", jenisKerusakan: "lubang" },
  { n: 10, kategori: "drainase", status: "selesai", kecamatan: "Pedurungan", alamat: "Jl. Kolonel Sugiono, Pedurungan", x: 110.4716, y: -7.0043, keparahan: 2, umurHari: 12, deskripsi: "Penutup gorong-gorong hilang, lubang terbuka di tepi jalan.", jenisKerusakan: "penutup_hilang" },
  { n: 11, kategori: "halte", status: "selesai_terverifikasi", kecamatan: "Semarang Selatan", alamat: "Jl. Dr. Sutomo, Semarang Selatan", x: 110.4256, y: -6.9996, keparahan: 2, umurHari: 25, deskripsi: "Atap halte bocor dan bangku patah.", jenisKerusakan: "halte_rusak" },
  { n: 12, kategori: "taman_bermain", status: "ditolak", kecamatan: "Tembalang", alamat: "Jl. Banjarsari, Tembalang", x: 110.4475, y: -7.0589, keparahan: 1, umurHari: 5, deskripsi: "Foto tidak menunjukkan fasilitas umum (ditolak verifikasi).", jenisKerusakan: "lainnya" },
  { n: 13, kategori: "drainase", status: "didisposisikan", kecamatan: "Pedurungan", alamat: "Jl. Kolonel Sugiono, Pedurungan", x: 110.4716, y: -7.0043, keparahan: 2, umurHari: 5, deskripsi: "Laporan ulang: penutup gorong-gorong hilang lagi setelah perbaikan dinyatakan selesai.", jenisKerusakan: "penutup_hilang", asalN: 10 },
  // Siap dinilai: selesai ~5 hari lalu, masih dalam masa tanggapan 14 hari (menu "perlu dinilai" tidak kosong).
  { n: 14, kategori: "lampu_penerangan", status: "selesai", kecamatan: "Tembalang", alamat: "Jl. Setiabudi, Tembalang", x: 110.4452, y: -7.0541, keparahan: 3, umurHari: 5, deskripsi: "Lampu penerangan jalan mati di sekitar perempatan, sudah diperbaiki petugas.", jenisKerusakan: "lampu_mati" },
];

// Alur status per status akhir (sesuai transisi spec §7/§16; `dibuka_kembali` = data warisan, lihat semarang.test.ts).
export const ALUR_STATUS: Record<Ke, Ke[]> = {
  menunggu_verifikasi: ["menunggu_verifikasi"],
  ditolak: ["menunggu_verifikasi", "ditolak"],
  didisposisikan: ["menunggu_verifikasi", "didisposisikan"],
  dikerjakan: ["menunggu_verifikasi", "didisposisikan", "dikerjakan"],
  menunggu_cek_bukti: ["menunggu_verifikasi", "didisposisikan", "dikerjakan", "menunggu_cek_bukti"],
  perlu_tinjau_bukti: ["menunggu_verifikasi", "didisposisikan", "dikerjakan", "menunggu_cek_bukti", "perlu_tinjau_bukti"],
  foto_ulang: ["menunggu_verifikasi", "didisposisikan", "dikerjakan", "menunggu_cek_bukti", "perlu_tinjau_bukti", "foto_ulang"],
  selesai: ["menunggu_verifikasi", "didisposisikan", "dikerjakan", "menunggu_cek_bukti", "selesai"],
  selesai_terverifikasi: ["menunggu_verifikasi", "didisposisikan", "dikerjakan", "menunggu_cek_bukti", "selesai", "selesai_terverifikasi"],
  dibuka_kembali: ["menunggu_verifikasi", "didisposisikan", "dikerjakan", "menunggu_cek_bukti", "selesai", "dibuka_kembali"],
};

// Pelaku riwayat per status tujuan. Status tanpa entri dicatat oleh sistem (oleh = null).
export const PERAN_PELAKU: Partial<Record<StatusAduan, Aktor>> = {
  didisposisikan: "admin",
  ditolak: "admin",
  dikerjakan: "operator",
  menunggu_cek_bukti: "petugas",
};
