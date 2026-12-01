import type { LucideIcon } from "lucide-react";
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  ClipboardCheck,
  ClipboardList,
  FileCheck2,
  FilePlus2,
  HelpCircle,
  History,
  Home,
  Inbox,
  LayoutDashboard,
  ListChecks,
  MapPin,
  MoreHorizontal,
  RotateCcw,
  Settings,
  ShieldCheck,
  Users,
  Wrench,
} from "lucide-react";

export type ItemNavigasi = {
  id: string;
  label: string;
  href: string;
  ikon: LucideIcon;
  badge?: number;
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
        ikon: FileCheck2,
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
        ikon: Activity,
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
        ikon: Settings,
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
    judul: "Tugas",
    items: [
      { id: "beranda", label: "Beranda", href: "/petugas", ikon: Home },
      {
        id: "tugas-saya",
        label: "Tugas Saya",
        href: "/petugas/tugas",
        ikon: ListChecks,
      },
      {
        id: "tindak-lanjut",
        label: "Perlu Tindak Lanjut",
        href: "/petugas/tindak-lanjut",
        ikon: RotateCcw,
      },
      {
        id: "peta-tugas",
        label: "Peta Tugas",
        href: "/petugas/peta",
        ikon: MapPin,
      },
    ],
  },
  {
    judul: "Pemantauan",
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
  { id: "tugas", label: "Tugas", href: "/petugas/tugas", ikon: ListChecks },
  {
    id: "tindak-lanjut",
    label: "Tindak Lanjut",
    href: "/petugas/tindak-lanjut",
    ikon: RotateCcw,
  },
  { id: "peta", label: "Peta", href: "/petugas/peta", ikon: MapPin },
  {
    id: "lainnya",
    label: "Lainnya",
    href: "/petugas/lainnya",
    ikon: MoreHorizontal,
  },
];

export const MENU_PUBLIK: ItemNavigasi[] = [
  { id: "beranda", label: "Beranda", href: "/", ikon: Home },
  { id: "peta", label: "Peta & Aduan", href: "/peta", ikon: MapPin, segera: true },
  { id: "statistik", label: "Statistik", href: "/statistik", ikon: BarChart3, segera: true },
  { id: "bantuan", label: "Bantuan", href: "/bantuan", ikon: HelpCircle, segera: true },
];

export const MENU_WARGA: ItemNavigasi[] = [
  { id: "beranda", label: "Beranda", href: "/warga", ikon: Home },
  {
    id: "laporanku",
    label: "Laporanku",
    href: "/warga/laporanku",
    ikon: ClipboardCheck,
    segera: true,
  },
  {
    id: "verifikasi",
    label: "Verifikasi Perbaikan",
    href: "/warga/verifikasi",
    ikon: ShieldCheck,
    segera: true,
  },
  { id: "bantuan", label: "Bantuan", href: "/warga/bantuan", ikon: HelpCircle, segera: true },
];

export const IKON_AKSI_UMUM = {
  notifikasi: Bell,
  lapor: FilePlus2,
};
