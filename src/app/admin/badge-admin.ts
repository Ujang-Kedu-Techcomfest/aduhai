import "server-only";
import type { SesiPengguna } from "@/server/auth";
import { listLaporanMasuk } from "@/server/dal/admin-aduan";
import { listPerpanjangan } from "@/server/dal/perpanjangan";
import { listVerifikasiBukti } from "@/server/dal/verifikasi-bukti";

/** Angka badge sidebar & lonceng admin, dipakai semua halaman admin. Gagal baca = 0 (tidak memblokir halaman). */
export async function ambilBadgeAdmin(sesi: SesiPengguna) {
  const [masuk, bukti, perpanjangan] = await Promise.all([
    listLaporanMasuk(sesi, { limit: 200 }).catch(() => []),
    listVerifikasiBukti(sesi, { status: "terbuka" }).catch(() => []),
    listPerpanjangan(sesi, { status: "diajukan" }).catch(() => []),
  ]);
  return {
    badge: { laporanMasuk: masuk.length, verifikasiBukti: bukti.length },
    jumlahNotifikasi: masuk.length + bukti.length + perpanjangan.length,
  };
}
