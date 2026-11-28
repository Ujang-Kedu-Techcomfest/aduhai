"use client";

import * as React from "react";
import Link from "next/link";
import { MapPin } from "lucide-react";
import { cn } from "@/lib/cn";

export type StatusAduanWarga =
  | "menunggu_verifikasi"
  | "didisposisikan"
  | "dikerjakan"
  | "menunggu_cek_bukti"
  | "perlu_tinjau_bukti"
  | "selesai"
  | "selesai_terverifikasi"
  | "ditolak"
  | "dibuka_kembali";

export interface KartuAduanProps {
  id?: string;
  kode?: string;
  kategori: string;
  status: StatusAduanWarga | string;
  statusLabel?: string;
  tanggal: string;
  deskripsi: string;
  lokasi?: string;
  fotoUrl?: string | null;
  href?: string;
  className?: string;
}

/** Pemetaan badge status berdasarkan desain YAML */
const MAP_BADGE_STATUS: Record<
  string,
  { label: string; className: string }
> = {
  menunggu_verifikasi: {
    label: "Menunggu Verifikasi",
    className: "bg-[#FEF3C7] text-[#854D0E]",
  },
  didisposisikan: {
    label: "Didisposisikan",
    className: "bg-[#E0E7F1] text-[#0F2C59]",
  },
  dikerjakan: {
    label: "Dalam Pengerjaan",
    className: "bg-[#DBEAFE] text-[#3461DC]",
  },
  menunggu_cek_bukti: {
    label: "Menunggu Cek AI",
    className: "bg-[#FEF3C7] text-[#854D0E]",
  },
  perlu_tinjau_bukti: {
    label: "Menunggu Cek AI",
    className: "bg-[#FEF3C7] text-[#854D0E]",
  },
  selesai: {
    label: "Selesai",
    className: "bg-[#DCFCE7] text-[#15803D]",
  },
  selesai_terverifikasi: {
    label: "Selesai",
    className: "bg-[#DCFCE7] text-[#15803D]",
  },
  ditolak: {
    label: "Ditolak",
    className: "bg-red-100 text-red-800",
  },
  dibuka_kembali: {
    label: "Dibuka Kembali",
    className: "bg-orange-100 text-orange-800",
  },
};

/**
 * Render visual ilustrasi kategori jika foto kosong atau gagal dimuat
 */
function IlustrasiKategoriKerusakan({
  kategori,
  kode,
}: {
  kategori: string;
  kode?: string;
}) {
  const kat = kategori.toLowerCase();

  // 1. Pohon & Taman
  if (kat.includes("pohon") || kat.includes("taman")) {
    return (
      <div className="relative h-full w-full bg-gradient-to-br from-emerald-100 via-teal-50 to-slate-200 flex flex-col items-center justify-center p-4">
        <svg
          className="w-16 h-16 text-emerald-700/80 drop-shadow-xs"
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M32 8L20 26H26L16 42H28V56H36V42H48L38 26H44L32 8Z"
            fill="currentColor"
          />
          <path
            d="M28 42L12 52H24V56H40V52H52L36 42H28Z"
            fill="#059669"
            opacity="0.4"
          />
        </svg>
        {kode && (
          <span className="mt-1 rounded bg-white/90 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-slate-700 shadow-xs">
            {kode}
          </span>
        )}
      </div>
    );
  }

  // 2. Lampu Penerangan
  if (kat.includes("lampu") || kat.includes("penerangan")) {
    return (
      <div className="relative h-full w-full bg-gradient-to-br from-amber-100 via-yellow-50 to-slate-200 flex flex-col items-center justify-center p-4">
        <svg
          className="w-14 h-14 text-amber-600 drop-shadow-xs"
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M32 10C24 10 18 16 18 24C18 29 21 34 25 36V44H39V36C43 34 46 29 46 24C46 16 40 10 32 10Z"
            fill="currentColor"
          />
          <path d="M26 48H38V52H26V48ZM29 54H35V56H29V54Z" fill="#78350F" />
          <circle cx="32" cy="24" r="6" fill="#FEF3C7" />
        </svg>
        {kode && (
          <span className="mt-1 rounded bg-white/90 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-slate-700 shadow-xs">
            {kode}
          </span>
        )}
      </div>
    );
  }

  // 3. Rambu & Marka
  if (kat.includes("rambu") || kat.includes("marka")) {
    return (
      <div className="relative h-full w-full bg-gradient-to-br from-blue-100 via-indigo-50 to-slate-200 flex flex-col items-center justify-center p-4">
        <svg
          className="w-14 h-14 text-blue-700 drop-shadow-xs"
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <circle cx="32" cy="26" r="18" fill="#1D4ED8" />
          <circle cx="32" cy="26" r="15" fill="#FFFFFF" />
          <path
            d="M26 32L32 20L38 32H26Z"
            fill="#DC2626"
          />
          <rect x="30" y="44" width="4" height="16" fill="#475569" />
        </svg>
        {kode && (
          <span className="mt-1 rounded bg-white/90 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-slate-700 shadow-xs">
            {kode}
          </span>
        )}
      </div>
    );
  }

  // 4. Default: Jalan Berlubang / Jembatan / Fasilitas Umum
  return (
    <div className="relative h-full w-full bg-gradient-to-br from-slate-200 via-blue-50 to-slate-300 flex flex-col items-center justify-center p-4">
      <div className="flex flex-col items-center">
        {/* Road barrier / cone icon */}
        <div className="flex items-center justify-center h-12 w-20 rounded-md bg-amber-400 border border-amber-500 shadow-xs overflow-hidden relative">
          <div className="absolute inset-0 flex">
            <div className="w-1/3 h-full bg-slate-800 -skew-x-12" />
            <div className="w-1/3 h-full bg-amber-400" />
            <div className="w-1/3 h-full bg-slate-800 -skew-x-12" />
          </div>
        </div>
        <div className="flex justify-between w-16 -mt-0.5">
          <div className="w-1.5 h-3 bg-slate-600 rounded-b" />
          <div className="w-1.5 h-3 bg-slate-600 rounded-b" />
        </div>
      </div>
      {kode && (
        <span className="mt-2 rounded bg-white/95 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-slate-700 shadow-xs">
          {kode}
        </span>
      )}
    </div>
  );
}

