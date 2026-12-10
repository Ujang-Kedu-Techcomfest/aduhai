"use client";

import dynamic from "next/dynamic";
import { MapPin, X } from "lucide-react";
import { FormField, Input, Skeleton } from "@/components/ui";

const PetaPemilihTitik = dynamic(() => import("./peta-pemilih-titik").then((m) => m.PetaPemilihTitik), {
  ssr: false,
  loading: () => <Skeleton className="h-[360px] rounded-control lg:h-[420px]" />,
});

export type IsianKantor = { lat: number | null; lng: number | null; alamat: string };

export const KANTOR_KOSONG: IsianKantor = { lat: null, lng: null, alamat: "" };

/** Nilai untuk aksi server: null bila titik belum dipilih. */
export function keKantorAksi(v: IsianKantor): { lat: number; lng: number; alamat?: string } | null {
  if (v.lat === null || v.lng === null) return null;
  return { lat: v.lat, lng: v.lng, alamat: v.alamat.trim() || undefined };
}

/** Isian lokasi kantor OPD: alamat + titik di peta (klik peta atau geser pin). */
export function IsianKantorOpd({ nilai, onUbah }: { nilai: IsianKantor; onUbah: (v: IsianKantor) => void }) {
  const adaTitik = nilai.lat !== null && nilai.lng !== null;
  return (
    <div className="flex flex-col gap-3">
      <div>
        <h2 className="text-[14px] font-semibold text-brand">Lokasi kantor</h2>
        <p className="mt-0.5 text-[12.5px] text-fg-muted">
          Tampil di peta admin, OPD, dan petugas, serta menjadi titik awal usulan rute dan jarak tugas.
        </p>
      </div>
      <FormField label="Alamat kantor" htmlFor="kantor-alamat">
        <Input
          id="kantor-alamat"
          value={nilai.alamat}
          maxLength={200}
          onChange={(e) => onUbah({ ...nilai, alamat: e.target.value })}
          placeholder="Jl. Pemuda No. 148, Semarang Tengah"
        />
      </FormField>
      <div>
        <PetaPemilihTitik
          lat={nilai.lat}
          lng={nilai.lng}
          radiusM={0}
          kelasTinggi="h-[360px] lg:h-[420px]"
          onPilih={(lat, lng) => onUbah({ ...nilai, lat, lng })}
        />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
          {adaTitik ? (
            <span className="inline-flex items-center gap-1.5 tabular-nums text-fg-muted-strong">
              <MapPin className="h-3.5 w-3.5 text-brand" strokeWidth={2} aria-hidden="true" />
              {nilai.lat!.toFixed(6)}, {nilai.lng!.toFixed(6)}
            </span>
          ) : (
            <span className="text-fg-muted">Klik peta untuk menandai titik kantor. Boleh dikosongkan.</span>
          )}
          {adaTitik && (
            <button
              type="button"
              onClick={() => onUbah({ ...nilai, lat: null, lng: null })}
              className="inline-flex cursor-pointer items-center gap-1 font-semibold text-status-bahaya-fg hover:underline"
            >
              <X className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              Hapus titik
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
