import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { z } from "zod";
import { requireRole } from "@/server/auth";
import { getDetailAduan } from "@/server/dal/admin-aduan";
import { getBuktiTerbaruAduan } from "@/server/dal/verifikasi-bukti";
import { listOpd } from "@/server/dal/opd";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { hitungSisaHari } from "@/server/dal/petugas";
import { DetailAduan } from "@/components/admin/detail-aduan";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Detail Aduan | ADUHAI" };

async function Isi({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const sesi = await requireRole("admin");
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const [d, bukti, opd, atur] = await Promise.all([
    getDetailAduan(sesi, id),
    getBuktiTerbaruAduan(sesi, id).catch(() => null),
    listOpd(sesi),
    bacaPengaturan(),
  ]);
  if (!d) notFound();
  // Belum diverifikasi: semua aksinya (koreksi, gabung, disposisi, tolak) ada di Laporan Masuk.
  if (d.status === "menunggu_verifikasi") redirect(`/admin/laporan-masuk?id=${d.id}`);
  const opdAktif = opd.filter((o) => o.aktif).map((o) => ({ id: o.id, nama: o.nama }));
  return (
    <DetailAduan
      d={d}
      bukti={bukti}
      sisaHari={hitungSisaHari(d.status, d.targetSelesai, atur.jamBerhentiSaatCek)}
      opdAktif={opdAktif}
    />
  );
}

export default function HalamanDetailAduan(props: { params: Promise<{ id: string }> }) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6">
          <Skeleton className="h-20 w-[520px] max-w-full" />
          <div className="grid gap-6 xl:grid-cols-[1fr_400px]">
            <div className="flex flex-col gap-6">
              <Skeleton className="h-80 rounded-card" />
              <Skeleton className="h-48 rounded-card" />
            </div>
            <Skeleton className="h-[560px] rounded-card" />
          </div>
        </div>
      }
    >
      <Isi params={props.params} />
    </Suspense>
  );
}
