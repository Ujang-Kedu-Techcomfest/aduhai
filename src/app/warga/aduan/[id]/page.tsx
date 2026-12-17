import { AturSorotLaporanku } from "@/components/warga/sorot-laporanku";
import type { FaktorSkor } from "@/domain/prioritas";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { asc, sql } from "drizzle-orm";
import { db } from "@/db";
import { lokasiPenting } from "@/db/schema";
import { requireRole } from "@/server/auth";
import type { LokasiPeta } from "@/server/dal/admin-kelola";
import { getAduan, getAduanWargaByKode } from "@/server/dal/aduan";
import { getTimelineAduan } from "@/server/dal/laporan";
import { getAduanPublikTanpaCache } from "@/server/dal/publik";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { Skeleton } from "@/components/ui";
import { gabungLokasiPentingWarga } from "@/components/warga/lapor-helper";
import {
  isUuid,
  petakanDetailDariDb,
  type DetailAduanData,
} from "@/components/warga/detail-aduan-helper";
import { DetailAduanClient } from "./detail-aduan-client";

export const metadata = {
  title: "Detail Laporan — ADUHAI Warga",
  description:
    "Pantau rincian aduan kerusakan fasilitas umum, skor prioritas, riwayat penanganan, dan bukti perbaikan.",
};

async function KontenDetailAduan({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ dari?: string }>;
}) {
  await connection();
  const [{ id }, sp, sesi] = await Promise.all([
    params,
    searchParams,
    requireRole("warga"),
  ]);
  const bersih = decodeURIComponent(id).trim();
  const dariSemua = sp.dari === "semua";
  const dariLapor = sp.dari === "lapor";
  const [{ ambang }, barisLokasi] = await Promise.all([
    bacaPengaturan(),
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
    barisLokasi.map((b) => ({
      nama: b.nama,
      jenis: b.jenis,
      radiusM: b.radiusM,
      lat: Number(b.lat),
      lng: Number(b.lng),
    })),
  );

  // Aduan milik warga ini (uuid atau kode ADH-/ADU-) dicari langsung di DB bersama timeline-nya. Aduan warga lain
  // yang terbuka di peta publik (tautan dari "Semua laporan") dimuat lewat `getAduanPublikTanpaCache`.
  const milik = isUuid(bersih) ? await getAduan(sesi, bersih) : await getAduanWargaByKode(sesi, bersih);
  let detail: DetailAduanData;
  let sumberPublik: { faktorSkor: FaktorSkor | null; dianalisisAi: boolean; aduanAsal: { kode: string } | null } | null = null;
  if (milik) {
    const [timelineMilik, publikMilik] = await Promise.all([
      getTimelineAduan(sesi, milik.id),
      getAduanPublikTanpaCache(milik.kode).catch(() => null),
    ]);
    if (publikMilik) sumberPublik = publikMilik;
    detail = petakanDetailDariDb(
      {
        ...milik,
        keparahan: publikMilik?.keparahan,
        jumlahPelapor: publikMilik?.jumlahPelapor,
        deskripsi: publikMilik?.deskripsi,
        titik: publikMilik?.titik,
        opd: publikMilik?.opd,
        fotoSebelumUrl: publikMilik?.fotoSebelumUrl,
        fotoSesudahUrl: publikMilik?.fotoSesudahUrl,
        skorAi: publikMilik?.skorAi,
      },
      timelineMilik ?? [],
      ambang,
    );
  } else {
    const publik = isUuid(bersih)
      ? null
      : await getAduanPublikTanpaCache(bersih).catch((e) => {
        console.error("Gagal memuat aduan publik untuk detail", e);
        return null;
      });
    if (!publik) notFound();
    const timelinePublik = publik.timeline.map((t, idx) => ({
      dari: idx > 0 ? publik.timeline[idx - 1].ke : null,
      ke: t.ke,
      catatan: null,
      olehRole: null,
      dibuatPada: t.dibuatPada,
    }));
    sumberPublik = publik;
    detail = petakanDetailDariDb(publik, timelinePublik, ambang);
  }

  const milikSaya = Boolean(milik);
  const dariLaporanku = milikSaya && !dariSemua && !dariLapor;

  return (
    <div className="flex flex-1 flex-col">
      <AturSorotLaporanku nilai={dariLaporanku} />
      <main className="flex-1 pb-12">
        <DetailAduanClient
          detail={detail}
          faktorSkor={sumberPublik?.faktorSkor ?? null}
          dianalisisAi={sumberPublik?.dianalisisAi ?? false}
          kodeAsal={sumberPublik?.aduanAsal?.kode ?? null}
          milikSaya={milikSaya}
          lokasiPenting={lokasiPeta}
          kembaliHref={
            dariLapor
              ? "/warga/lapor"
              : dariLaporanku
                ? "/warga/laporanku"
                : "/warga/semua-laporan"
          }
          kembaliLabel={
            dariLapor
              ? "Kembali ke Buat Laporan"
              : dariLaporanku
                ? "Kembali ke Laporanku"
                : "Kembali ke Semua Aduan"
          }
        />
      </main>
    </div>
  );
}

export default function HalamanDetailAduanWarga({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ dari?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 flex-col">
          <main className="wadah space-y-6 py-8">
            <Skeleton className="h-10 w-72" />
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <Skeleton className="h-96 rounded-xl lg:col-span-7" />
              <Skeleton className="h-96 rounded-xl lg:col-span-5" />
            </div>
          </main>
        </div>
      }
    >
      <KontenDetailAduan params={params} searchParams={searchParams} />
    </Suspense>
  );
}
