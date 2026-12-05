import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { namaOpdSesi, wilayahKerjaOpd } from "@/server/dal/opd-tampilan";
import { getProfilSendiri } from "@/server/dal/profil-admin";
import { ProfilOpd } from "@/components/opd/profil-opd";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Profil Operator | ADUHAI" };

async function Isi() {
  await connection();
  const sesi = await requireRole("operator");
  const [profil, opd, wilayah] = await Promise.all([
    getProfilSendiri(sesi),
    namaOpdSesi(sesi),
    wilayahKerjaOpd(sesi).catch(() => []),
  ]);
  if (!profil) notFound();
  return <ProfilOpd profil={profil} opd={opd} wilayah={wilayah} />;
}

export default function HalamanProfilOpd() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6">
          <Skeleton className="h-16 w-72" />
          <Skeleton className="h-24 rounded-card" />
          <div className="grid gap-6 lg:grid-cols-2">
            <Skeleton className="h-72 rounded-card" />
            <Skeleton className="h-48 rounded-card" />
          </div>
        </div>
      }
    >
      <Isi />
    </Suspense>
  );
}
