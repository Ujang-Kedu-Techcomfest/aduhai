import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { listOpd } from "@/server/dal/opd";
import { listKategoriAdmin } from "@/server/dal/admin-kelola";
import { DaftarOpd } from "@/components/admin/daftar-opd";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "OPD & Petugas | ADUHAI" };

async function Isi() {
  await connection();
  const sesi = await requireRole("admin");
  const [opd, kategori] = await Promise.all([listOpd(sesi), listKategoriAdmin(sesi)]);
  return <DaftarOpd opd={opd} kategori={kategori.filter((k) => k.aktif).map((k) => ({ kode: k.kode, nama: k.nama }))} />;
}

export default function HalamanOpd() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6">
          <Skeleton className="h-16 w-96" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-[460px] rounded-card" />
        </div>
      }
    >
      <Isi />
    </Suspense>
  );
}
