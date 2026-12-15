import {
  Camera,
  CircleCheck,
  CirclePause,
  CircleX,
  Eye,
  Hourglass,
  RotateCcw,
  ScanSearch,
  Send,
  ShieldCheck,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { StatusAduan } from "@/domain/status";

/**
 * Satu-satunya pemetaan status → ikon. Dipakai semua peran (tamu, warga, admin, OPD, petugas)
 * agar status yang sama selalu bergambar sama. Label tugas khusus (belum dimulai, laporan ulang) ada di bawah.
 */
export const IKON_STATUS: Record<StatusAduan, LucideIcon> = {
  menunggu_verifikasi: Hourglass,
  ditolak: CircleX,
  didisposisikan: Send,
  dikerjakan: Wrench,
  menunggu_cek_bukti: ScanSearch,
  perlu_tinjau_bukti: Eye,
  foto_ulang: Camera,
  selesai: CircleCheck,
  selesai_terverifikasi: ShieldCheck,
  dibuka_kembali: RotateCcw,
};

export const IKON_BELUM_DIMULAI: LucideIcon = CirclePause;
export const IKON_LAPORAN_ULANG: LucideIcon = RotateCcw;
