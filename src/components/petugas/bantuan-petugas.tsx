"use client";

import {
  Camera,
  CheckCircle2,
  ClipboardList,
  History,
  Map as IkonPeta,
  MapPin,
  Play,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  TriangleAlert,
} from "lucide-react";
import { PanduanInteraktif, type DataPanduan } from "@/components/admin/bantuan-admin";

const ALUR: DataPanduan["alur"] = [
  { ikon: ClipboardList, judul: "Tugas diterima", oleh: "Operator OPD", isi: "Operator menugaskan aduan ke Anda; tugas muncul di Tugas Saya dengan label “Belum dimulai”." },
  { ikon: MapPin, judul: "Menuju lokasi", oleh: "Petugas", isi: "Buka Peta Tugas atau tombol Navigasi untuk rute Google Maps ke titik aduan." },
  { ikon: Play, judul: "Mulai kerjakan", oleh: "Petugas", isi: "Tekan Mulai Kerjakan saat tiba; waktu mulai tercatat di timeline aduan." },
  { ikon: Camera, judul: "Foto bukti", oleh: "Petugas", isi: "Setelah perbaikan, potret langsung dari kamera HP dalam radius 30 m dari titik." },
  { ikon: ShieldCheck, judul: "Cek & selesai", oleh: "Sistem + Admin", isi: "Lokasi, waktu, dan AI dicek; lolos berarti Selesai, ragu ditinjau admin." },
];

const STATUS: DataPanduan["status"] = [
  { s: "dikerjakan", arti: "Tugas aktif Anda. Label “Belum dimulai” berarti tombol Mulai Kerjakan belum ditekan." },
  { s: "menunggu_cek_bukti", arti: "Foto bukti sedang diperiksa otomatis; jam batas waktu berhenti sementara." },
  { s: "perlu_tinjau_bukti", arti: "AI ragu; Admin Kota meninjau foto Anda secara manual." },
  { s: "foto_ulang", arti: "Bukti ditolak; ada di Perlu Tindak Lanjut beserta catatan alasannya." },
  { s: "selesai", arti: "Bukti lolos; warga punya 14 hari untuk menilai hasil perbaikan." },
  { s: "dibuka_kembali", arti: "Warga menilai belum beres; tugas aktif lagi sebagai Laporan ulang." },
];

const PINTASAN: DataPanduan["pintasan"] = [
  { label: "Tugas Saya", sub: "Daftar tugas aktif & foto bukti", href: "/petugas/tugas", ikon: ClipboardList },
  { label: "Perlu Tindak Lanjut", sub: "Foto ulang & laporan ulang", href: "/petugas/tindak-lanjut", ikon: RotateCcw },
  { label: "Peta Tugas", sub: "Titik tugas & rute harian", href: "/petugas/peta", ikon: IkonPeta },
  { label: "Riwayat Pekerjaan", sub: "Tugas yang sudah selesai", href: "/petugas/riwayat", ikon: History },
];

