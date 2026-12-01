import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { z } from "zod";
import { requireRole } from "@/server/auth";
import { getDetailAduan, listLaporanMasuk } from "@/server/dal/admin-aduan";
import { listAduanAdmin } from "@/server/dal/admin-daftar";
import { listOpd } from "@/server/dal/opd";
import { AdminShell } from "@/components/admin/admin-shell";
import { LaporanMasuk } from "@/components/admin/laporan-masuk";
import { Skeleton } from "@/components/ui";
import { ambilBadgeAdmin } from "../badge-admin";

export const metadata: Metadata = { title: "Laporan Masuk | ADUHAI" };

const idSchema = z.string().uuid();

async function Isi({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  await connection();
  const sesi = await requireRole("admin");
  const { id } = await searchParams;

  const [antrean, opd, badge, semua] = await Promise.all([
    listLaporanMasuk(sesi, { limit: 200 }),
    listOpd(sesi).catch(() => []),
    ambilBadgeAdmin(sesi),
    listAduanAdmin(sesi).catch(() => []),
  ]);
  // Thumbnail antrean: foto laporan utama tiap aduan (null bila belum ada file).
  const fotoAduan = Object.fromEntries(semua.map((a) => [a.id, a.fotoUrl]));

  const idSah = idSchema.safeParse(id).success && antrean.some((a) => a.id === id) ? id! : antrean[0]?.id;
  const detail = idSah ? await getDetailAduan(sesi, idSah) : null;

  return (
    <AdminShell nama={sesi.nama} badge={badge.badge} jumlahNotifikasi={badge.jumlahNotifikasi}>
      <LaporanMasuk
        antrean={antrean}
        fotoAduan={fotoAduan}
        detail={detail}
        opdAktif={opd.filter((o) => o.aktif).map((o) => ({ id: o.id, nama: o.nama, singkatan: o.singkatan }))}
      />
    </AdminShell>
  );
}

export default function HalamanLaporanMasuk(props: { searchParams: Promise<{ id?: string }> }) {
  return (
    <Suspense
      fallback={
        <div className="grid gap-6 p-4 md:p-6 lg:grid-cols-[380px_1fr] lg:p-8">
          <Skeleton className="h-[560px] rounded-card" />
          <Skeleton className="h-[560px] rounded-card" />
        </div>
      }
    >
      <Isi searchParams={props.searchParams} />
    </Suspense>
  );
}
