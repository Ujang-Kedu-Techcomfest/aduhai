import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { z } from "zod";
import { HalamanPendukungInternal } from "@/components/aduan/halaman-pendukung-internal";
import { adaPendukung } from "@/components/aduan/internal";
import { KerangkaDetail } from "@/components/aduan/kerangka-detail";
import { AppBarHp } from "@/components/petugas/halaman-petugas";
import { nomorPendukung } from "@/domain/publik";
import { requireRole } from "@/server/auth";
import { getDetailTugasPetugas } from "@/server/dal/petugas";
import { muatLokasiPetaUmum } from "@/server/dal/lokasi-peta-umum";

export const metadata: Metadata = { title: "Laporan Pendukung | ADUHAI" };

type Params = Promise<{ id: string; nomor: string }>;

async function Isi({ params }: { params: Params }) {
  await connection();
  const [sesi, { id, nomor }] = await Promise.all([requireRole("petugas"), params]);
  if (!z.string().uuid().safeParse(id).success) notFound();
  const [d, lokasi] = await Promise.all([getDetailTugasPetugas(sesi, id), muatLokasiPetaUmum()]);
  const n = nomorPendukung(nomor);
  if (!d || !adaPendukung(d, n)) notFound();
  return (
    <>
      <AppBarHp judul="Laporan pendukung" subjudul={d.kode} kembaliHref={`/petugas/aduan/${d.id}`} />
      <HalamanPendukungInternal peran="petugas" d={d} nomor={n} urlInduk={`/petugas/aduan/${d.id}`} lokasiPenting={lokasi} />
    </>
  );
}

export default function HalamanPendukungPetugas({ params }: { params: Params }) {
  return (
    <Suspense fallback={<KerangkaDetail panel />}>
      <Isi params={params} />
    </Suspense>
  );
}
