"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight, Camera, MapPin, Users } from "lucide-react";
import type { LokasiPeta } from "@/server/dal/admin-kelola";
import { getTampilanStatus } from "@/lib/status-tampilan";
import { Skeleton } from "@/components/ui";
import type { TingkatPrioritas } from "@/domain/prioritas";
import { WARNA_VARIAN } from "@/components/admin/warna-peta";
import { KONFIG_TINGKAT_PRIORITAS, umurLaporanPublik } from "./label-publik";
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
    laporanUlang: number;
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
          const st = getTampilanStatus(a.status);
          const prio = KONFIG_TINGKAT_PRIORITAS[a.tingkat];
          return (
            <div className="flex w-[320px] sm:w-[540px]">
              <FotoPopup src={a.fotoUrl ?? `/api/foto-publik/${encodeURIComponent(a.kode)}/sebelum`} alt={`Foto laporan ${a.kategoriNama}`} />
              <div className="min-w-0 flex-1 p-3 sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                  <span className="whitespace-nowrap text-[11.5px] font-semibold tabular-nums tracking-wide text-fg-muted">{a.kode}</span>
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-subtle px-2 py-0.5 text-[11px] sm:text-[11.5px] font-semibold text-fg-muted-strong">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: WARNA_VARIAN[st.varian] }} />
                    {st.label}
                  </span>
                </div>
                <p className="mt-1 text-[15px] font-bold sm:text-[17px] leading-snug text-fg">{a.kategoriNama}</p>
                {a.alamat && (
                  <p className="mt-1 flex items-start gap-1.5 text-[12.5px] leading-snug text-fg-muted-strong">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="line-clamp-2">{a.alamat}</span>
                  </p>
                )}
                {a.deskripsi && <p className="mt-2 hidden line-clamp-2 sm:[display:-webkit-box] text-[12.5px] leading-relaxed text-fg">{a.deskripsi}</p>}
                <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-border pt-3 text-[12px]">
                  <div>
                    <dt className="text-fg-muted">Masuk</dt>
                    <dd className="font-medium text-fg">{a.dibuatPadaIso ? umurLaporanPublik(a.dibuatPadaIso, kini) : "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-fg-muted">Pelapor</dt>
                    <dd className="inline-flex items-center gap-1 font-medium text-fg">
                      <Users className="h-3.5 w-3.5 text-fg-muted" aria-hidden="true" />
                      {a.jumlahPelapor} warga
                    </dd>
                  </div>
                  <div className="col-span-2 flex flex-wrap gap-1.5">
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${prio.kelas}`}>{prio.label}</span>
                    {a.laporanUlang > 0 && (
                      <span className="rounded-full bg-status-bahaya-bg px-2 py-0.5 text-[11px] font-semibold text-status-bahaya-fg">
                        {a.laporanUlang} laporan ulang
                      </span>
                    )}
                  </div>
                </dl>
                <Link
                  href={`${awalanDetail}/${encodeURIComponent(a.kode)}`}
                  className="group mt-3 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-control bg-brand text-[13px] font-semibold text-fg-inverse transition-[background-color,transform] duration-200 hover:bg-brand-hover active:scale-[0.98]"
                >
                  Lihat detail aduan
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          );
        }}
      />
    </div>
  );
}

/** Foto laporan di popup; bila gagal dimuat diganti bidang kosong berikon kamera. */
function FotoPopup({ src, alt }: { src: string; alt: string }) {
  const [gagal, setGagal] = React.useState(false);
  return (
    <div className="relative w-[112px] shrink-0 self-stretch overflow-hidden rounded-l-[10px] bg-subtle sm:w-[210px]">
      {gagal ? (
        <div className="flex h-full flex-col items-center justify-center gap-1.5 p-2 text-center text-fg-muted">
          <Camera className="h-6 w-6 opacity-60" aria-hidden="true" />
          <span className="text-[11.5px] font-medium">Foto belum tersedia</span>
        </div>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- route foto publik, ukuran kecil di popup
        <img src={src} alt={alt} loading="lazy" className="absolute inset-0 h-full w-full object-cover" onError={() => setGagal(true)} />
      )}
    </div>
  );
}
