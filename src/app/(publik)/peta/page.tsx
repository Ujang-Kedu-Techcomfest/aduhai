import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { BATAS_PETA } from "@/domain/publik";
import { listAduanPublik, listPetaPublik } from "@/server/dal/publik";
import { PetaPublikClient, type ItemPetaPublik } from "@/components/publik";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = {
  title: "Peta dan Aduan Publik — ADUHAI",
  description:
    "Telusuri peta sebaran kerusakan infrastruktur dan pantau status penanganan laporan di Kota Semarang.",
};

async function KontenPetaPublik({
  searchParams,
}: {
  searchParams: Promise<{ kode?: string; status?: string }>;
}) {
  await connection();
  const sp = await searchParams;
  const kodeAwal = typeof sp.kode === "string" ? sp.kode.trim() : undefined;
  const statusAwal = typeof sp.status === "string" ? sp.status.trim() : undefined;

  let items: ItemPetaPublik[] = [];
  let gagalMuat = false;

  try {
    const [titikPeta, daftarTerbaru] = await Promise.all([
      listPetaPublik(),
      listAduanPublik(BATAS_PETA),
    ]);

    const metaPerKode = new Map(
      daftarTerbaru.map((d) => [
        d.kode,
        { fotoUrl: d.fotoUrl, deskripsi: d.deskripsi },
      ]),
    );

    items = titikPeta.map((t) => {
      const meta = metaPerKode.get(t.kode);
      return {
        ...t,
        fotoUrl: meta?.fotoUrl ?? null,
        deskripsi: meta?.deskripsi ?? null,
      };
    });
  } catch (e) {
    console.error("[peta-publik] gagal memuat data peta publik", e);
    gagalMuat = true;
  }

  return (
    <PetaPublikClient
      items={items}
      gagalMuat={gagalMuat}
      kodeAwal={kodeAwal}
      statusAwal={statusAwal}
    />
  );
}

function KerangkaPetaPublik() {
  return (
    <div className="wadah space-y-6 py-8" aria-busy="true" aria-label="Memuat peta aduan publik">
      <Skeleton className="h-20 w-full rounded-card" />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-10 w-72" />
          <Skeleton className="h-5 w-96 max-w-full" />
        </div>
        <Skeleton className="h-10 w-56" />
      </div>
      <Skeleton className="h-[520px] w-full rounded-large" />
    </div>
  );
}

export default function HalamanPetaPublik({
  searchParams,
}: {
  searchParams: Promise<{ kode?: string; status?: string }>;
}) {
  return (
    <Suspense fallback={<KerangkaPetaPublik />}>
      <KontenPetaPublik searchParams={searchParams} />
    </Suspense>
  );
}
