import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { listPetugasOpd } from "@/server/dal/akun-dinas";
import { mapKontakPetugasOpd, namaOpdSesi } from "@/server/dal/opd-tampilan";
import { TimPetugasOpd } from "@/components/opd/tim-petugas-opd";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Tim Petugas | ADUHAI" };

async function Isi() {
  await connection();
  const sesi = await requireRole("operator");
  const [petugas, kontak, opd] = await Promise.all([
    listPetugasOpd(sesi),
    mapKontakPetugasOpd(sesi).catch(() => ({})),
    namaOpdSesi(sesi),
  ]);
  return <TimPetugasOpd petugas={petugas} kontak={kontak} singkatanOpd={opd.singkatan} />;
}

export default function HalamanTimPetugasOpd() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6">
          <Skeleton className="h-16 w-80" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-80 rounded-card" />
        </div>
      }
    >
      <Isi />
    </Suspense>
  );
}
