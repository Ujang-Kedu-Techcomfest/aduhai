import type { Metadata } from "next";
import { Suspense } from "react";
import { KerangkaDaftarAduan, KontenDaftarAduan } from "@/components/publik/daftar-aduan-publik";

export const metadata: Metadata = {
  title: "Cari & Daftar Aduan Publik — ADUHAI",
  description:
    "Telusuri seluruh aduan infrastruktur publik berdasarkan kode laporan, alamat, status, kategori, atau kecamatan di Kota Semarang.",
};

type ParamCari = Promise<{ q?: string; status?: string; kategori?: string; kecamatan?: string; urut?: string; halaman?: string }>;

export default function HalamanDaftarAduanPublik({ searchParams }: { searchParams: ParamCari }) {
  return (
    <Suspense fallback={<KerangkaDaftarAduan />}>
      <KontenDaftarAduan mode="tamu" searchParams={searchParams} />
    </Suspense>
  );
}
