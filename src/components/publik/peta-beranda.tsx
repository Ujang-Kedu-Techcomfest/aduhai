"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight, MapPin, Users } from "lucide-react";
import type { LokasiPeta } from "@/server/dal/admin-kelola";
import { getTampilanStatus } from "@/lib/status-tampilan";
import { Skeleton } from "@/components/ui";
import type { TitikPetaMarker, WilayahKecamatanPublik } from "./peta-publik-map";

const PetaPublikMap = dynamic(() => import("./peta-publik-map").then((m) => m.PetaPublikMap), {
  ssr: false,
  loading: () => <Skeleton className="h-[420px] w-full rounded-none sm:h-[490px]" />,
});

/**
 * Peta sebaran aduan di beranda (sudut pandang publik): titik aduan berwarna status, klaster, lokasi penting,
 * dan batas kecamatan seperti peta admin; klik titik memunculkan ringkasan dengan tautan ke detail publik.
 */
export function PetaBeranda<T extends TitikPetaMarker>({
  items,
  wilayah,
  lokasiPenting,
  awalanDetail = "/aduan",
}: {
  items: T[];
  wilayah: WilayahKecamatanPublik[];
  lokasiPenting: LokasiPeta[];
  awalanDetail?: string;
}) {
  const [dipilih, setDipilih] = React.useState<string | null>(null);

  return (
    <div className="relative overflow-hidden rounded-[20px] border border-border bg-[#EAF0F7] shadow-[0_20px_50px_-24px_rgb(15_44_89/0.35)]">
      <PetaPublikMap
        items={items}
        dipilihKode={dipilih}
        popupTerbuka={!!dipilih}
        onPilih={setDipilih}
        onTutupPopup={() => setDipilih(null)}
        wilayah={wilayah}
        lokasiPenting={lokasiPenting}
        renderPopup={(a) => {
          const st = getTampilanStatus(a.status);
          return (
            <div className="w-[230px] p-1">
              <p className="text-[11px] font-semibold tracking-wide text-fg-muted">{a.kode}</p>
              <p className="mt-0.5 text-[14px] font-bold leading-snug text-fg">{a.kategoriNama}</p>
              {a.alamat && (
                <p className="mt-1 flex items-start gap-1 text-[12px] text-fg-muted-strong">
                  <MapPin className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="line-clamp-2">{a.alamat}</span>
                </p>
              )}
              <div className="mt-2 flex items-center justify-between gap-2 text-[11.5px]">
                <span className="rounded-full bg-subtle px-2 py-0.5 font-semibold text-fg-muted-strong">{st.label}</span>
                <span className="inline-flex items-center gap-1 text-fg-muted">
                  <Users className="h-3 w-3" aria-hidden="true" />
                  {a.jumlahPelapor} pelapor
                </span>
              </div>
              <Link
                href={`${awalanDetail}/${encodeURIComponent(a.kode)}`}
                className="mt-2.5 inline-flex h-8 w-full items-center justify-center gap-1 rounded-control bg-brand text-[12.5px] font-semibold text-fg-inverse hover:bg-brand-hover"
              >
                Lihat detail
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          );
        }}
      />
    </div>
  );
}
