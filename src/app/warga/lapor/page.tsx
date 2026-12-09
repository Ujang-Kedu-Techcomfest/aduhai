import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { asc, sql } from "drizzle-orm";
import { db } from "@/db";
import { lokasiPenting } from "@/db/schema";
import { requireRole } from "@/server/auth";
import type { LokasiPeta } from "@/server/dal/admin-kelola";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { getAduanPublikTanpaCache } from "@/server/dal/publik";
import {
  getVerifikasiPerbaikan,
  listVerifikasiPerbaikan,
} from "@/server/dal/tanggapan";
import { Skeleton } from "@/components/ui";
import { FooterWarga, NavbarWarga } from "@/components/warga";
import {
  buatDataLaporUlangAwalDariDb,
  gabungLokasiPentingWarga,
  type DataAwalLaporUlang,
} from "@/components/warga/lapor-helper";
import { ambilBadgeWarga } from "../badge-warga";
import { BuatLaporanClient } from "./buat-laporan-client";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const metadata = {
  title: "Buat Laporan Kerusakan — ADUHAI",
  description:
    "Ambil foto kerusakan langsung di lokasi, lengkapi informasi, dan analisis AI sebelum mengirim laporan.",
};

type SearchParamsLapor = Promise<{
  step?: string;
  ulang?: string;
}>;

async function KontenBuatLaporan({
  searchParams,
}: {
  searchParams: SearchParamsLapor;
}) {
  await connection();
  const [sesi, sp] = await Promise.all([requireRole("warga"), searchParams]);
  const [{ jumlahNotifikasi }, pengaturan, lokasiBaris] = await Promise.all([
    ambilBadgeWarga(sesi),
    bacaPengaturan().catch(() => ({ izinGaleriWarga: true })),
    db
      .select({
        nama: lokasiPenting.nama,
        jenis: lokasiPenting.jenis,
        radiusM: lokasiPenting.radiusM,
        lat: sql<number>`ST_Y(${lokasiPenting.lokasi})`,
        lng: sql<number>`ST_X(${lokasiPenting.lokasi})`,
      })
      .from(lokasiPenting)
      .orderBy(asc(lokasiPenting.nama))
      .catch(() => []),
  ]);
  const lokasiPeta: LokasiPeta[] = gabungLokasiPentingWarga(
    lokasiBaris.map((b) => ({
      nama: b.nama,
      jenis: b.jenis,
      radiusM: b.radiusM,
      lat: Number(b.lat),
      lng: Number(b.lng),
    })),
  );

  let ulangAwal: DataAwalLaporUlang | null = null;
  const targetUlang = typeof sp.ulang === "string" ? sp.ulang.trim() : "";
  if (targetUlang) {
    let targetId = UUID_REGEX.test(targetUlang) ? targetUlang : null;
    if (!targetId) {
      const daftar = await listVerifikasiPerbaikan(sesi, { tab: "semua" }).catch(
        () => [],
      );
      const cocok = daftar.find(
        (d) => d.kode.toLowerCase() === targetUlang.toLowerCase(),
      );
      targetId = cocok?.aduanId ?? null;
    }

    const detail = targetId
      ? await getVerifikasiPerbaikan(sesi, targetId).catch(() => null)
      : null;

    if (!detail || !detail.bolehMenilai) {
      redirect(
        detail
          ? `/warga/verifikasi?kode=${encodeURIComponent(detail.kode)}`
          : "/warga/verifikasi",
      );
    }

    const publik = await getAduanPublikTanpaCache(detail.kode).catch(() => null);
    ulangAwal = buatDataLaporUlangAwalDariDb(detail, publik);
  }

  return (
    <div className="flex min-h-screen flex-col bg-page">
      <NavbarWarga namaWarga={sesi.nama} jumlahNotifikasi={jumlahNotifikasi} />

      <main className="flex-1 pb-12">
        <BuatLaporanClient
          ulangAwal={ulangAwal}
          izinGaleri={pengaturan.izinGaleriWarga}
          lokasiPenting={lokasiPeta}
        />
      </main>

      <FooterWarga />
    </div>
  );
}

export default function HalamanBuatLaporan({
  searchParams,
}: {
  searchParams: SearchParamsLapor;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col bg-page">
          <div className="h-[72px] w-full border-b border-border bg-card px-6 py-4">
            <div className="wadah flex items-center justify-between">
              <Skeleton className="h-8 w-36" />
              <Skeleton className="h-8 w-72 hidden md:block" />
              <Skeleton className="h-9 w-28" />
            </div>
          </div>
          <main className="wadah flex-1 space-y-6 py-8">
            <Skeleton className="h-10 w-72" />
            <Skeleton className="h-[520px] w-full rounded-large" />
          </main>
        </div>
      }
    >
      <KontenBuatLaporan searchParams={searchParams} />
    </Suspense>
  );
}
