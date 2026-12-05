import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { adalahPeriodeBulan, type PeriodeBulan } from "@/server/dal/kinerja";
import { getKinerjaAdmin } from "@/server/dal/kinerja-opd";
import { KinerjaOpd } from "@/components/admin/kinerja-opd";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Kinerja OPD | ADUHAI" };

async function Isi({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  await connection();
  const sesi = await requireRole("admin");
  const n = Number((await searchParams).periode);
  const periode: PeriodeBulan = adalahPeriodeBulan(n) ? n : 3;
  return <KinerjaOpd data={await getKinerjaAdmin(sesi, periode)} />;
}

export default function HalamanKinerjaOpd(props: { searchParams: Promise<{ periode?: string }> }) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6">
          <Skeleton className="h-16 w-96" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-32 rounded-card" />
            ))}
          </div>
          <Skeleton className="h-[420px] rounded-card" />
        </div>
      }
    >
      <Isi searchParams={props.searchParams} />
    </Suspense>
  );
}
