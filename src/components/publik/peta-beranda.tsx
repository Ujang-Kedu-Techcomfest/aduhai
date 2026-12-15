"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import type { LokasiPeta } from "@/server/dal/admin-kelola";
import { Skeleton } from "@/components/ui";
import type { TingkatPrioritas } from "@/domain/prioritas";
import { umurLaporanPublik } from "./label-publik";
import { PopupAduanPublik } from "./popup-aduan-publik";
import { lokasiTerdekat } from "@/components/admin/lokasi-penting-peta";
import type { TitikPetaMarker, WilayahKecamatanPublik } from "./peta-publik-map";

const PetaPublikMap = dynamic(() => import("./peta-publik-map").then((m) => m.PetaPublikMap), {
  ssr: false,
  loading: () => <Skeleton className="h-[420px] w-full rounded-none sm:h-[490px]" />,
});

/**
 * Peta sebaran aduan di beranda (sudut pandang publik): titik aduan berwarna status, klaster, lokasi penting,
 * dan batas kecamatan seperti peta admin; klik titik memunculkan ringkasan dengan tautan ke detail publik.
 */
export function PetaBeranda<
  T extends TitikPetaMarker & {
    tingkat: TingkatPrioritas;
    skorPrioritas?: number | null;
    laporanUlang: number;
    jenisKerusakan?: string | null;
    deskripsi: string | null;
    dibuatPadaIso: string | null;
    fotoUrl: string | null;
  },
>({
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
  const [kini] = React.useState(() => Date.now());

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
        posisiPopup="otomatis"
        renderPopup={(m) => {
          const a = m as T;
          const dekat = lokasiTerdekat(a.titik, lokasiPenting, 600);
          return (
            <PopupAduanPublik
              varian="lebar"
              onTutup={() => setDipilih(null)}
              a={{
                kode: a.kode,
                kategoriNama: a.kategoriNama,
                jenisKerusakan: a.jenisKerusakan,
                status: a.status,
                belumTerverifikasi: a.status === "menunggu_verifikasi",
                alamat: a.alamat,
                deskripsi: a.deskripsi,
                fotoSrc: a.fotoUrl ?? `/api/foto-publik/${encodeURIComponent(a.kode)}/sebelum`,
                tingkat: a.tingkat,
                skorPrioritas: a.skorPrioritas,
                jumlahPelapor: a.jumlahPelapor,
                umur: a.dibuatPadaIso ? umurLaporanPublik(a.dibuatPadaIso, kini) : "—",
                laporanUlang: a.laporanUlang,
                dekat: dekat ? { nama: dekat.l.nama, jarakM: dekat.jarak } : null,
                hrefDetail: `${awalanDetail}/${encodeURIComponent(a.kode)}`,
              }}
            />
          );
        }}
      />
    </div>
  );
}
