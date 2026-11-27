import "server-only";
import { desc, eq, ne } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { aduan, kategori } from "@/db/schema";
import type { StatusAduan } from "@/domain/status";

export type AduanPublik = {
  kode: string;
  kategoriNama: string;
  status: StatusAduan;
  alamat: string | null;
  dibuatPada: Date;
};

/** Inti query tanpa cache. Diekspor terpisah supaya bisa diuji. */
export async function listAduanPublikTanpaCache(limit: number): Promise<AduanPublik[]> {
  return db
    .select({
      kode: aduan.kode,
      kategoriNama: kategori.nama,
      status: aduan.status,
      alamat: aduan.alamat,
      dibuatPada: aduan.dibuatPada,
    })
    .from(aduan)
    .innerJoin(kategori, eq(aduan.kategoriId, kategori.id))
    .where(ne(aduan.status, "ditolak"))
    .orderBy(desc(aduan.dibuatPada))
    .limit(limit);
}

/** Aduan terbaru untuk halaman publik, tanpa identitas pelapor/petugas. Ter-cache. */
export async function listAduanPublik(limit: number): Promise<AduanPublik[]> {
  "use cache";
  cacheTag("aduan-publik");
  cacheLife("minutes");
  return listAduanPublikTanpaCache(limit);
}
