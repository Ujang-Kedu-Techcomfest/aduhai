import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { Skeleton } from "@/components/ui";
import { FooterWarga, NavbarWarga } from "@/components/warga";
import { ambilBadgeWarga } from "../badge-warga";
import { BantuanClient } from "./bantuan-client";

export const metadata = {
  title: "Pusat Bantuan Warga — ADUHAI",
  description:
    "Panduan memotret kerusakan, pemeriksaan AI, penggabungan laporan ganda radius 20 m, dan cara menilai hasil perbaikan.",
};

async function KontenBantuanWarga() {
  await connection();
  const sesi = await requireRole("warga");
  const { jumlahNotifikasi } = await ambilBadgeWarga(sesi);

  return (
    <div className="flex min-h-screen flex-col bg-page">
      <NavbarWarga namaWarga={sesi.nama} jumlahNotifikasi={jumlahNotifikasi} />

      <main className="flex-1 pb-12">
        <BantuanClient />
      </main>

      <FooterWarga />
    </div>
  );
}

export default function HalamanBantuanWarga() {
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
            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              <Skeleton className="h-64 rounded-card" />
              <Skeleton className="h-64 rounded-card" />
              <Skeleton className="h-64 rounded-card" />
            </div>
            <Skeleton className="h-80 w-full rounded-large" />
          </main>
        </div>
      }
    >
      <KontenBantuanWarga />
    </Suspense>
  );
}
