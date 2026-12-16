import "server-only";
import { and, asc, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { laporan } from "@/db/schema";
import { urlFotoLaporan } from "@/server/foto";
import { formatWaktuIndonesia } from "@/components/warga/detail-aduan-helper";
import type { ItemPendukungLaporanku } from "@/components/warga/laporanku-helper";

/**
 * Memuat daftar laporan warga (utama + pendukung) pada aduan yang sama tanpa PII pelapor.
 * Menandatangani URL foto secara batch melalui bucket privat `laporan`.
 */
export async function muatLaporanPendukungUntukAduan(
  aduanId: string,
  pelaporIdSaatIni: string,
): Promise<ItemPendukungLaporanku[]> {
  const baris = await db
    .select({
      kode: laporan.kode,
      peran: laporan.peran,
      fotoPath: laporan.fotoPath,
      deskripsi: laporan.deskripsi,
      alamat: laporan.alamat,
      dibuatPada: laporan.dibuatPada,
      pelaporId: laporan.pelaporId,
    })
    .from(laporan)
    .where(and(eq(laporan.aduanId, aduanId), ne(laporan.statusLaporan, "ditolak")))
    .orderBy(asc(laporan.dibuatPada));

  const daftarPath = Array.from(
    new Set(
      baris
        .map((r) => r.fotoPath)
        .filter((p): p is string => typeof p === "string" && p.length > 0),
    ),
  );

  const petaFoto =
    daftarPath.length > 0
      ? await urlFotoLaporan(daftarPath).catch(
          (): Record<string, string> => ({}),
        )
      : {};

  let urutanPendukung = 0;

  return baris.map((row) => {
    const adalahUtama = row.peran === "utama";
    if (!adalahUtama) {
      urutanPendukung += 1;
    }

    return {
      kode: row.kode,
      peran: row.peran,
      label: adalahUtama ? "Laporan Induk" : `Laporan Pendukung #${urutanPendukung}`,
      tag: adalahUtama ? "Pelapor Utama" : `Pendukung #${urutanPendukung}`,
      waktu: formatWaktuIndonesia(new Date(row.dibuatPada)),
      deskripsi: row.deskripsi,
      alamat: row.alamat,
      fotoUrl: row.fotoPath ? (petaFoto[row.fotoPath] ?? null) : null,
      milikSaya: row.pelaporId === pelaporIdSaatIni,
    };
  });
}
