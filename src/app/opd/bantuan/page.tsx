import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { HalamanOpd, KepalaHalaman } from "@/components/opd/halaman-opd";
import { BantuanOpd } from "@/components/opd/bantuan-opd";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Bantuan & Panduan Operator | ADUHAI" };

async function Isi() {
  await connection();
  await requireRole("operator");
  return (
    <HalamanOpd>
      <KepalaHalaman judul="Bantuan & Panduan" deskripsi="Panduan operasional harian untuk Operator OPD." />
      <BantuanOpd />
    </HalamanOpd>
  );
}

export default function HalamanBantuanOpd() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6">
          <Skeleton className="h-16 w-72" />
          <div className="grid gap-6 lg:grid-cols-2">
            <Skeleton className="h-64 rounded-card" />
            <Skeleton className="h-64 rounded-card" />
          </div>
        </div>
      }
    >
      <Isi />
    </Suspense>
  );
}
