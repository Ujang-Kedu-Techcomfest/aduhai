import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import type { SesiPengguna } from "@/server/auth";

/**
 * Angka badge sidebar & lonceng admin, dipakai semua halaman admin lewat layout.
 * Satu query COUNT ringan (filter sama dengan Laporan Masuk, Verifikasi Bukti, dan Perpanjangan),
 * tanpa mengambil daftar. Gagal baca = 0 agar tidak memblokir halaman.
 */
export async function ambilBadgeAdmin(sesi: SesiPengguna) {
  if (sesi.role !== "admin") return { badge: { laporanMasuk: 0, verifikasiBukti: 0 }, jumlahNotifikasi: 0 };
  try {
    const [r] = await db.execute<{ masuk: number; bukti: number; perpanjangan: number }>(sql`
      select
        (select count(*)::int from aduan where status = 'menunggu_verifikasi') as masuk,
        (select count(*)::int from sengketa where jenis = 'bukti_ragu' and status = 'terbuka') as bukti,
        (select count(*)::int from perpanjangan where status = 'diajukan') as perpanjangan`);
    const masuk = Number(r?.masuk ?? 0);
    const bukti = Number(r?.bukti ?? 0);
    const perpanjangan = Number(r?.perpanjangan ?? 0);
    return { badge: { laporanMasuk: masuk, verifikasiBukti: bukti }, jumlahNotifikasi: masuk + bukti + perpanjangan };
  } catch (e) {
    console.error("[badge-admin] gagal menghitung", e);
    return { badge: { laporanMasuk: 0, verifikasiBukti: 0 }, jumlahNotifikasi: 0 };
  }
}
