import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { getAduan } from "@/server/dal/aduan";
import { getTimelineAduan, listLaporanSaya } from "@/server/dal/laporan";
import { Skeleton } from "@/components/ui";
import { FooterWarga, NavbarWarga } from "@/components/warga";
import {
  buatContohLaporanku,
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

  let daftarLaporan: ItemLaporanku[];

  try {
    const laporanSaya = await listLaporanSaya(sesi);
    if (laporanSaya.length > 0) {
      // Ambil detail & timeline secara berurutan hanya untuk item pertama agar tidak memicu lonjakan koneksi N+1 ke Postgres.
      const pertama = laporanSaya[0];
      let aduanPertama: Awaited<ReturnType<typeof getAduan>> = null;
      let timelinePertama: Awaited<ReturnType<typeof getTimelineAduan>> = null;
      if (pertama.aduan?.id) {
        try {
          aduanPertama = await getAduan(sesi, pertama.aduan.id);
          timelinePertama = await getTimelineAduan(sesi, pertama.aduan.id);
        } catch (errDetail) {
          console.warn("Gagal memuat detail tambahan laporan pertama", errDetail);
        }
      }

      daftarLaporan = laporanSaya.map((lap, idx) =>
        petakanLaporanSayaKeItem(
          lap,
          idx === 0 ? aduanPertama : null,
          idx === 0 ? (timelinePertama ?? []) : [],
        ),
      );
    } else {
      daftarLaporan = [];
    }
  } catch (e) {
    console.warn("Gagal memuat daftar laporan warga, memakai data contoh", e);
    daftarLaporan = buatContohLaporanku();
  }

  return (
    <div className="flex min-h-screen flex-col bg-page">
      <NavbarWarga namaWarga={sesi.nama} jumlahNotifikasi={jumlahNotifikasi} />

      <main className="flex-1 pb-12">
        <LaporankuClient
          daftarLaporan={daftarLaporan}
          kueriAwal={kueriAwal}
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
