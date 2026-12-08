"use client";

import {
  BarChart3,
  Camera,
  CheckCircle2,
  Inbox,
  Map as IkonPeta,
  RotateCcw,
  ShieldCheck,
  UserRoundCheck,
  Users,
  Wrench,
} from "lucide-react";
import { PanduanInteraktif, type DataPanduan } from "@/components/admin/bantuan-admin";

const ALUR: DataPanduan["alur"] = [
  { ikon: Inbox, judul: "Tugas masuk", oleh: "Admin Kota", isi: "Aduan terverifikasi didisposisikan ke OPD Anda; jam batas waktu mulai berjalan." },
  { ikon: UserRoundCheck, judul: "Terima & tugaskan", oleh: "Operator", isi: "Pilih petugas; sistem menyarankan yang sewilayah dan bebannya paling ringan." },
  { ikon: Wrench, judul: "Pengerjaan", oleh: "Petugas", isi: "Petugas datang ke titik aduan dan memperbaiki kerusakan." },
  { ikon: Camera, judul: "Foto bukti", oleh: "Petugas", isi: "Dipotret langsung dari kamera HP dalam radius 30 m, waktu dari server." },
  { ikon: ShieldCheck, judul: "Cek & selesai", oleh: "Sistem + Admin", isi: "Lokasi, waktu, dan AI dicek; lolos berarti selesai, ragu berarti foto ulang." },
];

const STATUS: DataPanduan["status"] = [
  { s: "didisposisikan", arti: "Tugas baru di Tugas Masuk, menunggu Anda terima dan tugaskan." },
  { s: "dikerjakan", arti: "Sudah ditugaskan. Badge “Belum dimulai” berarti petugas belum mulai di lapangan." },
  { s: "menunggu_cek_bukti", arti: "Foto bukti sedang diperiksa otomatis; jam batas waktu bisa berhenti." },
  { s: "perlu_tinjau_bukti", arti: "AI ragu; Admin Kota meninjau bukti secara manual." },
  { s: "foto_ulang", arti: "Bukti ditolak; masuk Perlu Tindak Lanjut agar petugas memotret ulang." },
  { s: "selesai", arti: "Bukti lolos; warga punya masa tanggapan untuk menilai hasilnya." },
  { s: "dibuka_kembali", arti: "Warga menilai belum beres; tugas aktif lagi sebagai Laporan ulang." },
];

const PINTASAN: DataPanduan["pintasan"] = [
  { label: "Tugas Masuk", sub: "Terima & tugaskan ke petugas", href: "/opd/tugas-masuk", ikon: Inbox },
  { label: "Perlu Tindak Lanjut", sub: "Foto ulang & kendala petugas", href: "/opd/tindak-lanjut", ikon: RotateCcw },
  { label: "Peta Tugas", sub: "Rute harian petugas", href: "/opd/peta", ikon: IkonPeta },
  { label: "Tim Petugas", sub: "Tambah, ubah, nonaktifkan", href: "/opd/tim", ikon: Users },
];

