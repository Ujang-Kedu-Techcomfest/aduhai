import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { z } from "zod";
import { requireRole } from "@/server/auth";
import { getDetailAduan } from "@/server/dal/admin-aduan";
import { listPetugasUntukPenugasan } from "@/server/dal/opd-tugas";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { hitungSisaHari } from "@/server/dal/petugas";
import { buktiDanPerpanjanganOpd, daftarOpdLain, namaOpdSesi } from "@/server/dal/opd-tampilan";
import { DetailTugasOpd } from "@/components/opd/detail-tugas-opd";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Detail Tugas | ADUHAI" };

async function Isi({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ dari?: string }>;
}) {
  await connection();
  const sesi = await requireRole("operator");
  const [{ id }, { dari }] = await Promise.all([params, searchParams]);
  if (!z.string().uuid().safeParse(id).success) notFound();

  const [d, ekstra, daftarPetugas, opd, opdLain, atur] = await Promise.all([
    getDetailAduan(sesi, id),
    buktiDanPerpanjanganOpd(sesi, id),
    listPetugasUntukPenugasan(sesi, id).catch(() => []),
    namaOpdSesi(sesi),
    daftarOpdLain(sesi).catch(() => []),
    bacaPengaturan(),
  ]);
  if (!d) notFound();

  return (
    <DetailTugasOpd
      d={d}
      bukti={ekstra.bukti}
      mulaiDikerjakanPada={ekstra.mulaiDikerjakanPada}
      perpanjanganMenunggu={ekstra.perpanjanganMenunggu}
      sisaHari={hitungSisaHari(d.status, d.targetSelesai, atur.jamBerhentiSaatCek)}
      radiusBuktiM={atur.radiusBuktiM}
      daftarPetugas={daftarPetugas}
      opd={opd}
      opdLain={opdLain}
      dari={dari ?? null}
    />
  );
}

export default function HalamanDetailTugasOpd(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ dari?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6">
          <Skeleton className="h-20 w-[520px] max-w-full" />
          <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
            <div className="flex flex-col gap-6">
              <Skeleton className="h-72 rounded-card" />
              <Skeleton className="h-64 rounded-card" />
            </div>
            <Skeleton className="h-[540px] rounded-card" />
          </div>
        </div>
      }
    >
      <Isi params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}
