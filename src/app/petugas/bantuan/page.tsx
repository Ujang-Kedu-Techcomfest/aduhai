import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { AppBarHp } from "@/components/petugas/halaman-petugas";
import { BantuanPetugas } from "@/components/petugas/bantuan-petugas";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Bantuan & Panduan Petugas | ADUHAI" };

async function IsiBantuanPetugas() {
  await connection();
  await requireRole("petugas");

  return (
    <div>
      <AppBarHp judul="Bantuan & Panduan" kembaliHref="/petugas/lainnya" />
      <div className="space-y-5 px-4 pb-28 pt-4 lg:space-y-6 lg:px-0 lg:pb-0 lg:pt-0">
        <div className="hidden lg:block">
          <h1 className="text-[28px] font-bold tracking-tight text-fg">Bantuan &amp; Panduan</h1>
          <p className="mt-1 text-[14px] text-fg-muted">
            Panduan pengerjaan lapangan dan pengambilan foto bukti untuk Petugas Lapangan.
          </p>
        </div>
        <BantuanPetugas />
      </div>
    </div>
  );
}

export default function HalamanBantuanPetugas() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4 px-4 py-4 lg:px-0">
          <Skeleton className="h-14 w-64 rounded-card" />
          <div className="grid gap-4 lg:grid-cols-2">
            <Skeleton className="h-60 rounded-card" />
            <Skeleton className="h-60 rounded-card" />
          </div>
        </div>
      }
    >
      <IsiBantuanPetugas />
    </Suspense>
  );
}
