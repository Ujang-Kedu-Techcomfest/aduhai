import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { Skeleton } from "@/components/ui";
import { BantuanPublikClient } from "@/components/publik/bantuan-publik-client";

export const metadata = {
  title: "Pusat Bantuan — ADUHAI",
  description:
    "Panduan memotret kerusakan, pemeriksaan AI, penggabungan laporan ganda radius 20 m, dan cara menilai hasil perbaikan.",
};

async function KontenBantuanWarga() {
  await connection();
  await requireRole("warga");
  return <BantuanPublikClient mode="warga" />;
}

export default function HalamanBantuanWarga() {
  return (
    <Suspense
      fallback={
        <div className="wadah space-y-6 py-8">
          <Skeleton className="h-10 w-72" />
          <Skeleton className="h-80 w-full rounded-large" />
        </div>
      }
    >
      <KontenBantuanWarga />
    </Suspense>
  );
}
