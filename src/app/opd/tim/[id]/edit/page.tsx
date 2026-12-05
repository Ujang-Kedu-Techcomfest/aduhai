import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { z } from "zod";
import { requireRole } from "@/server/auth";
import { daftarKecamatanOpd, detailPetugasOpd } from "@/server/dal/opd-tampilan";
import { FormEditPetugasOpd } from "@/components/opd/form-petugas-opd";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Edit Petugas | ADUHAI" };

async function Isi({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const sesi = await requireRole("operator");
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();

  const [petugas, kecamatan] = await Promise.all([
    detailPetugasOpd(sesi, id),
    daftarKecamatanOpd(sesi),
  ]);
  if (!petugas) notFound();

  return <FormEditPetugasOpd petugas={petugas} kecamatan={kecamatan} />;
}

export default function HalamanEditPetugasOpd(props: { params: Promise<{ id: string }> }) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6">
          <Skeleton className="h-16 w-72" />
          <Skeleton className="h-80 max-w-3xl rounded-card" />
        </div>
      }
    >
      <Isi params={props.params} />
    </Suspense>
  );
}
