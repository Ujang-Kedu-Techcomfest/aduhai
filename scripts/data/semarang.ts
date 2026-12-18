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
  // Di Kota Semarang taman kota & RTH dikelola Dinas Penataan Ruang. Diletakkan terakhir: OPD default kategori
  // (urut singkatan) tetap DLH/Disperkim, dan aduan contoh lama tetap ke OPD pertama yang cocok.
  { nama: "Dinas Penataan Ruang", singkatan: "Distaru", kategori: ["pohon_taman", "taman_bermain"] },
] as const;

/** Daftar jenis kerusakan rapi per kategori (pilihan dropdown koreksi). Hanya menimpa isi bawaan migrasi. */
export const JENIS_KATEGORI: Record<string, { bawaan: string; baru: string }> = {
  jalan_jembatan: { bawaan: "Lubang, retak, amblas, jembatan rusak", baru: "Jalan berlubang, Jalan retak, Jalan amblas, Jembatan rusak" },
  drainase: { bawaan: "Tersumbat, meluap, tutup saluran hilang", baru: "Saluran tersumbat, Drainase meluap, Penutup gorong-gorong hilang, Saluran rusak" },
  trotoar: { bawaan: "Paving rusak, trotoar berlubang", baru: "Trotoar rusak, Paving lepas, Trotoar berlubang" },
  lampu_penerangan: { bawaan: "Lampu mati, tiang miring, kabel terbuka", baru: "Lampu PJU mati, Tiang lampu miring, Kabel PJU terbuka" },
  rambu_marka: { bawaan: "Rambu rusak, marka pudar", baru: "Rambu lalu lintas rusak, Marka jalan pudar, Rambu hilang" },
  pohon_taman: { bawaan: "Pohon tumbang, dahan rawan, taman rusak", baru: "Pohon tumbang, Dahan pohon patah, Dahan rawan patah, Taman rusak" },
  halte: { bawaan: "Atap halte bocor, kursi rusak", baru: "Halte rusak, Atap halte bocor, Bangku halte rusak" },
  taman_bermain: { bawaan: "Ayunan rusak, alat bermain berbahaya", baru: "Wahana bermain rusak, Ayunan rusak, Alat bermain berbahaya" },
};

/**
 * Akun contoh tambahan (selain akun demo login cepat). Nama fiktif yang wajar; NIK & nomor HP sengaja dikosongkan
 * agar tidak kebetulan sama dengan milik orang sungguhan. Password = DEMO_PASSWORD.
 */
export const AKUN_DINAS_CONTOH = [
  { email: "operator.dlh@demo.aduhai.id", nama: "Dian Puspitasari", role: "operator", opdSingkatan: "DLH" },
  { email: "petugas.dlh@demo.aduhai.id", nama: "Joko Prasetyo", role: "petugas", opdSingkatan: "DLH" },
  { email: "operator.disperkim@demo.aduhai.id", nama: "Wahyu Hidayat", role: "operator", opdSingkatan: "Disperkim" },
  { email: "petugas.disperkim@demo.aduhai.id", nama: "Eko Saputro", role: "petugas", opdSingkatan: "Disperkim" },
  { email: "operator.distaru@demo.aduhai.id", nama: "Ratna Sari", role: "operator", opdSingkatan: "Distaru" },
  { email: "petugas.distaru@demo.aduhai.id", nama: "Bambang Sutrisno", role: "petugas", opdSingkatan: "Distaru" },
  { email: "petugas2.dpu@demo.aduhai.id", nama: "Teguh Santoso", role: "petugas", opdSingkatan: "DPU" },
  { email: "petugas2.dishub@demo.aduhai.id", nama: "Andi Kurniawan", role: "petugas", opdSingkatan: "Dishub" },
] as const;

