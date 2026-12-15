import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { kategori, lokasiPenting } from "@/db/schema";
import { requireRole } from "@/server/auth";
import type { LokasiPeta } from "@/server/dal/admin-kelola";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { getAduanPublikTanpaCache } from "@/server/dal/publik";
import {
  getVerifikasiPerbaikan,
  listVerifikasiPerbaikan,
} from "@/server/dal/tanggapan";
import { Skeleton } from "@/components/ui";
import { PitaKepala } from "@/components/publik/header-halaman";
import {
  buatDataLaporUlangAwalDariDb,
  gabungLokasiPentingWarga,
  susunKategoriLaporan,
  type DataAwalLaporUlang,
} from "@/components/warga/lapor-helper";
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
  const [pengaturan, lokasiBaris, kategoriBaris] = await Promise.all([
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
    db
      .select({ kode: kategori.kode, nama: kategori.nama, deskripsi: kategori.deskripsi })
      .from(kategori)
      .where(eq(kategori.aktif, true))
      .orderBy(asc(kategori.nama))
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
          ? `/warga/laporanku?tab=nilai&kode=${encodeURIComponent(detail.kode)}`
          : "/warga/laporanku?tab=nilai",
      );
    }

    const publik = await getAduanPublikTanpaCache(detail.kode).catch(() => null);
    ulangAwal = buatDataLaporUlangAwalDariDb(detail, publik);
  }

  return (
    <div className="flex flex-1 flex-col">

      <main className="flex-1 pb-12">
        <BuatLaporanClient
          ulangAwal={ulangAwal}
          izinGaleri={pengaturan.izinGaleriWarga}
          lokasiPenting={lokasiPeta}
          daftarKategori={susunKategoriLaporan(kategoriBaris)}
        />
      </main>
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
        <div className="flex flex-1 flex-col">
          <main className="flex-1 pb-12">
            <PitaKepala>
              <div className="max-w-2xl space-y-2">
                <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-[#BFDBFE]">
                  Pelaporan warga
                </p>
                <h1 className="text-balance text-[28px] font-bold leading-tight tracking-tight text-white sm:text-[36px]">
                  Buat Laporan Kerusakan
                </h1>
                <p className="text-[15px] leading-relaxed text-white/75 sm:text-[16px]">
                  Lampirkan foto kerusakan di lokasi, lengkapi rincian kondisi lapangan, dan periksa kecocokan laporan serupa sebelum mengirim aduan.
                </p>
              </div>
            </PitaKepala>
            <div className="wadah space-y-6 py-7 sm:py-9">
              <Skeleton className="h-[116px] w-full rounded-large" />
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <Skeleton className="h-[420px] w-full rounded-large lg:col-span-6" />
                <Skeleton className="h-[420px] w-full rounded-large lg:col-span-6" />
              </div>
            </div>
          </main>
        </div>
      }
    >
      <KontenBuatLaporan searchParams={searchParams} />
    </Suspense>
  );
}
