import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { muatLaporanPendukungUntukAduan } from "@/app/warga/laporanku/muat-pendukung";
import { DetailPendukungUmum } from "@/components/aduan/detail-pendukung";
import { KerangkaDetail } from "@/components/aduan/kerangka-detail";
import { AturSorotLaporanku } from "@/components/warga/sorot-laporanku";
import { nomorPendukung } from "@/domain/publik";
import { requireRole } from "@/server/auth";
import { getAduanWargaByKode } from "@/server/dal/aduan";
import { getTimelineAduan } from "@/server/dal/laporan";
import { muatLokasiPetaUmum } from "@/server/dal/lokasi-peta-umum";
import { getAduanPublikTanpaCache } from "@/server/dal/publik";

export const metadata: Metadata = {
  title: "Laporan Pendukung — ADUHAI Warga",
  description: "Rincian laporan warga yang mendukung aduan kerusakan fasilitas umum di titik yang sama.",
};

type Params = Promise<{ id: string; nomor: string }>;

async function Konten({ params }: { params: Params }) {
  await connection();
  const [{ id, nomor }, sesi] = await Promise.all([params, requireRole("warga")]);
  const n = nomorPendukung(nomor);
  if (!n) notFound();
  const kode = decodeURIComponent(id).trim();
  const [detail, aduanSaya, lokasi] = await Promise.all([
    getAduanPublikTanpaCache(kode),
    getAduanWargaByKode(sesi, kode),
    muatLokasiPetaUmum(),
  ]);
  if (!detail?.pendukung[n - 1]) notFound();
  // Kode laporan, pelaku, dan catatan timeline hanya untuk pelapor aduan ini.
  const [timeline, gabungan] = aduanSaya
    ? await Promise.all([getTimelineAduan(sesi, aduanSaya.id), muatLaporanPendukungUntukAduan(aduanSaya.id, sesi.id)])
    : [null, null];
  return (
    <div className="flex flex-1 flex-col">
      <AturSorotLaporanku nilai={Boolean(aduanSaya)} />
      <main className="flex-1 pb-12">
        <DetailPendukungUmum
          peran="warga"
          urlInduk={`/warga/aduan/${encodeURIComponent(detail.kode)}`}
          detail={detail}
          nomor={n}
          timeline={timeline ?? detail.timeline}
          timelineRinci={Boolean(timeline)}
          lokasiPenting={lokasi}
          milik={gabungan?.filter((l) => l.peran === "pendukung")}
        />
      </main>
    </div>
  );
}

export default function HalamanPendukungWarga({ params }: { params: Params }) {
  return (
    <Suspense fallback={<KerangkaDetail />}>
      <Konten params={params} />
    </Suspense>
  );
}