export const WARGA_CONTOH = [
  { email: "warga.budi@demo.aduhai.id", nama: "Budi Santoso", kecamatan: "Tembalang", kelurahan: "Bulusan" },
  { email: "warga.aminah@demo.aduhai.id", nama: "Siti Aminah", kecamatan: "Pedurungan", kelurahan: "Tlogosari Kulon" },
  { email: "warga.agus@demo.aduhai.id", nama: "Agus Setiawan", kecamatan: "Banyumanik", kelurahan: "Srondol Wetan" },
  { email: "warga.dewi@demo.aduhai.id", nama: "Dewi Anggraini", kecamatan: "Semarang Barat", kelurahan: "Kembangarum" },
  { email: "warga.rizky@demo.aduhai.id", nama: "Rizky Pratama", kecamatan: "Ngaliyan", kelurahan: "Tambakaji" },
  { email: "warga.hidayah@demo.aduhai.id", nama: "Nur Hidayah", kecamatan: "Genuk", kelurahan: "Banjardowo" },
  { email: "warga.hendra@demo.aduhai.id", nama: "Hendra Wijaya", kecamatan: "Semarang Tengah", kelurahan: "Sekayu" },
  { email: "warga.lina@demo.aduhai.id", nama: "Lina Marlina", kecamatan: "Gajahmungkur", kelurahan: "Lempongsari" },
  { email: "warga.fajar@demo.aduhai.id", nama: "Fajar Nugroho", kecamatan: "Candisari", kelurahan: "Jatingaleh" },
  { email: "warga.yuni@demo.aduhai.id", nama: "Yuni Kartika", kecamatan: "Gunungpati", kelurahan: "Sekaran" },
] as const;

