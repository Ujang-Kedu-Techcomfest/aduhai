import "server-only";
import type { SesiPengguna } from "@/server/auth";
import { hitungBelumDibaca } from "@/server/dal/notifikasi";

/**
 * Angka badge ikon lonceng di NavbarWarga, dipakai semua halaman warga: notifikasi belum dibaca (`hitungBelumDibaca`).
 * Gagal baca = 0 agar tidak memblokir halaman (selaras dengan `ambilBadgeAdmin`).
 */
export async function ambilBadgeWarga(
  sesi: SesiPengguna,
): Promise<{ jumlahNotifikasi: number }> {
  if (sesi.role !== "warga") return { jumlahNotifikasi: 0 };
  try {
    return { jumlahNotifikasi: await hitungBelumDibaca(sesi) };
  } catch (e) {
    console.error("[badge-warga] gagal menghitung notifikasi belum dibaca", e);
    return { jumlahNotifikasi: 0 };
  }
}
