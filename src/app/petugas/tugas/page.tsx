import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { listTugasPetugas, type TabTugas } from "@/server/dal/petugas";
import { infoTampilanTugasPetugas } from "@/server/dal/petugas-tampilan";
import { DaftarTugasPetugasClient } from "@/components/petugas/daftar-tugas-petugas";
import { Skeleton } from "@/components/ui";

function pilihTabAwal(mentah: string | undefined): TabTugas {
  if (mentah === "menunggu_cek" || mentah === "selesai") return mentah;
  return "aktif";
}

async function IsiDaftarTugas({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  await connection();
  const [sesi, sp] = await Promise.all([requireRole("petugas"), searchParams]);
  const tabAwal = pilihTabAwal(sp.tab);

  const [aktif, menungguCek, selesai] = await Promise.all([
    listTugasPetugas(sesi, { tab: "aktif" }),
    listTugasPetugas(sesi, { tab: "menunggu_cek" }),
    listTugasPetugas(sesi, { tab: "selesai" }),
  ]);

  const semuaIds = [...aktif, ...menungguCek, ...selesai].map((t) => t.id);
  const infoAduan = await infoTampilanTugasPetugas(sesi, semuaIds);

  return (
    <DaftarTugasPetugasClient
      key={tabAwal}
      perTab={{ aktif, menunggu_cek: menungguCek, selesai }}
      infoAduan={infoAduan}
      tabAwal={tabAwal}
    />
  );
}

export default function HalamanDaftarTugasPetugas({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  return (
    <Suspense fallback={<KerangkaDaftarTugas />}>
      <IsiDaftarTugas searchParams={searchParams} />
    </Suspense>
  );
}

function KerangkaDaftarTugas() {
  return (
    <div className="space-y-4 px-4 py-4 lg:px-0">
      <Skeleton className="h-12 w-full rounded-card" />
      <Skeleton className="h-10 w-80 rounded-full" />
      <Skeleton className="h-96 rounded-card" />
    </div>
  );
}
