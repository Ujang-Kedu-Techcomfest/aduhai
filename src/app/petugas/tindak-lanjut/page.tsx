import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { listPerluTindakLanjut, listTugasPetugas } from "@/server/dal/petugas";
import { infoTampilanTugasPetugas } from "@/server/dal/petugas-tampilan";
import {
  TindakLanjutPetugasClient,
  type ItemTindakLanjutPetugas,
} from "@/components/petugas/tindak-lanjut-petugas";
import { Skeleton } from "@/components/ui";

async function IsiTindakLanjut() {
  await connection();
  const sesi = await requireRole("petugas");
  const [tugasFoto, catatanList] = await Promise.all([
    listTugasPetugas(sesi, { tab: "aktif", status: ["foto_ulang"] }),
    listPerluTindakLanjut(sesi),
  ]);

  const mapCatatan = new Map(catatanList.map((c) => [c.id, c.catatan]));
  const daftar: ItemTindakLanjutPetugas[] = tugasFoto.map((t) => ({
    ...t,
    catatanAdmin: mapCatatan.get(t.id) ?? null,
  }));
  const infoAduan = await infoTampilanTugasPetugas(
    sesi,
    daftar.map((d) => d.id),
  );

  return <TindakLanjutPetugasClient daftar={daftar} infoAduan={infoAduan} />;
}

export default function HalamanTindakLanjutPetugas() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4 px-4 py-4 lg:px-0">
          <Skeleton className="h-14 rounded-card" />
          <Skeleton className="h-44 rounded-card" />
        </div>
      }
    >
      <IsiTindakLanjut />
    </Suspense>
  );
}
