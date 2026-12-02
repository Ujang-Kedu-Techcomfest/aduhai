import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { z } from "zod";
import { requireRole } from "@/server/auth";
import { getDetailOpd, listKategoriAdmin } from "@/server/dal/admin-kelola";
import { DetailOpd } from "@/components/admin/detail-opd";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Detail OPD | ADUHAI" };

async function Isi({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const sesi = await requireRole("admin");
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const [opd, kategori] = await Promise.all([getDetailOpd(sesi, id), listKategoriAdmin(sesi)]);
  if (!opd) notFound();
  return <DetailOpd opd={opd} kategori={kategori.filter((k) => k.aktif).map((k) => ({ kode: k.kode, nama: k.nama }))} />;
}

export default function HalamanDetailOpd(props: { params: Promise<{ id: string }> }) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6">
          <Skeleton className="h-20 w-[480px]" />
          <Skeleton className="h-72 rounded-card" />
          <Skeleton className="h-60 rounded-card" />
        </div>
      }
    >
      <Isi params={props.params} />
    </Suspense>
  );
}
