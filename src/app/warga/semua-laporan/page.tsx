import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { KerangkaDaftarAduan, KontenDaftarAduan } from "@/components/publik/daftar-aduan-publik";

export const metadata = {
  title: "Semua Aduan — ADUHAI",
  description: "Cari dan pantau seluruh aduan kerusakan infrastruktur yang disampaikan warga Kota Semarang.",
};

type ParamCari = Promise<{ q?: string; status?: string; kategori?: string; kecamatan?: string; urut?: string; halaman?: string }>;

/** Sama persis dengan daftar aduan tamu (/aduan); bedanya tautan detail versi warga & tombol "Buat laporan". */
async function KontenSemuaLaporan({ searchParams }: { searchParams: ParamCari }) {
  await connection();
  await requireRole("warga");
  return <KontenDaftarAduan mode="warga" searchParams={searchParams} />;
}

export default function HalamanSemuaLaporan({ searchParams }: { searchParams: ParamCari }) {
  return (
    <Suspense fallback={<KerangkaDaftarAduan />}>
      <KontenSemuaLaporan searchParams={searchParams} />
    </Suspense>
  );
}
