import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { listPetugasOpd } from "@/server/dal/akun-dinas";
import { listKendala } from "@/server/dal/kendala";
import { listPerluTindakLanjutOpd } from "@/server/dal/opd-tugas";
import { infoTampilanAduan } from "@/server/dal/opd-tampilan";
import { PerluTindakLanjutOpd } from "@/components/opd/tindak-lanjut-opd";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Perlu Tindak Lanjut | ADUHAI" };

async function Isi() {
  await connection();
  const sesi = await requireRole("operator");
  const [daftar, kendala, petugas] = await Promise.all([
    listPerluTindakLanjutOpd(sesi),
    listKendala(sesi, { status: "baru" }).catch(() => []),
    listPetugasOpd(sesi).catch(() => []),
  ]);
  const info = await infoTampilanAduan(
    sesi,
    daftar.map((d) => d.aduanId),
  ).catch(() => ({}));

  return <PerluTindakLanjutOpd daftar={daftar} kendala={kendala} infoAduan={info} petugas={petugas} />;
}

export default function HalamanTindakLanjutOpd() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6">
          <Skeleton className="h-16 w-80" />
          <Skeleton className="h-10 w-96 max-w-full" />
          <Skeleton className="h-32 rounded-card" />
        </div>
      }
    >
      <Isi />
    </Suspense>
  );
}