/**
 * Komponen Kartu Aduan Warga:
 * - Ukuran proporsional: w-[285px] sm:w-[295px]
 * - Tanggal & lokasi bertingkat (berurutan atas-bawah)
 * - Tampilan visual anti-broken yang selalu rapi
 */
export function KartuAduan({
  id,
  kode,
  kategori,
  status,
  statusLabel,
  tanggal,
  deskripsi,
  lokasi,
  fotoUrl,
  href,
  className,
}: KartuAduanProps) {
  const [imageError, setImageError] = React.useState(false);

  const badgeInfo = MAP_BADGE_STATUS[status] ?? {
    label: statusLabel ?? status,
    className: "bg-slate-100 text-slate-700",
  };

  const linkHref = href ?? (id ? `/warga/aduan/${id}` : "/warga/laporanku");
  const adaFoto = Boolean(fotoUrl) && !imageError;

  return (
    <article
      className={cn(
        "group flex w-[285px] sm:w-[295px] shrink-0 flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-[#F8FAFC] shadow-xs transition-all hover:shadow-md hover:border-slate-300",
        className,
      )}
    >
      {/* Container Foto Kerusakan: 165px */}
      <div className="relative h-[165px] w-full overflow-hidden bg-slate-100">
        {adaFoto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={fotoUrl!}
            alt=""
            loading="lazy"
            onError={() => setImageError(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <IlustrasiKategoriKerusakan kategori={kategori} kode={kode} />
        )}

        {/* Floating Status Badge */}
        <div className="absolute top-2.5 left-2.5 z-10">
          <span
            className={cn(
              "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide shadow-xs backdrop-blur-xs",
              badgeInfo.className,
            )}
          >
            {statusLabel ?? badgeInfo.label}
          </span>
        </div>
      </div>

      {/* Konten Aduan */}
      <div className="flex flex-1 flex-col p-4 text-left">
        {/* 1. Kategori */}
        <div>
          <span className="text-[11.5px] font-semibold text-slate-400 uppercase tracking-wider">
            Kategori
          </span>
          <h3 className="text-base font-bold text-[#1E293B] line-clamp-1 group-hover:text-[#0F2C59] transition-colors">
            {kategori}
          </h3>
        </div>

        {/* 2. Tanggal & Alamat Lokasi (Berurutan Atas Bawah) */}
        <div className="mt-1.5 space-y-0.5">
          <div className="text-[12px] font-medium text-[#1E293B]/75">
            {tanggal}
          </div>
          {lokasi && (
            <div className="flex items-center gap-1 text-[11.5px] font-normal text-slate-500">
              <MapPin className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
              <span className="line-clamp-1">{lokasi}</span>
            </div>
          )}
        </div>

        {/* 3. Deskripsi */}
        <div className="mt-2.5 flex-1">
          <span className="text-[11.5px] font-semibold text-slate-400 uppercase tracking-wider">
            Deskripsi
          </span>
          <p className="mt-0.5 text-[12.5px] leading-relaxed text-[#1E293B]/80 line-clamp-2 max-w-[260px] mr-2">
            {deskripsi}
          </p>
        </div>

        {/* 4. Tombol Aksi */}
        <div className="mt-4 pt-1">
          <Link
            href={linkHref}
            className="flex h-[34px] w-full items-center justify-center rounded-lg bg-[#0F2C59] px-3 text-[13px] font-medium text-[#F8FAFC] shadow-xs transition-colors hover:bg-[#14386f]"
          >
            Lihat Selengkapnya
          </Link>
        </div>
      </div>
    </article>
  );
}
