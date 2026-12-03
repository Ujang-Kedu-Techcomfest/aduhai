import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { listAduanPublikTanpaCache } from "@/server/dal/publik";
import { Skeleton } from "@/components/ui";
import {
  NavbarWarga,
  HeroBeranda,
  DaftarAduanTerbaru,
  PemeriksaanBukti,
  FooterWarga,
} from "@/components/warga";
import { ambilBadgeWarga } from "./badge-warga";

async function IsiBerandaWarga() {
  // Sinyal bahwa komponen ini membaca data request-bound dinamis (sesi pengguna & waktu laporan)
  await connection();

  // 1. Guard role: pastikan sesi login sebagai role warga
  const sesi = await requireRole("warga");

  // 2. Ambil data aduan publik terbaru & badge notifikasi warga secara paralel
  const [aduanTerbaru, { jumlahNotifikasi }] = await Promise.all([
    listAduanPublikTanpaCache(6).catch((e) => {
      console.error("Gagal memuat aduan publik beranda warga", e);
      return null;
    }),
    ambilBadgeWarga(sesi),
  ]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      {/* 1. Navigasi Bar Khusus Warga */}
      <NavbarWarga namaWarga={sesi.nama} jumlahNotifikasi={jumlahNotifikasi} />

      {/* 2. Konten Utama Beranda Warga — tiap seksi punya background berbeda & tegas */}
      <main className="flex-1">
        {/* Hero: Navy #0F2C59 + ombak lengkung */}
        <HeroBeranda />

        {/* Pengaduan Terbaru */}
        <DaftarAduanTerbaru
          aduan={aduanTerbaru}
          tautanSemua="/warga/semua-laporan"
          denganTautanDetail
        />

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
