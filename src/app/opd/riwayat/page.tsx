import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { bacaRiwayatPekerjaan } from "@/server/dal/riwayat-pekerjaan";
import { infoTampilanAduan } from "@/server/dal/opd-tampilan";
import { RiwayatPekerjaanOpd } from "@/components/opd/riwayat-pekerjaan-opd";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Riwayat Pekerjaan | ADUHAI" };

async function Isi() {
  await connection();
  const sesi = await requireRole("operator");
  const { item } = await bacaRiwayatPekerjaan(sesi, {}, { limit: 200, offset: 0 });
  const infoAduan = await infoTampilanAduan(
    sesi,
    item.map((r) => r.aduanId),
    { urlFoto: async () => ({}) },
  ).catch(() => ({}));

  return <RiwayatPekerjaanOpd semuaItem={item} infoAduan={infoAduan} />;
}

export default function HalamanRiwayatOpd() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6">
          <Skeleton className="h-16 w-80" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-96 rounded-card" />
        </div>
      }
    >
      <Isi />
    </Suspense>
  );
}
