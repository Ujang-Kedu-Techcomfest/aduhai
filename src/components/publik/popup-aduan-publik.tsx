"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Camera, MapPin, Navigation, X } from "lucide-react";
import type { StatusAduan } from "@/domain/status";
import type { TingkatPrioritas } from "@/domain/prioritas";
import { cn } from "@/lib/cn";
import { TombolFotoZoom } from "@/components/ui/lihat-foto";
import { BadgeTingkatPrioritas, StatusBadgePublik } from "./label-publik";
import { JudulAduan } from "./judul-aduan";

export type DataPopupAduan = {
  kode: string;
  kategoriNama: string;
  jenisKerusakan?: string | null;
  status: StatusAduan;
  belumTerverifikasi: boolean;
  alamat: string | null;
  deskripsi?: string | null;
  /** `undefined` = foto masih dimuat; `null` = tidak ada foto. */
  fotoSrc: string | null | undefined;
  tingkat?: TingkatPrioritas;
  skorPrioritas?: number | null;
  jumlahPelapor?: number;
  /** Teks umur laporan, mis. "5 hari lalu". */
  umur?: string;
  laporanUlang?: number;
  dekat?: { nama: string; jarakM: number } | null;
  hrefDetail: string;
  /** Label tombol detail (bawaan "Lihat detail aduan"). */
  labelDetail?: string;
  /** Tautan navigasi Google Maps (OPD & petugas). */
  hrefNavigasi?: string;
};

/** Slot khusus peran: badge versi peran itu sendiri & baris tambahan (OPD, petugas, sisa waktu). */
export type SlotPopupAduan = {
  status?: React.ReactNode;
  prioritas?: React.ReactNode;
  /** Pengganti teks "n pelapor · umur". */
  info?: React.ReactNode;
  baris?: { ikon: React.ComponentType<{ className?: string }>; isi: React.ReactNode }[];
};

/**
 * Popup aduan di peta publik (beranda & Peta & Aduan, tamu & warga): isi dan urutan sama, ukuran beda.
 * `lebar` = etalase beranda (foto besar di kiri); `ringkas` = alat kerja peta (foto kecil, peta tetap terlihat).
 */
