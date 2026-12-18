import "server-only";
import { asc, sql } from "drizzle-orm";
import { db } from "@/db";
import { lokasiPenting } from "@/db/schema";
import { gabungLokasiPentingWarga } from "@/components/warga/lapor-helper";
import type { LokasiPeta } from "@/server/dal/admin-kelola";

/** Fasilitas penting untuk peta halaman detail tamu & warga; gagal dibaca = peta tetap tampil. */
export async function muatLokasiPetaUmum(): Promise<LokasiPeta[]> {
  const baris = await db
    .select({
      nama: lokasiPenting.nama,
      jenis: lokasiPenting.jenis,
      radiusM: lokasiPenting.radiusM,
      lat: sql<number>`ST_Y(${lokasiPenting.lokasi})`,
      lng: sql<number>`ST_X(${lokasiPenting.lokasi})`,
    })
    .from(lokasiPenting)
    .orderBy(asc(lokasiPenting.nama))
    .catch(() => []);
  return gabungLokasiPentingWarga(baris.map((b) => ({ ...b, lat: Number(b.lat), lng: Number(b.lng) })));
}
