import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { listWargaAdmin } from "@/server/dal/admin-kelola";
import { DaftarWarga } from "@/components/admin/daftar-warga";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Warga | ADUHAI" };

async function Isi() {
  await connection();
  const sesi = await requireRole("admin");
  return <DaftarWarga warga={await listWargaAdmin(sesi)} />;
}

export default function HalamanWarga() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6">
          <Skeleton className="h-16 w-96" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-[520px] rounded-card" />
        </div>
      }
    >
      <Isi />
    </Suspense>
  );
}
