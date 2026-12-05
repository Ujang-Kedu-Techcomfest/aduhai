import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { listTugasAktif } from "@/server/dal/opd-tugas";
import { infoTampilanAduan, namaOpdSesi } from "@/server/dal/opd-tampilan";
import { PetaTugasOpd } from "@/components/opd/peta-tugas-opd";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Peta Tugas | ADUHAI" };

async function Isi() {
  await connection();
  const sesi = await requireRole("operator");
  const [semuaTugas, opd] = await Promise.all([
    listTugasAktif(sesi, { urut: "prioritas" }),
    namaOpdSesi(sesi),
  ]);
  // Peta hanya memerlukan kecamatan, jenis kerusakan, & status mulai — lewati signed URL foto agar cepat.
  const infoAduan = await infoTampilanAduan(
    sesi,
    semuaTugas.map((t) => t.id),
    { urlFoto: async () => ({}) },
  ).catch(() => ({}));

  return <PetaTugasOpd semuaTugas={semuaTugas} infoAduan={infoAduan} opd={opd} />;
}

export default function HalamanPetaTugasOpd() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6">
          <Skeleton className="h-16 w-72" />
          <Skeleton className="h-10 w-full" />
          <div className="grid gap-4 lg:grid-cols-[312px_1fr]">
            <Skeleton className="h-[480px] rounded-card" />
            <Skeleton className="h-[480px] rounded-card" />
          </div>
        </div>
      }
    >
      <Isi />
    </Suspense>
  );
}
