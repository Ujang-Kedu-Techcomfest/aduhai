import "server-only";
import type { SesiPengguna } from "@/server/auth";
import { hitungNotifikasiBelumDibacaWarga } from "@/server/dal/notifikasi-warga";

/**
 * Angka badge ikon lonceng di NavbarWarga, dipakai semua halaman warga.
 * Gagal baca = 0 agar tidak memblokir halaman (selaras dengan `ambilBadgeAdmin`).
 */
export async function ambilBadgeWarga(
  sesi: SesiPengguna,
): Promise<{ jumlahNotifikasi: number }> {
  if (sesi.role !== "warga") return { jumlahNotifikasi: 0 };
  try {
    const jumlahNotifikasi = await hitungNotifikasiBelumDibacaWarga(sesi);
    return { jumlahNotifikasi };
  } catch (e) {
    console.error("[badge-warga] gagal menghitung notifikasi belum dibaca", e);
    return { jumlahNotifikasi: 0 };
  }
}
