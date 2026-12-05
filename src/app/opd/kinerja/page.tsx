import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { adalahPeriodeBulan, getKinerjaOpd, type PeriodeBulan } from "@/server/dal/kinerja";
import { jumlahOpdAktif } from "@/server/dal/opd-tampilan";
import { KinerjaSayaOpd } from "@/components/opd/kinerja-saya-opd";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Kinerja OPD | ADUHAI" };

async function Isi({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  await connection();
  const sesi = await requireRole("operator");
  const { periode: pStr } = await searchParams;
  const n = Number(pStr);
  const periode: PeriodeBulan = adalahPeriodeBulan(n) ? n : 3;

  const [data, totalOpd] = await Promise.all([
    getKinerjaOpd(sesi, { periode }),
    jumlahOpdAktif(sesi).catch(() => 6),
  ]);
  if (!data) notFound();

  return <KinerjaSayaOpd data={data} periode={periode} totalOpd={totalOpd} />;
}

export default function HalamanKinerjaOpd(props: { searchParams: Promise<{ periode?: string }> }) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6">
          <Skeleton className="h-16 w-80" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-28 rounded-card" />
            ))}
          </div>
          <Skeleton className="h-72 rounded-card" />
          <Skeleton className="h-64 rounded-card" />
        </div>
      }
    >
      <Isi searchParams={props.searchParams} />
    </Suspense>
  );
}
