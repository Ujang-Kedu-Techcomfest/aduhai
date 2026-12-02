import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { DaftarkanWarga } from "@/components/admin/daftarkan-warga";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Daftarkan Warga | ADUHAI" };

async function Isi() {
  await connection();
  const sesi = await requireRole("admin");
  return <DaftarkanWarga namaAdmin={sesi.nama} />;
}

export default function HalamanDaftarkanWarga() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6">
          <Skeleton className="h-16 w-96" />
          <Skeleton className="h-[460px] rounded-card" />
          <Skeleton className="h-40 rounded-card" />
        </div>
      }
    >
      <Isi />
    </Suspense>
  );
}
