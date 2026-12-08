import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { getAduan } from "@/server/dal/aduan";
import { getTimelineAduan, listLaporanSaya } from "@/server/dal/laporan";
import { getAduanPublikTanpaCache } from "@/server/dal/publik";
import { Skeleton } from "@/components/ui";
import { FooterWarga, NavbarWarga } from "@/components/warga";
import {
  petakanLaporanSayaKeItem,
  type ItemLaporanku,
} from "@/components/warga/laporanku-helper";
import { ambilBadgeWarga } from "../badge-warga";
import { LaporankuClient } from "./laporanku-client";

export const metadata = {
  title: "Laporanku — ADUHAI",
  description:
    "Pantau setiap tahap penanganan laporan Anda, dari pemeriksaan AI sampai Anda menilai hasil perbaikannya.",
};

async function KontenLaporanku({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await connection();
  const [sesi, sp] = await Promise.all([requireRole("warga"), searchParams]);
  const kueriAwal = typeof sp.q === "string" ? sp.q : "";
  const { jumlahNotifikasi } = await ambilBadgeWarga(sesi);

  let daftarLaporan: ItemLaporanku[] = [];
  let gagalMuat = false;

  try {
    const laporanSaya = await listLaporanSaya(sesi);
    if (laporanSaya.length > 0) {
      const pertama = laporanSaya[0];
      let aduanPertama: Awaited<ReturnType<typeof getAduan>> = null;
      let timelinePertama: Awaited<ReturnType<typeof getTimelineAduan>> = null;
      let publikPertama: Awaited<ReturnType<typeof getAduanPublikTanpaCache>> = null;

      if (pertama.aduan?.id) {
        try {
          [aduanPertama, timelinePertama, publikPertama] = await Promise.all([
            getAduan(sesi, pertama.aduan.id),
            getTimelineAduan(sesi, pertama.aduan.id),
            getAduanPublikTanpaCache(pertama.aduan.kode).catch(() => null),
          ]);
        } catch (errDetail) {
          console.warn("Gagal memuat detail tambahan laporan pertama", errDetail);
        }
      }

      daftarLaporan = laporanSaya.map((lap, idx) =>
        petakanLaporanSayaKeItem(
          lap,
          idx === 0 ? aduanPertama : null,
          idx === 0 ? (timelinePertama ?? []) : [],
          idx === 0 ? publikPertama : null,
        ),
      );
    }
  } catch (e) {
    console.error("Gagal memuat daftar laporan warga", e);
    gagalMuat = true;
  }

  return (
    <div className="flex min-h-screen flex-col bg-page">
      <NavbarWarga namaWarga={sesi.nama} jumlahNotifikasi={jumlahNotifikasi} />

      <main className="flex-1 pb-12">
        <LaporankuClient
          daftarLaporan={daftarLaporan}
          kueriAwal={kueriAwal}
          gagalMuat={gagalMuat}
        />
      </main>

      <FooterWarga />
    </div>
  );
}

export default function HalamanLaporanku({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col bg-page">
          <div className="h-[72px] w-full border-b border-border bg-card px-6 py-4">
            <Skeleton className="h-8 w-48" />
          </div>
          <main className="wadah space-y-6 py-8">
            <Skeleton className="h-14 w-full rounded-large" />
            <Skeleton className="h-9 w-48" />
            <Skeleton className="h-[600px] w-full rounded-large" />
          </main>
        </div>
      }
    >
      <KontenLaporanku searchParams={searchParams} />
    </Suspense>
  );
}