// Koordinat dari OpenStreetMap (Nominatim), Desember 2026.
export const LOKASI_PENTING = [
  { nama: "RSUP Dr. Kariadi", jenis: "rumah_sakit", x: 110.40664, y: -6.99331, radiusM: 200 },
  { nama: "RSUD K.R.M.T. Wongsonegoro", jenis: "rumah_sakit", x: 110.46585, y: -7.03398, radiusM: 200 },
  { nama: "RS Telogorejo", jenis: "rumah_sakit", x: 110.4265, y: -6.98759, radiusM: 200 },
  { nama: "RS Panti Wilasa Citarum", jenis: "rumah_sakit", x: 110.43979, y: -6.96995, radiusM: 200 },
  { nama: "RS Roemani Muhammadiyah", jenis: "rumah_sakit", x: 110.4283, y: -7.001, radiusM: 200 },
  { nama: "RSUD Tugurejo", jenis: "rumah_sakit", x: 110.35667, y: -6.98432, radiusM: 200 },
  { nama: "RSI Sultan Agung", jenis: "rumah_sakit", x: 110.46177, y: -6.95498, radiusM: 200 },
  { nama: "RS Hermina Pandanaran", jenis: "rumah_sakit", x: 110.4128, y: -6.98552, radiusM: 200 },
  { nama: "RS Bhayangkara Semarang", jenis: "rumah_sakit", x: 110.44659, y: -7.00026, radiusM: 200 },
  { nama: "Universitas Diponegoro (Tembalang)", jenis: "sekolah", x: 110.44011, y: -7.04837, radiusM: 300 },
  { nama: "Universitas Negeri Semarang", jenis: "sekolah", x: 110.39899, y: -7.0502, radiusM: 300 },
  { nama: "UIN Walisongo (Kampus III)", jenis: "sekolah", x: 110.34804, y: -6.99168, radiusM: 250 },
  { nama: "Universitas Islam Sultan Agung", jenis: "sekolah", x: 110.45878, y: -6.95412, radiusM: 250 },
  { nama: "Universitas Dian Nuswantoro", jenis: "sekolah", x: 110.40903, y: -6.9827, radiusM: 200 },
  { nama: "Politeknik Negeri Semarang", jenis: "sekolah", x: 110.43417, y: -7.05281, radiusM: 250 },
  { nama: "SMA Negeri 1 Semarang", jenis: "sekolah", x: 110.41873, y: -6.99216, radiusM: 150 },
  { nama: "SMA Negeri 3 Semarang", jenis: "sekolah", x: 110.41165, y: -6.98049, radiusM: 150 },
  { nama: "Jalan Pandanaran", jenis: "jalan_utama", x: 110.41498, y: -6.98678, radiusM: 120 },
  { nama: "Jalan Brigjen Sudiarto", jenis: "jalan_utama", x: 110.44579, y: -7.00037, radiusM: 120 },
  { nama: "Jalan Pemuda", jenis: "jalan_utama", x: 110.42057, y: -6.97324, radiusM: 120 },
  { nama: "Jalan Gajah Mada", jenis: "jalan_utama", x: 110.42067, y: -6.97716, radiusM: 120 },
  { nama: "Jalan Setiabudi", jenis: "jalan_utama", x: 110.41307, y: -7.06248, radiusM: 120 },
  { nama: "Jalan Siliwangi", jenis: "jalan_utama", x: 110.3733, y: -6.987, radiusM: 120 },
  { nama: "Jalan Kaligawe Raya", jenis: "jalan_utama", x: 110.46421, y: -6.95589, radiusM: 120 },
  { nama: "Jalan Majapahit", jenis: "jalan_utama", x: 110.45607, y: -7.00632, radiusM: 120 },
  { nama: "Simpang Lima", jenis: "lainnya", x: 110.42358, y: -6.98932, radiusM: 200 },
  { nama: "Stasiun Semarang Tawang", jenis: "lainnya", x: 110.42705, y: -6.96545, radiusM: 200 },
  { nama: "Stasiun Semarang Poncol", jenis: "lainnya", x: 110.41476, y: -6.97301, radiusM: 200 },
  { nama: "Terminal Mangkang", jenis: "lainnya", x: 110.28972, y: -6.96856, radiusM: 200 },
  { nama: "Bandara Jenderal Ahmad Yani", jenis: "lainnya", x: 110.37526, y: -6.97696, radiusM: 400 },
  { nama: "Pasar Johar", jenis: "lainnya", x: 110.42476, y: -6.97211, radiusM: 200 },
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
  /** Nama file di `scripts/data/foto/` (tanpa .jpg) untuk foto laporan utama. */
  foto?: string;
  /** Indeks pelapor di `WARGA_CONTOH` (kosong = warga demo). */
  pelapor?: number;
  /** Laporan pendukung (warga lain di dekat lokasi): nomor kode laporan + indeks pelapor + foto. */
  pendukung?: { n: number; pelapor: number; foto?: string; deskripsi: string }[];
  /** OPD tujuan bila bukan OPD pertama yang menangani kategori. */
  opd?: string;
  /** Alur status khusus (mis. dikembalikan OPD); bawaan `ALUR_STATUS[status]`. */
  alur?: Ke[];
  /** Catatan riwayat untuk langkah pengembalian oleh OPD. */
  alasanKembali?: string;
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
  // ── Tambahan: mayoritas menunggu verifikasi (antrean Laporan Masuk), sebagian dengan beberapa pelapor. ──
  // Koordinat dicek masuk poligon kecamatan (batas-kecamatan.json); pendukung berjarak < 20 m dari laporan utama.
  { n: 15, kategori: "jalan_jembatan", status: "menunggu_verifikasi", kecamatan: "Semarang Tengah", alamat: "Jl. Pemuda, Semarang Tengah", x: 110.4128, y: -6.9786, keparahan: 4, umurHari: 2, deskripsi: "Lubang cukup dalam di lajur kiri dekat lampu merah, sudah beberapa motor hampir jatuh.", jenisKerusakan: "lubang", foto: "jalan-1", pelapor: 6,
    pendukung: [
      { n: 41, pelapor: 3, foto: "jalan-2", deskripsi: "Lubang di Jl. Pemuda makin lebar setelah hujan semalam." },
      { n: 42, pelapor: 0, deskripsi: "Ada lubang besar di depan pertokoan, tolong segera ditambal." },
      { n: 43, pelapor: 8, deskripsi: "Jalan berlubang, air menggenang sehingga lubangnya tidak terlihat." },
    ] },
  { n: 16, kategori: "drainase", status: "menunggu_verifikasi", kecamatan: "Genuk", alamat: "Jl. Kaligawe Raya, Genuk", x: 110.4720, y: -6.9590, keparahan: 5, umurHari: 1, deskripsi: "Saluran di tepi jalan penuh sampah dan lumpur, air meluap ke badan jalan setiap hujan.", jenisKerusakan: "saluran_tersumbat", foto: "drainase-1", pelapor: 5,
    pendukung: [
      { n: 44, pelapor: 1, foto: "drainase-2", deskripsi: "Got di Kaligawe mampet, banjir sampai ke rumah warga." },
      { n: 45, pelapor: 9, deskripsi: "Saluran air tersumbat sampah plastik, bau menyengat." },
    ] },
  { n: 17, kategori: "lampu_penerangan", status: "menunggu_verifikasi", kecamatan: "Banyumanik", alamat: "Jl. Setiabudi Srondol, Banyumanik", x: 110.4175, y: -7.0620, keparahan: 3, umurHari: 3, deskripsi: "Empat lampu PJU berturut-turut mati, jalan menanjak jadi gelap gulita di malam hari.", jenisKerusakan: "lampu_mati", foto: "lampu-1", pelapor: 2,
    pendukung: [{ n: 46, pelapor: 0, deskripsi: "Lampu jalan di Srondol mati sudah seminggu, rawan kecelakaan." }] },
  { n: 18, kategori: "pohon_taman", status: "menunggu_verifikasi", kecamatan: "Gajahmungkur", alamat: "Jl. Sultan Agung, Gajahmungkur", x: 110.4090, y: -7.0040, keparahan: 4, umurHari: 1, deskripsi: "Pohon angsana tumbang menutup separuh jalan setelah angin kencang sore tadi.", jenisKerusakan: "pohon_tumbang", foto: "pohon-1", pelapor: 7,
    pendukung: [
      { n: 47, pelapor: 8, foto: "pohon-2", deskripsi: "Pohon tumbang di Sultan Agung, lalu lintas tersendat." },
      { n: 48, pelapor: 4, deskripsi: "Batang pohon besar melintang di jalan, belum ada petugas." },
    ] },
  { n: 19, kategori: "trotoar", status: "menunggu_verifikasi", kecamatan: "Semarang Tengah", alamat: "Jl. Gajahmada, Semarang Tengah", x: 110.4196, y: -6.9839, keparahan: 3, umurHari: 4, deskripsi: "Paving trotoar lepas dan bergelombang, pejalan kaki terpaksa turun ke jalan.", jenisKerusakan: "trotoar_rusak", foto: "trotoar-1", pelapor: 6,
    pendukung: [{ n: 49, pelapor: 3, deskripsi: "Trotoar rusak di Gajahmada membahayakan penyandang disabilitas." }] },
  { n: 20, kategori: "halte", status: "menunggu_verifikasi", kecamatan: "Semarang Barat", alamat: "Jl. Siliwangi, Semarang Barat", x: 110.3870, y: -6.9845, keparahan: 2, umurHari: 2, deskripsi: "Atap halte bocor dan beberapa bangku tunggu patah.", jenisKerusakan: "halte_rusak", foto: "halte-1", pelapor: 3 },
  { n: 21, kategori: "rambu_marka", status: "menunggu_verifikasi", kecamatan: "Semarang Selatan", alamat: "Jl. Pahlawan, Semarang Selatan", x: 110.4206, y: -6.9958, keparahan: 2, umurHari: 3, deskripsi: "Marka penyeberangan di depan kantor pemerintahan sudah hampir tidak terlihat.", jenisKerusakan: "marka_pudar", foto: "rambu-1", pelapor: 6 },
  { n: 22, kategori: "taman_bermain", status: "menunggu_verifikasi", kecamatan: "Ngaliyan", alamat: "Jl. Prof. Hamka, Ngaliyan", x: 110.3550, y: -7.0000, keparahan: 3, umurHari: 5, deskripsi: "Rantai ayunan di taman bermain putus dan perosotan retak, berbahaya untuk anak-anak.", jenisKerusakan: "Wahana bermain rusak", foto: "taman-1", pelapor: 4 },
  { n: 23, kategori: "jalan_jembatan", status: "menunggu_verifikasi", kecamatan: "Gunungpati", alamat: "Jl. Raya Gunungpati, Gunungpati", x: 110.3800, y: -7.0890, keparahan: 4, umurHari: 6, deskripsi: "Aspal retak memanjang dan mulai amblas di tikungan menurun.", jenisKerusakan: "amblas", foto: "jalan-3", pelapor: 9 },
  { n: 24, kategori: "drainase", status: "menunggu_verifikasi", kecamatan: "Pedurungan", alamat: "Jl. Tlogosari Raya, Pedurungan", x: 110.4720, y: -6.9850, keparahan: 3, umurHari: 2, deskripsi: "Tutup saluran beton pecah, menyisakan lubang terbuka di tepi jalan.", jenisKerusakan: "penutup_hilang", foto: "drainase-2", pelapor: 1 },
  { n: 25, kategori: "lampu_penerangan", status: "menunggu_verifikasi", kecamatan: "Tugu", alamat: "Jl. Raya Mangkang, Tugu", x: 110.3000, y: -6.9700, keparahan: 3, umurHari: 1, deskripsi: "Tiang lampu jalan miring setelah tertabrak truk, kabel terlihat menjuntai.", jenisKerusakan: "Tiang lampu miring", foto: "lampu-2", pelapor: 4 },
  { n: 26, kategori: "trotoar", status: "menunggu_verifikasi", kecamatan: "Semarang Timur", alamat: "Jl. Dr. Cipto, Semarang Timur", x: 110.4330, y: -6.9840, keparahan: 2, umurHari: 7, deskripsi: "Trotoar berlubang di depan sekolah dasar, anak-anak sering tersandung.", jenisKerusakan: "trotoar_berlubang", foto: "trotoar-2", pelapor: 7 },
  // Dikembalikan OPD: disposisi pertama ke DPU, DPU mengembalikan karena bukan kewenangannya.
  { n: 27, kategori: "jalan_jembatan", status: "menunggu_verifikasi", kecamatan: "Semarang Utara", alamat: "Jl. Arteri Yos Sudarso, Semarang Utara", x: 110.4100, y: -6.9520, keparahan: 4, umurHari: 6, deskripsi: "Jalan rusak dan berlubang di akses pelabuhan, banyak dilintasi truk.", jenisKerusakan: "lubang", foto: "jalan-4", pelapor: 5,
    alur: ["menunggu_verifikasi", "didisposisikan", "menunggu_verifikasi"],
    alasanKembali: "Ruas Jl. Arteri Yos Sudarso adalah jalan nasional, kewenangan BBPJN Jawa Tengah. Mohon diteruskan ke instansi terkait." },
  { n: 28, kategori: "rambu_marka", status: "menunggu_verifikasi", kecamatan: "Candisari", alamat: "Jl. Jangli, Candisari", x: 110.4330, y: -7.0180, keparahan: 3, umurHari: 2, deskripsi: "Rambu peringatan tikungan tajam roboh dan tergeletak di bahu jalan.", jenisKerusakan: "rambu_rusak", foto: "rambu-2", pelapor: 8 },
  { n: 29, kategori: "drainase", status: "didisposisikan", kecamatan: "Semarang Barat", alamat: "Jl. Pamularsih, Semarang Barat", x: 110.3936, y: -6.9895, keparahan: 3, umurHari: 3, deskripsi: "Gorong-gorong tersumbat, genangan setinggi mata kaki setiap hujan.", jenisKerusakan: "saluran_tersumbat", foto: "drainase-1", pelapor: 3 },
  { n: 30, kategori: "pohon_taman", status: "didisposisikan", kecamatan: "Candisari", alamat: "Jl. Kesatrian, Candisari", x: 110.4240, y: -7.0230, keparahan: 3, umurHari: 2, deskripsi: "Dahan besar menggantung di atas jalan dan nyaris mengenai kabel listrik.", jenisKerusakan: "pohon_patah", foto: "pohon-1", pelapor: 8, opd: "Distaru" },
  { n: 31, kategori: "halte", status: "didisposisikan", kecamatan: "Semarang Timur", alamat: "Jl. Brigjen Katamso, Semarang Timur", x: 110.4400, y: -6.9900, keparahan: 2, umurHari: 4, deskripsi: "Papan informasi rute di halte hilang dan kaca pelindung pecah.", jenisKerusakan: "halte_rusak", foto: "halte-2", pelapor: 7 },
  { n: 32, kategori: "jalan_jembatan", status: "dikerjakan", kecamatan: "Ngaliyan", alamat: "Jl. Walisongo, Ngaliyan", x: 110.3200, y: -6.9900, keparahan: 4, umurHari: 20, deskripsi: "Jalan bergelombang dan berlubang sepanjang kurang lebih 50 meter.", jenisKerusakan: "lubang", foto: "jalan-5", pelapor: 4 },
  { n: 33, kategori: "lampu_penerangan", status: "dikerjakan", kecamatan: "Semarang Tengah", alamat: "Jl. Indraprasta, Semarang Tengah", x: 110.4020, y: -6.9790, keparahan: 3, umurHari: 9, deskripsi: "Lampu PJU berkedip lalu mati, area sekitar pasar gelap.", jenisKerusakan: "lampu_mati", foto: "lampu-3", pelapor: 6 },
  { n: 34, kategori: "taman_bermain", status: "dikerjakan", kecamatan: "Tembalang", alamat: "Jl. Kedungmundu, Tembalang", x: 110.4530, y: -7.0240, keparahan: 3, umurHari: 10, deskripsi: "Jungkat-jungkit patah dan lantai karet taman bermain mengelupas.", jenisKerusakan: "Wahana bermain rusak", foto: "taman-2", pelapor: 0, opd: "Distaru" },
  { n: 35, kategori: "trotoar", status: "dikerjakan", kecamatan: "Banyumanik", alamat: "Jl. Ngesrep Barat, Banyumanik", x: 110.4230, y: -7.0450, keparahan: 2, umurHari: 6, deskripsi: "Ubin pemandu tunanetra di trotoar banyak yang lepas.", jenisKerusakan: "trotoar_rusak", foto: "trotoar-2", pelapor: 2 },
  { n: 36, kategori: "drainase", status: "selesai", kecamatan: "Gayamsari", alamat: "Jl. Majapahit, Gayamsari", x: 110.4500, y: -6.9930, keparahan: 3, umurHari: 11, deskripsi: "Saluran samping jalan dangkal karena sedimen, air tidak mengalir.", jenisKerusakan: "saluran_tersumbat", foto: "drainase-2", pelapor: 1 },
  { n: 37, kategori: "pohon_taman", status: "selesai", kecamatan: "Semarang Selatan", alamat: "Jl. Sompok, Semarang Selatan", x: 110.4300, y: -7.0010, keparahan: 2, umurHari: 8, deskripsi: "Ranting pohon rimbun menutupi rambu dan lampu jalan.", jenisKerusakan: "pohon_patah", foto: "pohon-2", pelapor: 0 },
  { n: 38, kategori: "halte", status: "selesai_terverifikasi", kecamatan: "Semarang Tengah", alamat: "Jl. MT Haryono, Semarang Tengah", x: 110.4280, y: -6.9800, keparahan: 2, umurHari: 30, deskripsi: "Lantai halte retak dan jalur landai kursi roda rusak.", jenisKerusakan: "halte_rusak", foto: "halte-3", pelapor: 6 },
  { n: 39, kategori: "lampu_penerangan", status: "selesai_terverifikasi", kecamatan: "Mijen", alamat: "Jl. RM Hadisoebeno, Mijen", x: 110.3200, y: -7.0700, keparahan: 3, umurHari: 22, deskripsi: "Lampu jalan di depan puskesmas mati total.", jenisKerusakan: "lampu_mati", foto: "lampu-4", pelapor: 9 },
  { n: 40, kategori: "jalan_jembatan", status: "ditolak", kecamatan: "Pedurungan", alamat: "Jl. Supriyadi, Pedurungan", x: 110.4600, y: -6.9980, keparahan: 1, umurHari: 3, deskripsi: "Foto menunjukkan halaman rumah pribadi, bukan fasilitas umum (ditolak verifikasi).", jenisKerusakan: "lainnya", pelapor: 1 },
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

/** Catatan riwayat contoh per langkah status, selaras dengan yang ditulis aplikasi/petugas sungguhan. */
export function catatanRiwayatContoh(ke: Ke, opdNama: string | null): string | null {
  switch (ke) {
    case "menunggu_verifikasi":
      return "Laporan diterima dan lolos pemeriksaan foto otomatis.";
    case "ditolak":
      return "Foto tidak menunjukkan kerusakan fasilitas umum.";
    case "didisposisikan":
      return opdNama ? `Diteruskan ke ${opdNama} sesuai kategori aduan.` : "Diteruskan ke OPD sesuai kategori aduan.";
    case "dikerjakan":
      return "Tugas diterima; petugas dijadwalkan meninjau lokasi.";
    case "menunggu_cek_bukti":
      return "Petugas mengunggah foto bukti perbaikan dari lokasi.";
    case "perlu_tinjau_bukti":
      return "AI ragu menilai foto bukti; perlu ditinjau admin.";
    case "foto_ulang":
      return "Foto bukti kurang jelas; petugas diminta memotret ulang.";
    case "selesai":
      return "Bukti perbaikan lolos pemeriksaan; aduan dinyatakan selesai.";
    case "selesai_terverifikasi":
      return "Warga mengonfirmasi perbaikan sudah beres.";
    case "dibuka_kembali":
      return "Warga menilai belum beres; aduan dibuka kembali.";
    default:
      return null;
  }
}

/**
 * Bukti perbaikan untuk aduan contoh yang sudah melewati tahap bukti. `foto` = berkas di `scripts/data/foto/`
 * (Wikimedia Commons, lihat KREDIT.md). Status selesai = bukti `lolos`; `perlu_tinjau_bukti` = `perlu_tinjau`.
 */
export type BuktiContoh = { n: number; foto: string; jarakM: number; akurasiM: number; keyakinan: number; catatanAi: string };
export const CATATAN_BUKTI_CONTOH = "Data contoh: foto ilustrasi, bukan lokasi sebenarnya.";
export const BUKTI_CONTOH: BuktiContoh[] = [
  { n: 9, foto: "sesudah-jalan", jarakM: 14, akurasiM: 12, keyakinan: 0.58, catatanAi: "Permukaan jalan tampak sudah diaspal, tetapi sudut foto berbeda sehingga titik kerusakan sulit dicocokkan." },
  { n: 10, foto: "sesudah-drainase-1", jarakM: 6, akurasiM: 8, keyakinan: 0.91, catatanAi: "Lubang di trotoar sudah tertutup penutup saluran dan permukaannya rata." },
  { n: 11, foto: "halte-1", jarakM: 9, akurasiM: 10, keyakinan: 0.84, catatanAi: "Atap dan area tunggu halte tampak utuh dan bersih." },
  { n: 14, foto: "sesudah-lampu-1", jarakM: 5, akurasiM: 7, keyakinan: 0.93, catatanAi: "Lampu jalan menyala dan menerangi badan jalan." },
  { n: 36, foto: "sesudah-drainase-2", jarakM: 11, akurasiM: 9, keyakinan: 0.86, catatanAi: "Saluran sudah tertutup rapi dan tidak ada sisa material di tepi jalan." },
  { n: 37, foto: "sesudah-pohon", jarakM: 8, akurasiM: 14, keyakinan: 0.95, catatanAi: "Batang pohon sudah disingkirkan dan jalur kembali bisa dilalui." },
  { n: 38, foto: "sesudah-halte", jarakM: 12, akurasiM: 11, keyakinan: 0.82, catatanAi: "Lantai halte dan akses naik penumpang tampak dalam kondisi baik." },
  { n: 39, foto: "sesudah-lampu-2", jarakM: 4, akurasiM: 6, keyakinan: 0.94, catatanAi: "Lampu penerangan jalan sudah menyala pada malam hari." },
];
