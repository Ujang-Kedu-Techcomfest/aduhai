import { Suspense } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { z } from "zod";
import { adalahPerangkatMobile } from "@/lib/perangkat";
import { requireRole } from "@/server/auth";
import { konteksBuktiPetugas } from "@/server/dal/petugas-tampilan";
import { AlurBuktiPetugasClient } from "@/components/petugas/alur-bukti-petugas";
import { Skeleton } from "@/components/ui";

async function IsiAlurBukti({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const [sesi, { id }, hdr] = await Promise.all([
    requireRole("petugas"),
    params,
    headers(),
  ]);
  if (!z.string().uuid().safeParse(id).success) notFound();

  const konteks = await konteksBuktiPetugas(sesi, id);
  if (!konteks) notFound();

  return (
    <AlurBuktiPetugasClient
      konteks={konteks}
      perangkatMobile={adalahPerangkatMobile(hdr)}
    />
  );
}

export default function HalamanAlurBuktiPetugas({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md space-y-4 px-4 py-6">
          <Skeleton className="h-12 rounded-card" />
          <Skeleton className="h-72 rounded-card" />
          <Skeleton className="h-12 rounded-card" />
        </div>
      }
    >
      <IsiAlurBukti params={params} />
    </Suspense>
  );
}
