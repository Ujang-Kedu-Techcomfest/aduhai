import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { Skeleton } from "@/components/ui";
import { BantuanClient } from "./bantuan-client";

export const metadata = {
  title: "Pusat Bantuan Warga — ADUHAI",
  description:
    "Panduan memotret kerusakan, pemeriksaan AI, penggabungan laporan ganda radius 20 m, dan cara menilai hasil perbaikan.",
};

async function KontenBantuanWarga() {
  await connection();
  await requireRole("warga");

  return (
    <div className="flex flex-1 flex-col">

      <main className="flex-1 pb-12">
        <BantuanClient />
      </main>
    </div>
  );
}

export default function HalamanBantuanWarga() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 flex-col">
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