const TOPIK: DataPanduan["topik"] = [
  {
    id: "harian",
    judul: "Alur harian",
    ikon: CheckCircle2,
    tanya: [
      {
        t: "Tugas mana yang harus dikerjakan lebih dulu?",
        j: "Ikuti daftar “Kerjakan dulu” di Beranda. Urutannya otomatis dari skor prioritas (Kritis → Tinggi → Sedang → Rendah) dan sisa waktu paling mendesak; nomornya sama dengan nomor titik di peta.",
        tautan: { label: "Buka Beranda", href: "/petugas" },
      },
      {
        t: "Apa arti warna sisa waktu?",
        j: "Merah berarti target sudah lewat, kuning berarti jatuh tempo hari ini atau sisa ≤ 2 hari, abu-abu berarti masih aman. Tugas yang lewat batas muncul di kartu “Perlu perhatian”.",
      },
      {
        t: "Kenapa tombol Ambil Foto Bukti belum muncul?",
        j: "Tombol foto bukti baru muncul setelah Anda menekan Mulai Kerjakan di Detail Tugas. Tekan saat sudah tiba di lokasi agar waktu pengerjaan tercatat benar.",
      },
      {
        t: "Mengapa ada beberapa Laporan pendukung di satu tugas?",
        j: "Laporan warga dalam radius 20 meter untuk kerusakan sejenis digabung menjadi satu aduan. Buka “Lihat” pada kartu Laporan pendukung agar kerusakan di sekitarnya ikut diperbaiki sekaligus.",
      },
    ],
  },
  {
    id: "foto",
    judul: "Foto bukti perbaikan",
    ikon: Camera,
    tanya: [
      {
        t: "Kenapa foto tidak bisa dipilih dari galeri atau laptop?",
        j: "Demi keaslian jejak audit publik, bukti wajib dipotret langsung dari kamera HP di titik aduan. Sistem memeriksa kamera langsung, akurasi GPS, jarak ≤ 30 meter, dan waktu dari server.",
      },
      {
        t: "Bagaimana agar foto langsung lolos pemeriksaan pertama?",
        j: "Tunggu GPS terkunci (indikator hijau), berdiri ≤ 30 m dari titik, dan samakan sudut dengan foto warga yang tampil sebagai panduan. Pastikan area perbaikan terlihat jelas dan tidak tertutup kendaraan atau orang.",
      },
      {
        t: "Apa beda pemeriksaan [Sistem] dan [AI]?",
        j: "[Sistem] memeriksa fakta teknis: kamera langsung, jarak GPS, dan waktu server. [AI] hanya menilai apakah perbaikan terlihat dibanding foto warga. Bila AI ragu, foto diteruskan ke Admin Kota untuk ditinjau manual.",
      },
      {
        t: "Bisa unggah foto bukti lewat laptop?",
        j: "Tidak. Di laptop, pindai kode QR pada kartu “Unggah bukti lewat HP” untuk membuka tugas yang sama di HP, lalu potret dari sana.",
      },
    ],
  },
  {
    id: "lanjut",
    judul: "Foto ulang & laporan ulang",
    ikon: RotateCcw,
    tanya: [
      {
        t: "Apa yang dilakukan jika tugas masuk Foto Ulang?",
        j: "Buka Perlu Tindak Lanjut, baca catatan alasannya (misalnya sudut terlalu jauh atau perbaikan belum terlihat), lalu potret ulang di lokasi yang sama sebelum batas waktu habis.",
        tautan: { label: "Buka Tindak Lanjut", href: "/petugas/tindak-lanjut" },
      },
      {
        t: "Apa itu Laporan ulang?",
        j: "Tugas Selesai yang dinilai warga “belum beres” dalam masa tanggapan 14 hari. Tugas aktif kembali dengan label Laporan ulang; periksa ulang hasil perbaikan dan kirim bukti baru.",
      },
    ],
  },
  {
    id: "kendala",
    judul: "Kendala lapangan",
    ikon: TriangleAlert,
    tanya: [
      {
        t: "Pengerjaan tertunda karena cuaca atau material?",
        j: "Di Detail Tugas, ketuk “Laporkan kendala ke operator”. Pilih alasan, usulan tambahan waktu (+1/+3/+7 hari), dan catatan. Operator OPD akan menindaklanjuti atau mengajukan perpanjangan resmi ke Admin Kota.",
      },
      {
        t: "Lokasi di peta tidak sesuai kondisi di lapangan?",
        j: "Periksa Laporan pendukung dan foto warga untuk patokan, lalu laporkan kendala ke operator dengan catatan posisi sebenarnya. Jangan memotret bukti di titik lain karena akan ditolak pemeriksaan jarak.",
      },
      {
        t: "GPS tidak akurat atau kamera tidak bisa dibuka?",
        j: "Izinkan akses lokasi & kamera untuk ADUHAI di pengaturan browser, nyalakan GPS mode akurasi tinggi, dan tunggu beberapa detik di tempat terbuka. Bila tetap gagal, laporkan kendala ke operator.",
      },
    ],
  },
  {
    id: "peta",
    judul: "Peta & aplikasi",
    ikon: Smartphone,
    tanya: [
      {
        t: "Bagaimana melihat tugas terdekat dari posisi saya?",
        j: "Buka Peta Tugas di HP lalu ketuk chip “Dekat saya”. Titik diurutkan dari jarak GPS Anda, dan tombol Navigasi membuka rute Google Maps.",
        tautan: { label: "Buka Peta Tugas", href: "/petugas/peta" },
      },
      {
        t: "Apa titik berwarna kecil di peta?",
        j: "Itu Lokasi penting (sekolah, rumah sakit, pasar, dll.). Aduan di dekatnya mendapat tambahan skor prioritas. Ketuk “?” di samping kotak Lokasi penting untuk melihat arti warnanya.",
      },
      {
        t: "Bisa pasang ADUHAI seperti aplikasi di HP?",
        j: "Bisa. Ketuk “Pasang” pada banner Pasang ADUHAI di HP, atau menu browser → Tambahkan ke layar utama. Aplikasi terbuka lebih cepat tanpa perlu unduh dari toko aplikasi.",
      },
    ],
  },
];

/** Bantuan Petugas Lapangan: kerangka sama dengan Bantuan admin & OPD, isi khusus petugas. */
export function BantuanPetugas() {
  return (
    <PanduanInteraktif
      alur={ALUR}
      judulAlur="Alur kerja petugas"
      ketAlur="Dari tugas diterima sampai perbaikan disahkan."
      status={STATUS}
      pintasan={PINTASAN}
      topik={TOPIK}
      placeholder="Cari pertanyaan, mis. “foto ulang” atau “GPS”"
      kontak="Kendala akun atau perubahan wilayah kerja? Hubungi Operator OPD dinas Anda."
    />
  );
}
