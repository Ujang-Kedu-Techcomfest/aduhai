import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { listTugasPetugas } from "@/server/dal/petugas";
import { infoTampilanTugasPetugas, ringkasShellPetugas } from "@/server/dal/petugas-tampilan";
import { PetaTugasPetugasClient } from "@/components/petugas/peta-tugas-petugas";
import { Skeleton } from "@/components/ui";

async function IsiPetaTugas() {
  await connection();
  const sesi = await requireRole("petugas");
  const [tugasAktif, tugasMenunggu, shell] = await Promise.all([
    listTugasPetugas(sesi, { tab: "aktif" }),
    listTugasPetugas(sesi, { tab: "menunggu_cek" }),
    ringkasShellPetugas(sesi),
  ]);

  const ids = [...tugasAktif, ...tugasMenunggu].map((t) => t.id);
  const infoAduan = await infoTampilanTugasPetugas(sesi, ids);

  return (
    <PetaTugasPetugasClient
      tugasAktif={tugasAktif}
      tugasMenunggu={tugasMenunggu}
      infoAduan={infoAduan}
      singkatanOpd={shell.opd.singkatan}
    />
  );
}

export default function HalamanPetaTugasPetugas() {
  return (
    <Suspense
      fallback={
        <div className="px-4 py-4 lg:px-0">
          <Skeleton className="h-[75dvh] w-full rounded-card" />
        </div>
      }
    >
      <IsiPetaTugas />
    </Suspense>
  );
}
