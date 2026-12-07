import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { bacaPrefNotifPetugas, muatNotifikasiPetugas } from "@/server/dal/notifikasi-petugas";
import { NotifikasiPetugasClient } from "@/components/petugas/notifikasi-petugas";
import { Skeleton } from "@/components/ui";

async function IsiNotifikasiPetugas() {
  await connection();
  const sesi = await requireRole("petugas");
  const [awal, prefAwal] = await Promise.all([
    muatNotifikasiPetugas(sesi, { tab: "semua", halaman: 1, ukuran: 15 }),
    bacaPrefNotifPetugas(sesi),
  ]);
  return <NotifikasiPetugasClient userId={sesi.id} awal={awal} prefAwal={prefAwal} />;
}

export default function HalamanNotifikasiPetugas() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4 px-4 py-4 lg:px-0">
          <Skeleton className="h-12 rounded-card" />
          <Skeleton className="h-96 rounded-card" />
        </div>
      }
    >
      <IsiNotifikasiPetugas />
    </Suspense>
  );
}
