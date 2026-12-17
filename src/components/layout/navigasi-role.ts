import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  Bell,
  Building2,
  ClipboardCheck,
  ClipboardList,
  FilePlus2,
  HelpCircle,
  History,
  Home,
  Inbox,
  LayoutDashboard,
  LayoutGrid,
  ListChecks,
  Map,
  MapPin,
  RotateCcw,
  Scale,
  SlidersHorizontal,
  Users,
  Wrench,
} from "lucide-react";

export type ItemNavigasi = {
  id: string;
  label: string;
  href: string;
  ikon: LucideIcon;
  badge?: number;
  /** Awalan pathname tambahan yang tetap menandai menu ini aktif (mis. `/opd/tugas/` -> `Tugas Aktif`). */
  aktifAwalan?: string[];
  /** Halaman belum dibuat: tampil sebagai "Segera", bukan tautan (antislop R-24). */
  segera?: boolean;
};

export type GrupNavigasi = {
  judul: string;
  items: ItemNavigasi[];
};

export const MENU_ADMIN: GrupNavigasi[] = [
  {
    judul: "Operasional",
    items: [
      { id: "dashboard", label: "Dashboard", href: "/admin", ikon: LayoutDashboard },
      {
        id: "laporan-masuk",
        label: "Laporan Masuk",
        href: "/admin/laporan-masuk",
        ikon: Inbox,
      },
      {
        id: "daftar-aduan",
        label: "Daftar Aduan",
        href: "/admin/aduan",
        ikon: ClipboardList,
      },
      {
        id: "verifikasi-bukti",
        label: "Verifikasi Bukti",
        href: "/admin/verifikasi-bukti",
        ikon: Scale,
      },
    ],
  },
  {
    judul: "Pengawasan",
    items: [
      {
        id: "kinerja-opd",
        label: "Kinerja OPD",
        href: "/admin/kinerja",
        ikon: BarChart3,
      },
      {
        id: "log-aktivitas",
        label: "Log Aktivitas",
        href: "/admin/log",
        ikon: History,
      },
    ],
  },
  {
    judul: "Administrasi",
    items: [
      {
        id: "opd-petugas",
        label: "OPD & Petugas",
        href: "/admin/opd",
        ikon: Building2,
      },
      { id: "warga", label: "Warga", href: "/admin/warga", ikon: Users },
      {
        id: "pengaturan",
        label: "Pengaturan",
        href: "/admin/pengaturan",
        ikon: SlidersHorizontal,
      },
    ],
  },
];

export const MENU_OPERATOR: GrupNavigasi[] = [
  {
    judul: "Tugas",
    items: [
      { id: "beranda", label: "Beranda", href: "/opd", ikon: Home },
      {
        id: "tugas-masuk",
        label: "Tugas Masuk",
        href: "/opd/tugas-masuk",
        ikon: Inbox,
      },
      {
        id: "tugas-aktif",
        label: "Tugas Aktif",
        href: "/opd/tugas-aktif",
        aktifAwalan: ["/opd/tugas/"],
        ikon: Wrench,
      },
      {
        id: "tindak-lanjut",
        label: "Perlu Tindak Lanjut",
        href: "/opd/tindak-lanjut",
        ikon: RotateCcw,
      },
      { id: "peta-tugas", label: "Peta Tugas", href: "/opd/peta", ikon: MapPin },
    ],
  },
  {
    judul: "Tim",
    items: [
      { id: "tim-petugas", label: "Tim Petugas", href: "/opd/tim", ikon: Users },
    ],
  },
  {
    judul: "Pemantauan",
    items: [
      {
        id: "kinerja-opd",
        label: "Kinerja OPD",
        href: "/opd/kinerja",
        ikon: BarChart3,
      },
      {
        id: "riwayat",
        label: "Riwayat Pekerjaan",
        href: "/opd/riwayat",
        ikon: History,
      },
    ],
  },
];

export const MENU_PETUGAS_DESKTOP: GrupNavigasi[] = [
  {
    judul: "Tugas Saya",
    items: [
      { id: "beranda", label: "Beranda", href: "/petugas", ikon: Home },
      {
        id: "tugas",
        label: "Tugas Saya",
        href: "/petugas/tugas",
        aktifAwalan: ["/petugas/aduan/", "/petugas/bukti/"],
        ikon: ListChecks,
      },
      {
        id: "tindak-lanjut",
        label: "Perlu Tindak Lanjut",
        href: "/petugas/tindak-lanjut",
        ikon: RotateCcw,
      },
      {
        id: "peta",
        label: "Peta Tugas",
        href: "/petugas/peta",
        ikon: Map,
      },
    ],
  },
  {
    judul: "Pekerjaan",
    items: [
      {
        id: "riwayat",
        label: "Riwayat Pekerjaan",
        href: "/petugas/riwayat",
        ikon: History,
      },
    ],
  },
];

export const BOTTOM_NAV_PETUGAS: ItemNavigasi[] = [
  { id: "beranda", label: "Beranda", href: "/petugas", ikon: Home },
  {
    id: "tugas",
    label: "Tugas",
    href: "/petugas/tugas",
    aktifAwalan: ["/petugas/aduan/", "/petugas/bukti/"],
    ikon: ListChecks,
  },
  {
    id: "tindak-lanjut",
    label: "Tindak Lanjut",
    href: "/petugas/tindak-lanjut",
    ikon: RotateCcw,
  },
  { id: "peta", label: "Peta", href: "/petugas/peta", ikon: Map },
  {
    id: "lainnya",
    label: "Lainnya",
    href: "/petugas/lainnya",
    aktifAwalan: ["/petugas/riwayat", "/petugas/profil", "/petugas/bantuan"],
    ikon: LayoutGrid,
  },
];

export const MENU_PUBLIK: ItemNavigasi[] = [
  { id: "beranda", label: "Beranda", href: "/", ikon: Home },
  { id: "peta", label: "Peta & Aduan", href: "/peta", aktifAwalan: ["/aduan"], ikon: MapPin },
  { id: "statistik", label: "Tentang & Statistik", href: "/statistik", ikon: BarChart3 },
  { id: "bantuan", label: "Bantuan", href: "/bantuan", ikon: HelpCircle },
];

export const MENU_WARGA: ItemNavigasi[] = [
  { id: "beranda", label: "Beranda", href: "/warga", ikon: Home },
  // Sama dengan tamu: satu menu untuk peta sebaran + daftar/cari semua aduan.
  { id: "peta", label: "Peta & Aduan", href: "/warga/peta", aktifAwalan: ["/warga/semua-laporan"], ikon: Map },
  {
    id: "laporanku",
    label: "Laporanku",
    href: "/warga/laporanku",
    // Penilaian hasil perbaikan kini di Laporanku; alamat lama /warga/verifikasi dialihkan ke sini.
    aktifAwalan: ["/warga/aduan/", "/warga/verifikasi", "/warga/lapor"],
    ikon: ClipboardCheck,
  },
  { id: "statistik", label: "Tentang & Statistik", href: "/warga/statistik", ikon: BarChart3 },
  { id: "bantuan", label: "Bantuan", href: "/warga/bantuan", ikon: HelpCircle },
];

export const IKON_AKSI_UMUM = {
  notifikasi: Bell,
  lapor: FilePlus2,
};
