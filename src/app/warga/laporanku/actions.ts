"use server";

import { requireRole } from "@/server/auth";
import { getAduan } from "@/server/dal/aduan";
import { getTimelineAduan, listLaporanSaya } from "@/server/dal/laporan";
import { getAduanPublikTanpaCache } from "@/server/dal/publik";
import {
  petakanLaporanSayaKeItem,
  type ItemLaporanku,
} from "@/components/warga/laporanku-helper";
import {
  muatLaporanPendukungUntukAduan,
  muatRingkasanAduanWarga,
  type RingkasanAduanItem,
} from "./muat-pendukung";

/** Muat detail aduan, timeline asli, foto, dan daftar pendukung untuk item Laporanku yang dipilih warga. */
export async function muatDetailLaporankuAksi(
  laporanKode: string,
  aduanId: string,
  aduanKode: string,
): Promise<ItemLaporanku | null> {
  const sesi = await requireRole("warga");
  const daftar = await listLaporanSaya(sesi);
  const lap = daftar.find((l) => l.kode === laporanKode);
  // Aduan harus milik laporan warga ini: id/kode dari klien tidak dipercaya (cegah membaca aduan orang lain).
  if (!lap?.aduan || lap.aduan.id !== aduanId || lap.aduan.kode !== aduanKode) return null;

  const [aduanRingkas, timeline, publik, pendukungList, ringkasan] = await Promise.all([
    getAduan(sesi, aduanId),
    getTimelineAduan(sesi, aduanId),
    getAduanPublikTanpaCache(aduanKode).catch(() => null),
    muatLaporanPendukungUntukAduan(aduanId, sesi.id).catch(() => []),
    muatRingkasanAduanWarga([aduanId]).catch((): Record<string, RingkasanAduanItem> => ({})),
  ]);

  return petakanLaporanSayaKeItem(
    lap,
    aduanRingkas,
    timeline ?? [],
    publik,
    pendukungList,
    ringkasan[aduanId] ?? null,
  );
}
