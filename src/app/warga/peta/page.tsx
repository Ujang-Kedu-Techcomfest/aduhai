import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { Skeleton } from "@/components/ui";
import { FooterWarga, NavbarWarga } from "@/components/warga";
import { PetaPublikClient } from "@/components/publik";
import { muatPetaPublik } from "@/components/publik/muat-peta-publik";
import { ambilBadgeWarga } from "../badge-warga";

export const metadata = {
  title: "Peta Aduan Kota — ADUHAI",
  description: "Peta sebaran aduan infrastruktur Kota Semarang beserta status, prioritas, dan lokasi penting di sekitarnya.",
};

/** Peta aduan untuk warga: data & tampilan sama dengan peta publik, tautan detail menuju halaman warga. */
async function KontenPetaWarga({ searchParams }: { searchParams: Promise<{ kode?: string; status?: string }> }) {
  await connection();
  const sesi = await requireRole("warga");
  const sp = await searchParams;
  const [{ jumlahNotifikasi }, data] = await Promise.all([ambilBadgeWarga(sesi), muatPetaPublik()]);

  return (
    <div className="flex min-h-screen flex-col bg-page">
      <NavbarWarga namaWarga={sesi.nama} jumlahNotifikasi={jumlahNotifikasi} sorotLaporanku={false} />
      <main className="flex-1">
        <PetaPublikClient
          mode="warga"
          items={data.items}
          wilayah={data.wilayah}
          lokasiPenting={data.lokasiPeta}
          gagalMuat={data.gagalMuat}
          kodeAwal={typeof sp.kode === "string" ? sp.kode.trim() : undefined}
          statusAwal={typeof sp.status === "string" ? sp.status.trim() : undefined}
        />
      </main>
      <FooterWarga />
    </div>
  );
}

export default function HalamanPetaWarga(props: { searchParams: Promise<{ kode?: string; status?: string }> }) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen flex-col bg-page">
          <div className="h-16 w-full border-b border-border bg-card" />
          <main className="wadah flex-1 space-y-6 py-8">
            <Skeleton className="h-28 w-full rounded-large" />
            <Skeleton className="h-[520px] w-full rounded-large" />
          </main>
        </div>
      }
    >
      <KontenPetaWarga searchParams={props.searchParams} />
    </Suspense>
  );
}
