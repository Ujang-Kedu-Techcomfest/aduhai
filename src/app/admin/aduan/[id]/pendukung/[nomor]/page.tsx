import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { z } from "zod";
import { HalamanPendukungInternal } from "@/components/aduan/halaman-pendukung-internal";
import { adaPendukung } from "@/components/aduan/internal";
import { KerangkaDetail } from "@/components/aduan/kerangka-detail";
import { nomorPendukung } from "@/domain/publik";
import { requireRole } from "@/server/auth";
import { getDetailAduan } from "@/server/dal/admin-aduan";
import { muatLokasiPetaUmum } from "@/server/dal/lokasi-peta-umum";

export const metadata: Metadata = { title: "Laporan Pendukung | ADUHAI" };

type Params = Promise<{ id: string; nomor: string }>;

async function Isi({ params }: { params: Params }) {
  await connection();
  const [sesi, { id, nomor }] = await Promise.all([requireRole("admin"), params]);
  if (!z.string().uuid().safeParse(id).success) notFound();
  const [d, lokasi] = await Promise.all([getDetailAduan(sesi, id), muatLokasiPetaUmum()]);
  const n = nomorPendukung(nomor);
  if (!d || !adaPendukung(d, n)) notFound();
  return (
    <HalamanPendukungInternal peran="admin" d={d} nomor={n} urlInduk={`/admin/aduan/${d.id}`} lokasiPenting={lokasi} />
  );
}

export default function HalamanPendukungAdmin({ params }: { params: Params }) {
  return (
    <Suspense fallback={<KerangkaDetail panel />}>
      <Isi params={params} />
    </Suspense>
  );
}
