import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DetailAduanUmum } from "@/components/aduan/detail-umum";
import { KartuAksi, KELAS_AKSI_UTAMA } from "@/components/aduan/kartu-aksi";
import { KerangkaDetail } from "@/components/aduan/kerangka-detail";
import { muatLokasiPetaUmum } from "@/server/dal/lokasi-peta-umum";
import { getAduanPublik } from "@/server/dal/publik";

export const metadata: Metadata = {
  title: "Detail Aduan Publik — ADUHAI",
  description:
    "Rincian laporan kerusakan fasilitas umum, skor prioritas, timeline penanganan, dan bukti perbaikan terverifikasi.",
};

async function KontenDetailAduanPublik({
  params,
}: {
  params: Promise<{ kode: string }>;
}) {
  const { kode } = await params;
  const bersih = decodeURIComponent(kode).trim();

  const [detail, lokasiPeta] = await Promise.all([getAduanPublik(bersih), muatLokasiPetaUmum()]);

  if (!detail) notFound();

  return (
    <DetailAduanUmum
      peran="publik"
      detail={detail}
      timeline={detail.timeline}
      lokasiPenting={lokasiPeta}
      kembali={{ href: "/aduan", label: "Kembali ke Daftar Aduan" }}
      kartuAksi={
        detail.status === "selesai" || detail.status === "selesai_terverifikasi" ? (
          <KartuAksi
            judul="Kerusakannya muncul lagi?"
            ket="Masuk sebagai warga untuk membuat laporan baru di lokasi ini."
          >
            <Link href="/masuk" className={KELAS_AKSI_UTAMA}>
              Masuk untuk melapor
            </Link>
          </KartuAksi>
        ) : (
          <KartuAksi
            judul="Anda mengalami kerusakan yang sama?"
            ket="Masuk sebagai warga untuk mendukung laporan ini. Makin banyak pelapor, makin tinggi skor prioritasnya."
          >
            <Link href="/masuk" className={KELAS_AKSI_UTAMA}>
              Masuk untuk mendukung
            </Link>
          </KartuAksi>
        )
      }
    />
  );
}

export default function HalamanDetailAduanPublik({
  params,
}: {
  params: Promise<{ kode: string }>;
}) {
  return (
    <Suspense fallback={<KerangkaDetail />}>
      <KontenDetailAduanPublik params={params} />
    </Suspense>
  );
}
