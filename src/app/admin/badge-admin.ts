import "server-only";
import type { SesiPengguna } from "@/server/auth";
import { hitungBadgeAdmin } from "@/server/dal/notifikasi-admin";

/**
 * Angka badge sidebar & lonceng admin, dipakai semua halaman admin lewat layout.
 * Sidebar = antrean (Laporan Masuk, Verifikasi Bukti); lonceng = notifikasi belum dibaca saja (`hitungBelumDibaca`).
 * Gagal baca = 0 agar tidak memblokir halaman.
 */
export async function ambilBadgeAdmin(sesi: SesiPengguna) {
  if (sesi.role !== "admin") return { badge: { laporanMasuk: 0, verifikasiBukti: 0 }, jumlahNotifikasi: 0 };
  try {
    const b = await hitungBadgeAdmin(sesi);
    return { badge: { laporanMasuk: b.laporanMasuk, verifikasiBukti: b.verifikasiBukti }, jumlahNotifikasi: b.belumDibaca };
  } catch (e) {
    console.error("[badge-admin] gagal menghitung", e);
    return { badge: { laporanMasuk: 0, verifikasiBukti: 0 }, jumlahNotifikasi: 0 };
  }
}
