import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { listFaktaKinerja } from "@/server/dal/kinerja-opd";
import { listOpd } from "@/server/dal/opd";
import { KinerjaOpd } from "@/components/admin/kinerja-opd";
import { Skeleton } from "@/components/ui";
import { hariIniJakarta } from "@/lib/tanggal";

export const metadata: Metadata = { title: "Kinerja OPD | ADUHAI" };

async function Isi() {
  await connection();
  const sesi = await requireRole("admin");
  const [fakta, opd] = await Promise.all([listFaktaKinerja(sesi), listOpd(sesi)]);
  return (
    <KinerjaOpd
      fakta={fakta}
      opd={opd.map((o) => ({ id: o.id, nama: o.nama, singkatan: o.singkatan }))}
      hariIni={hariIniJakarta()}
    />
  );
}

export default function HalamanKinerjaOpd() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6 p-4 md:p-6 lg:px-8 lg:pt-6 lg:pb-8">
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
      <Isi />
    </Suspense>
  );
}
