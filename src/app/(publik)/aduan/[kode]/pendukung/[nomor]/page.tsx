import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DetailPendukungUmum } from "@/components/aduan/detail-pendukung";
import { KerangkaDetail } from "@/components/aduan/kerangka-detail";
import { nomorPendukung } from "@/domain/publik";
import { muatLokasiPetaUmum } from "@/server/dal/lokasi-peta-umum";
import { getAduanPublik } from "@/server/dal/publik";

export const metadata: Metadata = {
  title: "Laporan Pendukung — ADUHAI",
  description: "Rincian laporan warga yang mendukung aduan kerusakan fasilitas umum di titik yang sama.",
};

type Params = Promise<{ kode: string; nomor: string }>;

async function Konten({ params }: { params: Params }) {
  const { kode, nomor } = await params;
  const n = nomorPendukung(nomor);
  if (!n) notFound();
  const [detail, lokasi] = await Promise.all([getAduanPublik(decodeURIComponent(kode).trim()), muatLokasiPetaUmum()]);
  if (!detail?.pendukung[n - 1]) notFound();
  return (
    <DetailPendukungUmum
      peran="publik"
      urlInduk={`/aduan/${encodeURIComponent(detail.kode)}`}
      detail={detail}
      nomor={n}
      timeline={detail.timeline}
      lokasiPenting={lokasi}
    />
  );
}

export default function HalamanPendukungPublik({ params }: { params: Params }) {
  return (
    <Suspense fallback={<KerangkaDetail />}>
      <Konten params={params} />
    </Suspense>
  );
}
