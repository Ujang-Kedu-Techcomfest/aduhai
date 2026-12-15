import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { getAduan } from "@/server/dal/aduan";
import { getTimelineAduan, listLaporanSaya } from "@/server/dal/laporan";
import { getAduanPublikTanpaCache } from "@/server/dal/publik";
import { Skeleton } from "@/components/ui";
import {
  petakanLaporanSayaKeItem,
  type ItemLaporanku,
} from "@/components/warga/laporanku-helper";
import { LaporankuClient } from "./laporanku-client";

export const metadata = {
  title: "Laporanku — ADUHAI",
  description:
    "Pantau setiap tahap penanganan laporan Anda dan nilai hasil perbaikannya.",
};

async function KontenLaporanku({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; tab?: string; kode?: string }>;
}) {
  await connection();
  const [sesi, sp] = await Promise.all([requireRole("warga"), searchParams]);
  const kueriAwal = typeof sp.q === "string" ? sp.q : "";
  const tabAwal = sp.tab === "nilai" ? ("siap_nilai" as const) : ("semua" as const);
  const kodeAwal = typeof sp.kode === "string" ? sp.kode : "";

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
    <div className="flex flex-1 flex-col">

      <main className="flex-1 pb-12">
        <LaporankuClient
          daftarLaporan={daftarLaporan}
          kueriAwal={kueriAwal}
          gagalMuat={gagalMuat}
          tabAwal={tabAwal}
          kodeAwal={kodeAwal}
        />
      </main>
    </div>
  );
}

export default function HalamanLaporanku({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; tab?: string; kode?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 flex-col">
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
