import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { listAduan } from "@/server/dal/aduan";
import { listOpd } from "@/server/dal/opd";
import { AdminShell } from "@/components/admin/admin-shell";
import { DaftarAduan } from "@/components/admin/daftar-aduan";
import { Skeleton } from "@/components/ui";
import { ambilBadgeAdmin } from "../badge-admin";

export const metadata: Metadata = { title: "Daftar Aduan | ADUHAI" };

async function Isi() {
  await connection();
  const sesi = await requireRole("admin");
  const [aduan, opd, badge] = await Promise.all([
    listAduan(sesi, { limit: 1000 }),
    listOpd(sesi).catch(() => []),
    ambilBadgeAdmin(sesi),
  ]);
  return (
    <AdminShell nama={sesi.nama} badge={badge.badge} jumlahNotifikasi={badge.jumlahNotifikasi}>
      <DaftarAduan aduan={aduan} opd={opd.map((o) => ({ id: o.id, nama: o.nama, singkatan: o.singkatan }))} />
    </AdminShell>
  );
}

export default function HalamanDaftarAduan() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6 p-4 md:p-6 lg:p-8">
          <Skeleton className="h-12 w-72" />
          <Skeleton className="h-[520px] rounded-card" />
        </div>
      }
    >
      <Isi />
    </Suspense>
  );
}