export function PopupAduanPublik({
  a,
  varian,
  onTutup,
  slot = {},
  className,
}: {
  a: DataPopupAduan;
  varian: "lebar" | "ringkas";
  onTutup?: () => void;
  slot?: SlotPopupAduan;
  className?: string;
}) {
  const lebar = varian === "lebar";
  const info =
    slot.info ??
    (a.jumlahPelapor !== undefined || a.umur
      ? [a.jumlahPelapor !== undefined ? `${a.jumlahPelapor} pelapor` : null, a.umur].filter(Boolean).join(" · ")
      : null);
  return (
    <div className={cn("flex text-left", lebar ? "w-[320px] sm:w-[540px]" : "w-[316px] flex-col", className)}>
      {lebar && <FotoPopup src={a.fotoSrc} alt={`Foto laporan ${a.kategoriNama}`} lebar />}
      <div className={cn("min-w-0 flex-1", lebar ? "p-3 sm:p-4" : "p-3")}>
        {/* Baris kode + status (+ tutup) selebar kartu; di varian ringkas berada di atas foto agar badge tidak terpotong. */}
        <div className="flex items-center justify-between gap-2">
          <span className="whitespace-nowrap text-[11.5px] font-semibold tabular-nums tracking-wide text-fg-muted">{a.kode}</span>
          <span className="flex min-w-0 items-center gap-1.5">
            {slot.status ?? <StatusBadgePublik status={a.status} belumTerverifikasi={a.belumTerverifikasi} />}
            {onTutup && (
              <button
                type="button"
                onClick={onTutup}
                aria-label="Tutup popup aduan"
                className="grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-full text-fg-muted transition-colors hover:bg-subtle hover:text-fg"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </span>
        </div>
        <div className={"mt-1.5 flex gap-3"}>
          {!lebar && <FotoPopup src={a.fotoSrc} alt={`Foto laporan ${a.kategoriNama}`} />}
          <div className="min-w-0 flex-1">
            <JudulAduan
              as="p"
              kategori={a.kategoriNama}
              jenis={a.jenisKerusakan}
              kelasJudul={lebar ? "text-[15px] sm:text-[17px]" : "text-[14.5px]"}
            />
            {a.alamat && (
              <p className="mt-1 flex items-start gap-1.5 text-[12.5px] leading-snug text-fg-muted-strong">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="line-clamp-2">{a.alamat}</span>
              </p>
            )}
          </div>
        </div>

        {a.deskripsi && <p className="mt-2 line-clamp-2 text-[12.5px] leading-relaxed text-fg">{a.deskripsi}</p>}

        <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 border-t border-border pt-2.5">
          {slot.prioritas ??
            (a.tingkat && <BadgeTingkatPrioritas tingkat={a.tingkat} skor={a.skorPrioritas} className="h-5 px-2 text-[11px]" />)}
          {info && <span className="whitespace-nowrap text-[11.5px] text-fg-muted tabular-nums">{info}</span>}
          {(a.laporanUlang ?? 0) > 0 && (
            <span className="rounded-full bg-status-bahaya-bg px-2 py-0.5 text-[11px] font-semibold text-status-bahaya-fg tabular-nums">
              {a.laporanUlang} laporan ulang
            </span>
          )}
        </div>
        {slot.baris?.map(({ ikon: Ikon, isi }, i) => (
          <p key={i} className="mt-1.5 flex min-w-0 items-center gap-1.5 text-[12px] text-fg-muted-strong">
            <Ikon className="h-3.5 w-3.5 shrink-0 text-fg-muted" />
            <span className="min-w-0 truncate">{isi}</span>
          </p>
        ))}
        {a.dekat && (
          <p className="mt-1.5 truncate text-[12px] text-fg-muted-strong">
            Dekat <span className="font-medium text-fg">{a.dekat.nama}</span>
            <span className="text-fg-muted"> · {Math.round(a.dekat.jarakM)} m</span>
          </p>
        )}

        <div className={cn("mt-3 grid gap-2", a.hrefNavigasi ? "grid-cols-[auto_1fr]" : "grid-cols-1")}>
          {a.hrefNavigasi && (
            <a
              href={a.hrefNavigasi}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-control border border-border bg-card px-3 text-[12.5px] font-semibold text-fg transition-colors hover:border-border-control hover:bg-subtle"
            >
              <Navigation className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
              Navigasi
            </a>
          )}
          <Link
            href={a.hrefDetail}
            className="group inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-control bg-brand text-[13px] font-semibold text-fg-inverse transition-[background-color,transform] duration-200 hover:bg-brand-hover active:scale-[0.98]"
          >
            {a.labelDetail ?? "Lihat detail aduan"}
            <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}

/** Foto laporan; bila gagal dimuat diganti bidang kosong berikon kamera. */
function FotoPopup({ src, alt, lebar = false }: { src: string | null | undefined; alt: string; lebar?: boolean }) {
  const [gagal, setGagal] = React.useState(false);
  return (
    <div
      className={cn(
        "relative shrink-0 overflow-hidden bg-subtle",
        lebar ? "w-[112px] self-stretch rounded-l-[10px] sm:w-[210px]" : "h-[60px] w-[60px] rounded-[8px] border border-border",
      )}
    >
      {src === undefined ? (
        <div className="h-full w-full animate-pulse bg-border/60" aria-label="Memuat foto" />
      ) : gagal || !src ? (
        <div className="flex h-full flex-col items-center justify-center gap-1 p-2 text-center text-fg-muted">
          <Camera className="h-5 w-5 opacity-60" aria-hidden="true" />
          {lebar && <span className="text-[11.5px] font-medium">Foto belum tersedia</span>}
        </div>
      ) : (
        <TombolFotoZoom
          foto={[{ src, label: alt }]}
          ariaLabel={`Perbesar ${alt}`}
          className="relative block h-full w-full"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- route foto publik, ukuran kecil di popup */}
          <img
            src={src}
            alt={alt}
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
            onError={() => setGagal(true)}
          />
        </TombolFotoZoom>
      )}
    </div>
  );
}
