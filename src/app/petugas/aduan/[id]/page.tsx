import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { z } from "zod";
import { requireRole } from "@/server/auth";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { getDetailTugasPetugas } from "@/server/dal/petugas";
import { ringkasShellPetugas } from "@/server/dal/petugas-tampilan";
import { DetailTugasPetugasClient } from "@/components/petugas/detail-tugas-petugas";
import { Skeleton } from "@/components/ui";

async function IsiDetailTugas({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ dari?: string }>;
}) {
  await connection();
  const [sesi, { id }, { dari }] = await Promise.all([
    requireRole("petugas"),
    params,
    searchParams,
  ]);
  if (!z.string().uuid().safeParse(id).success) notFound();

  const [detail, atur, shell] = await Promise.all([
    getDetailTugasPetugas(sesi, id),
    bacaPengaturan(),
    ringkasShellPetugas(sesi),
  ]);
  if (!detail) notFound();

  return (
    <DetailTugasPetugasClient
      detail={detail}
      dari={dari}
      radiusBuktiM={atur.radiusBuktiM}
      tugasAktifPetugas={shell.badge.tugasAktif}
      wilayahPetugas={shell.wilayahNama}
    />
  );
}

export default function HalamanDetailTugasPetugas({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ dari?: string }>;
}) {
  return (
    <Suspense fallback={<KerangkaDetailTugas />}>
      <IsiDetailTugas params={params} searchParams={searchParams} />
    </Suspense>
  );
}

function KerangkaDetailTugas() {
  return (
    <div className="space-y-4 px-4 py-4 lg:px-0">
      <Skeleton className="h-52 rounded-card lg:h-20" />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Skeleton className="h-96 rounded-card lg:col-span-2" />
        <Skeleton className="h-96 rounded-card" />
      </div>
    </div>
  );
}
