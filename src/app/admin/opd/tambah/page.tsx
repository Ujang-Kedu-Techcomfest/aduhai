import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { listKategoriAdmin } from "@/server/dal/admin-kelola";
import { TambahOpd } from "@/components/admin/tambah-opd";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Tambah OPD | ADUHAI" };

async function Isi() {
  await connection();
  const sesi = await requireRole("admin");
  const kategori = await listKategoriAdmin(sesi);
  return <TambahOpd kategori={kategori.filter((k) => k.aktif).map((k) => ({ kode: k.kode, nama: k.nama }))} />;
}

export default function HalamanTambahOpd() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6">
          <Skeleton className="h-16 w-80" />
          <Skeleton className="h-[480px] rounded-card" />
          <Skeleton className="h-16 rounded-card" />
        </div>
      }
    >
      <Isi />
    </Suspense>
  );
}
