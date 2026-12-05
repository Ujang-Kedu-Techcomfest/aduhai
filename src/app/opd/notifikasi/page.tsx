import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { hariIniJakarta } from "@/lib/tanggal";
import { requireRole } from "@/server/auth";
import { bacaPrefNotifOperator, muatNotifikasiOperator } from "@/server/dal/opd-tampilan";
import { NotifikasiOpd } from "@/components/opd/notifikasi-opd";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Notifikasi | ADUHAI" };

async function Isi() {
  await connection();
  const sesi = await requireRole("operator");
  const [daftar, pref] = await Promise.all([
    muatNotifikasiOperator(sesi),
    bacaPrefNotifOperator(sesi),
  ]);
  return <NotifikasiOpd daftar={daftar} hariIniWib={hariIniJakarta()} prefAwal={pref} />;
}

export default function HalamanNotifikasiOpd() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6">
          <Skeleton className="h-16 w-80" />
          <Skeleton className="h-10 w-96 max-w-full" />
          <Skeleton className="h-96 rounded-card" />
        </div>
      }
    >
      <Isi />
    </Suspense>
  );
}
