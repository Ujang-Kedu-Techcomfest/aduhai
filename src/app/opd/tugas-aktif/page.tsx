import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { listTugasAktif, type KelompokTugasAktif } from "@/server/dal/opd-tugas";
import { infoTampilanAduan, namaOpdSesi } from "@/server/dal/opd-tampilan";
import { TugasAktifOpd } from "@/components/opd/tugas-aktif";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Tugas Aktif | ADUHAI" };

async function Isi({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await connection();
  const sesi = await requireRole("operator");
  const { tab } = await searchParams;
  // Tanpa ?tab: tampil semua kelompok (bawaan); tautan dari Beranda tetap bisa membuka satu kelompok.
  const tabAwal: KelompokTugasAktif | "semua" =
    tab === "dikerjakan" || tab === "menunggu_cek" || tab === "selesai" ? tab : "semua";

  const [semuaTugas, opd] = await Promise.all([
    listTugasAktif(sesi, { urut: "prioritas" }),
    namaOpdSesi(sesi),
  ]);
  const infoAduan = await infoTampilanAduan(
    sesi,
    semuaTugas.map((t) => t.id),
  ).catch(() => ({}));

  return (
    <TugasAktifOpd
      key={tabAwal}
      semuaTugas={semuaTugas}
      infoAduan={infoAduan}
      namaOpd={opd.nama}
      tabAwal={tabAwal}
    />
  );
}

export default function HalamanTugasAktifOpd(props: { searchParams: Promise<{ tab?: string }> }) {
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
      <Isi searchParams={props.searchParams} />
    </Suspense>
  );
}
