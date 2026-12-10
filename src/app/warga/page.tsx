import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { Skeleton } from "@/components/ui";
import {
  NavbarWarga,
  HeroBeranda,
  PemeriksaanBukti,
  FooterWarga,
} from "@/components/warga";
import { ambilBadgeWarga } from "./badge-warga";
import { BagianPetaBeranda } from "@/components/publik/bagian-peta-beranda";
import { BagianDataBeranda, KerangkaBerandaPublik } from "@/components/publik/bagian-data-beranda";

async function IsiBerandaWarga() {
  // Sinyal bahwa komponen ini membaca data request-bound dinamis (sesi pengguna & waktu laporan)
  await connection();

  // 1. Guard role: pastikan sesi login sebagai role warga
  const sesi = await requireRole("warga");

  // 2. Ambil data aduan publik terbaru & badge notifikasi warga secara paralel
  const { jumlahNotifikasi } = await ambilBadgeWarga(sesi);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      {/* 1. Navigasi Bar Khusus Warga */}
      <NavbarWarga namaWarga={sesi.nama} jumlahNotifikasi={jumlahNotifikasi} />

      {/* 2. Konten Utama Beranda Warga — tiap seksi punya background berbeda & tegas */}
      <main className="flex-1">
        {/* Hero: Navy #0F2C59 + ombak lengkung */}
        <HeroBeranda />

        {/* Data kota (sama dengan tamu, tautan ke halaman warga) */}
        <Suspense fallback={<KerangkaBerandaPublik />}>
          <BagianDataBeranda mode="warga" />
        </Suspense>

        <Suspense fallback={<div className="wadah pb-14"><Skeleton className="h-[420px] rounded-[20px] sm:h-[490px]" /></div>}>
          <BagianPetaBeranda awalanDetail="/warga/aduan" hrefPetaLengkap="/warga/peta" />
        </Suspense>

        <PemeriksaanBukti />

      </main>

      {/* 3. Footer: Navy #0F2C59 */}
      <FooterWarga />
    </div>
  );
}

export default function BerandaWarga() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8FAFC]">
          <div className="h-20 border-b border-border bg-white" />
          <div className="wadah py-12 space-y-8">
            <Skeleton className="h-16 w-full rounded-2xl" />
            <Skeleton className="h-[420px] w-full rounded-[20px]" />
            <Skeleton className="h-72 w-full rounded-[15px]" />
          </div>
        </div>
      }
    >
      <IsiBerandaWarga />
    </Suspense>
  );
}
