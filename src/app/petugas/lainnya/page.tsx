import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { ringkasShellPetugas } from "@/server/dal/petugas-tampilan";
import { LainnyaPetugasClient } from "@/components/petugas/lainnya-petugas";
import { Skeleton } from "@/components/ui";

async function IsiLainnya() {
  await connection();
  const sesi = await requireRole("petugas");
  const shell = await ringkasShellPetugas(sesi);
  return (
    <LainnyaPetugasClient
      nama={sesi.nama}
      singkatanOpd={shell.opd.singkatan}
      wilayahNama={shell.wilayahNama}
    />
  );
}

export default function HalamanLainnyaPetugas() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4 px-4 py-4">
          <Skeleton className="h-36 rounded-card" />
          <Skeleton className="h-56 rounded-card" />
        </div>
      }
    >
      <IsiLainnya />
    </Suspense>
  );
}
