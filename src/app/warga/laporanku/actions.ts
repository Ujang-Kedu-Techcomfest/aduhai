"use server";

import { requireRole } from "@/server/auth";
import { getAduan } from "@/server/dal/aduan";
import { getTimelineAduan, listLaporanSaya } from "@/server/dal/laporan";
import { getAduanPublikTanpaCache } from "@/server/dal/publik";
import {
  petakanLaporanSayaKeItem,
  type ItemLaporanku,
} from "@/components/warga/laporanku-helper";

/** Muat detail aduan, timeline asli, dan foto laporan untuk item Laporanku yang dipilih warga. */
export async function muatDetailLaporankuAksi(
  laporanKode: string,
  aduanId: string,
  aduanKode: string,
): Promise<ItemLaporanku | null> {
  const sesi = await requireRole("warga");
  const daftar = await listLaporanSaya(sesi);
  const lap = daftar.find((l) => l.kode === laporanKode);
  if (!lap) return null;

  const [aduanRingkas, timeline, publik] = await Promise.all([
    getAduan(sesi, aduanId),
    getTimelineAduan(sesi, aduanId),
    getAduanPublikTanpaCache(aduanKode).catch(() => null),
  ]);

  return petakanLaporanSayaKeItem(lap, aduanRingkas, timeline ?? [], publik);
}
