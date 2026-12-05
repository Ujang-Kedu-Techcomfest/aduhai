import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { daftarKecamatanOpd } from "@/server/dal/opd-tampilan";
import { FormTambahPetugasOpd } from "@/components/opd/form-petugas-opd";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Tambah Petugas | ADUHAI" };

async function Isi() {
  await connection();
  const sesi = await requireRole("operator");
  const kecamatan = await daftarKecamatanOpd(sesi);
  return <FormTambahPetugasOpd kecamatan={kecamatan} />;
}

export default function HalamanTambahPetugasOpd() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6">
          <Skeleton className="h-16 w-72" />
          <Skeleton className="h-96 max-w-3xl rounded-card" />
        </div>
      }
    >
      <Isi />
    </Suspense>
  );
}
