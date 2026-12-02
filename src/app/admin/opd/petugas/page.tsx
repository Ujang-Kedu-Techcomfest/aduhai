import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { listPetugasOpd } from "@/server/dal/akun-dinas";
import { samarkanEmail } from "@/domain/samaran";
import { DaftarPetugas } from "@/components/admin/daftar-petugas";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Petugas Lapangan | ADUHAI" };

async function Isi() {
  await connection();
  const sesi = await requireRole("admin");
  const petugas = await listPetugasOpd(sesi);
  return <DaftarPetugas petugas={petugas.map((p) => ({ ...p, email: samarkanEmail(p.email) }))} />;
}

export default function HalamanPetugas() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-9 w-64" />
            <Skeleton className="h-5 w-[520px] max-w-full" />
          </div>
          <Skeleton className="h-10 w-96" />
          <Skeleton className="h-[420px] rounded-card" />
        </div>
      }
    >
      <Isi />
    </Suspense>
  );
}
