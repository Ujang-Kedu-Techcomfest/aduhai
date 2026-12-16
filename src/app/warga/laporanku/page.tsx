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
  type ItemPendukungLaporanku,
} from "@/components/warga/laporanku-helper";
import {
  muatLaporanPendukungUntukAduan,
  muatRingkasanAduanWarga,
  type RingkasanAduanItem,
} from "./muat-pendukung";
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
  const waktuReferensiMs = Date.now();
  const [sesi, sp] = await Promise.all([requireRole("warga"), searchParams]);
  const kueriAwal = typeof sp.q === "string" ? sp.q : "";
  const tabAwal = sp.tab === "nilai" ? ("siap_nilai" as const) : ("semua" as const);
  const kodeAwal = typeof sp.kode === "string" ? sp.kode : "";

  let daftarLaporan: ItemLaporanku[] = [];
  let gagalMuat = false;

  try {
    const laporanSaya = await listLaporanSaya(sesi);
    if (laporanSaya.length > 0) {
      const k = kodeAwal.trim().toLowerCase();
      const idxCocok = k
        ? laporanSaya.findIndex((l) => l.aduan?.kode.toLowerCase() === k)
        : -1;
      const idxMuat = idxCocok >= 0 ? idxCocok : 0;
      const target = laporanSaya[idxMuat];
      const aduanIds = laporanSaya
        .map((l) => l.aduan?.id)
        .filter((id): id is string => Boolean(id));
      let aduanTarget: Awaited<ReturnType<typeof getAduan>> = null;
      let timelineTarget: Awaited<ReturnType<typeof getTimelineAduan>> = null;
      let publikTarget: Awaited<ReturnType<typeof getAduanPublikTanpaCache>> = null;
      let pendukungTarget: ItemPendukungLaporanku[] = [];
      let ringkasanById: Record<string, RingkasanAduanItem> = {};

      if (target.aduan?.id) {
        try {
          [
            aduanTarget,
            timelineTarget,
            publikTarget,
            pendukungTarget,
            ringkasanById,
          ] = await Promise.all([
            getAduan(sesi, target.aduan.id),
            getTimelineAduan(sesi, target.aduan.id),
            getAduanPublikTanpaCache(target.aduan.kode).catch(() => null),
            muatLaporanPendukungUntukAduan(
              target.aduan.id,
              sesi.id,
            ).catch(() => []),
            muatRingkasanAduanWarga(aduanIds).catch(() => ({})),
          ]);
        } catch (errDetail) {
          console.warn("Gagal memuat detail tambahan laporan awal", errDetail);
        }
      } else if (aduanIds.length > 0) {
        ringkasanById = await muatRingkasanAduanWarga(aduanIds).catch(() => ({}));
      }

      daftarLaporan = laporanSaya.map((lap, idx) =>
        petakanLaporanSayaKeItem(
          lap,
          idx === idxMuat ? aduanTarget : null,
          idx === idxMuat ? (timelineTarget ?? []) : [],
          idx === idxMuat ? publikTarget : null,
          idx === idxMuat ? pendukungTarget : [],
          lap.aduan?.id ? (ringkasanById[lap.aduan.id] ?? null) : null,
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
          waktuReferensiMs={waktuReferensiMs}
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