const TOPIK: DataPanduan["topik"] = [
  {
    id: "harian",
    judul: "Alur harian",
    ikon: CheckCircle2,
    tanya: [
      {
        t: "Apa yang sebaiknya dikerjakan lebih dulu setiap hari?",
        j: "Buka Beranda. Kartu “Perlu perhatian” menampilkan tugas yang lewat batas waktu, mendekati batas, atau diminta foto ulang. Lalu kerjakan daftar “Kerjakan dulu” yang diurutkan dari skor prioritas dan sisa waktu; nomornya sama dengan nomor di peta mini.",
        tautan: { label: "Buka Beranda", href: "/opd" },
      },
      {
        t: "Apa arti warna sisa waktu?",
        j: "Merah berarti target sudah lewat, kuning berarti jatuh tempo hari ini atau sisa ≤ 2 hari, abu-abu berarti masih aman. Tugas yang lewat batas juga dihitung di kartu “Lewat batas waktu” dan memengaruhi Kinerja OPD.",
      },
      {
        t: "Apa bedanya “Belum dimulai” dan “Dikerjakan”?",
        j: "Keduanya berstatus Dikerjakan. “Belum dimulai” artinya tugas sudah Anda tugaskan tetapi petugas belum menekan mulai di aplikasi HP. Ingatkan petugasnya bila terlalu lama.",
        tautan: { label: "Buka Tugas Aktif", href: "/opd/tugas-aktif" },
      },
    ],
  },
  {
    id: "masuk",
    judul: "Tugas masuk & penugasan",
    ikon: Inbox,
    tanya: [
      {
        t: "Apa yang harus dilakukan saat ada Tugas Masuk baru?",
        j: "Buka Tugas Masuk, periksa foto kerusakan dan catatan admin, lalu klik “Terima & tugaskan” untuk memilih petugas lapangan. Sistem memberi saran otomatis berdasarkan kesamaan wilayah kecamatan dan beban kerja aktif.",
        tautan: { label: "Buka Tugas Masuk", href: "/opd/tugas-masuk" },
      },
      {
        t: "Bagaimana jika aduan bukan wewenang OPD kami?",
        j: "Klik “Kembalikan” pada kartu Tugas Masuk sebelum menerimanya. Isi alasan pengembalian (wajib) dan pilih saran OPD yang tepat bila diketahui. Jam batas waktu OPD Anda berhenti sejak dikembalikan, dan admin meninjau ulang.",
      },
      {
        t: "Bisakah mengganti petugas setelah tugas sedang dikerjakan?",
        j: "Bisa. Buka Detail Tugas lalu klik “Ganti” pada kartu Petugas lapangan selama status masih Dikerjakan, Foto ulang, atau Dibuka kembali. Petugas baru langsung menerima notifikasi.",
      },
    ],
  },
  {
    id: "bukti",
    judul: "Bukti perbaikan & tindak lanjut",
    ikon: Camera,
    tanya: [
      {
        t: "Mengapa operator tidak bisa mengunggah foto bukti dari komputer?",
        j: "Demi akuntabilitas, foto bukti wajib dipotret langsung dengan kamera HP oleh petugas di lokasi (radius GPS ≤ 30 m, waktu tercatat dari server). Operator memantau hasil pemeriksaannya di Detail Tugas.",
      },
      {
        t: "Kapan aduan masuk ke menu Perlu Tindak Lanjut?",
        j: "Saat Admin Kota meminta foto ulang karena bukti meragukan, atau saat petugas melaporkan kendala di lapangan. Tugaskan ulang pengambilan foto sesuai catatan admin.",
        tautan: { label: "Buka Perlu Tindak Lanjut", href: "/opd/tindak-lanjut" },
      },
      {
        t: "Bagaimana cara mengajukan perpanjangan batas waktu?",
        j: "Di Detail Tugas yang sedang dikerjakan, klik “Ajukan Perpanjangan”, pilih tambahan 1–7 hari beserta alasannya. Selama menunggu persetujuan admin, batas waktu lama tetap berlaku. Pengajuan dan keputusannya tampil di riwayat aduan.",
      },
    ],
  },
  {
    id: "peta",
    judul: "Peta tugas & tim petugas",
    ikon: IkonPeta,
    tanya: [
      {
        t: "Bagaimana merencanakan rute harian petugas?",
        j: "Buka Peta Tugas. Sistem menyusun usulan rute dari kantor dinas melewati titik prioritas tertinggi (bernomor 1, 2, 3, …) dan bisa langsung dibuka di Google Maps. Klik titik untuk melihat foto, petugas, sisa waktu, dan fasilitas penting terdekat.",
        tautan: { label: "Buka Peta Tugas", href: "/opd/peta" },
      },
      {
        t: "Apa arti lingkaran berwarna di peta?",
        j: "Itu lokasi penting seperti rumah sakit, sekolah, dan jalan utama beserta radiusnya. Aduan di dekatnya mendapat tambahan skor prioritas. Tekan “?” di pojok peta untuk legenda, atau matikan lapisannya lewat kotak “Lokasi penting”.",
      },
      {
        t: "Mengapa petugas tidak bisa dinonaktifkan?",
        j: "Petugas yang masih memegang tugas aktif tidak dapat dinonaktifkan agar tidak ada aduan terlantar. Alihkan dulu tugasnya ke petugas lain lewat Detail Tugas, lalu nonaktifkan di Edit Petugas.",
        tautan: { label: "Buka Tim Petugas", href: "/opd/tim" },
      },
    ],
  },
  {
    id: "kinerja",
    judul: "Kinerja OPD & riwayat",
    ikon: BarChart3,
    tanya: [
      {
        t: "Bagaimana peringkat dan metrik Kinerja OPD dihitung?",
        j: "Semua metrik dihitung otomatis dari jejak audit: rata-rata waktu respons (disposisi sampai diterima), % lolos verifikasi bukti pertama, rata-rata kepuasan warga, dan jumlah laporan ulang. Angkanya sama dengan papan transparansi publik.",
        tautan: { label: "Buka Kinerja OPD", href: "/opd/kinerja" },
      },
      {
        t: "Apa itu Laporan ulang?",
        j: "Aduan Selesai yang dalam masa tanggapan dinilai warga “belum beres” lalu dilaporkan lagi di titik yang sama. Tugas itu aktif kembali dan menurunkan kinerja, jadi pastikan perbaikan memakai material sesuai standar.",
      },
      {
        t: "Di mana melihat pekerjaan yang sudah selesai?",
        j: "Riwayat Pekerjaan memuat aduan selesai beserta lama pengerjaan, hasil verifikasi, tanggapan warga, dan petugas yang mengerjakan. Bisa diunduh sebagai CSV untuk laporan.",
        tautan: { label: "Buka Riwayat", href: "/opd/riwayat" },
      },
    ],
  },
];

/** Bantuan Operator OPD: kerangka sama dengan Bantuan admin, isi khusus operator. */
export function BantuanOpd() {
  return (
    <PanduanInteraktif
      alur={ALUR}
      judulAlur="Alur tugas di OPD"
      ketAlur="Dari disposisi admin sampai perbaikan disahkan."
      status={STATUS}
      pintasan={PINTASAN}
      topik={TOPIK}
      placeholder="Cari pertanyaan, mis. “perpanjangan” atau “ganti petugas”"
      kontak="Butuh bantuan akun atau penyesuaian kewenangan OPD? Hubungi Admin Kota (Diskominfo Kota Semarang)."
    />
  );
}
