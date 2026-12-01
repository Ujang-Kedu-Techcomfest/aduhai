import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { listAduanAdmin, listLaporanAdmin } from "@/server/dal/admin-daftar";
import { listOpd } from "@/server/dal/opd";
import { DaftarAduan } from "@/components/admin/daftar-aduan";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Daftar Aduan | ADUHAI" };

async function Isi({ searchParams }: { searchParams: Promise<{ opd?: string }> }) {
  await connection();
  const sesi = await requireRole("admin");
  const { opd: opdAwal } = await searchParams;
  const [aduan, laporan, opd] = await Promise.all([
    listAduanAdmin(sesi),
    listLaporanAdmin(sesi),
    listOpd(sesi).catch(() => []),
  ]);
  return (
    <DaftarAduan
      aduan={aduan}
      laporan={laporan}
      opd={opd.map((o) => ({ id: o.id, nama: o.nama, singkatan: o.singkatan }))}
      opdAwal={opd.some((o) => o.id === opdAwal) ? opdAwal : ""}
    />
  );
}

export default function HalamanDaftarAduan(props: { searchParams: Promise<{ opd?: string }> }) {
  return (
    <Suspense
      fallback={
        <div className="space-y-6 p-4 md:p-6 lg:p-8">
          <Skeleton className="h-12 w-72" />
          <Skeleton className="h-[520px] rounded-card" />
        </div>
      }
    >
      <Isi searchParams={props.searchParams} />
    </Suspense>
  );
}
