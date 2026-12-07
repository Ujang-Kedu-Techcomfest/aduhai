import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { bacaPrefNotifPetugas } from "@/server/dal/notifikasi-petugas";
import { infoProfilPetugas } from "@/server/dal/petugas-tampilan";
import { ProfilPetugasClient } from "@/components/petugas/profil-petugas";
import { Skeleton } from "@/components/ui";

async function IsiProfilPetugas() {
  await connection();
  const sesi = await requireRole("petugas");
  const [profil, prefAwal] = await Promise.all([
    infoProfilPetugas(sesi),
    bacaPrefNotifPetugas(sesi),
  ]);
  return <ProfilPetugasClient profil={profil} prefAwal={prefAwal} />;
}

export default function HalamanProfilPetugas() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4 px-4 py-4 lg:px-0">
          <Skeleton className="h-24 rounded-card" />
          <Skeleton className="h-80 rounded-card" />
        </div>
      }
    >
      <IsiProfilPetugas />
    </Suspense>
  );
}
