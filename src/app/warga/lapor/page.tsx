import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { Skeleton } from "@/components/ui";
import { FooterWarga, NavbarWarga } from "@/components/warga";
import { buatDataLaporUlangAwal } from "@/components/warga/lapor-helper";
import { ambilBadgeWarga } from "../badge-warga";
import { BuatLaporanClient } from "./buat-laporan-client";

export const metadata = {
  title: "Buat Laporan Kerusakan — ADUHAI",
  description:
    "Ambil foto kerusakan langsung di lokasi, lengkapi informasi, dan analisis AI sebelum mengirim laporan.",
};

type SearchParamsLapor = Promise<{
  step?: string;
  ulang?: string;
  kategori?: string;
  jenis?: string;
  alamat?: string;
  keparahan?: string;
  deskripsi?: string;
}>;

async function KontenBuatLaporan({
  searchParams,
}: {
  searchParams: SearchParamsLapor;
}) {
  await connection();
  const [sesi, sp] = await Promise.all([requireRole("warga"), searchParams]);
  const [{ jumlahNotifikasi }, pengaturan] = await Promise.all([
    ambilBadgeWarga(sesi),
    bacaPengaturan().catch(() => ({ izinGaleriWarga: true })),
  ]);
  const ulangAwal = sp.step === "3" ? buatDataLaporUlangAwal(sp) : null;

  return (
    <div className="flex min-h-screen flex-col bg-page">
      <NavbarWarga namaWarga={sesi.nama} jumlahNotifikasi={jumlahNotifikasi} />

      <main className="flex-1 pb-12">
        <BuatLaporanClient
          ulangAwal={ulangAwal}
          izinGaleri={pengaturan.izinGaleriWarga}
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
