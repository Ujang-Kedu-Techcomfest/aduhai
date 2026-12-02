import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/server/auth";
import { getDetailWarga } from "@/server/dal/admin-kelola";
import { DetailWarga } from "@/components/admin/detail-warga";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Detail Warga | ADUHAI" };

async function Isi({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const sesi = await requireRole("admin");
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const warga = await getDetailWarga(sesi, id);
  if (!warga) notFound();
  return <DetailWarga warga={warga} />;
}

export default function HalamanDetailWarga(props: { params: Promise<{ id: string }> }) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-4">
            <Skeleton className="h-14 w-14 rounded-full" />
            <div className="flex flex-col gap-2">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-8 w-64" />
              <Skeleton className="h-4 w-80" />
            </div>
          </div>
          <Skeleton className="h-[380px] rounded-card" />
          <Skeleton className="h-[320px] rounded-card" />
        </div>
      }
    >
      <Isi params={props.params} />
    </Suspense>
  );
}
