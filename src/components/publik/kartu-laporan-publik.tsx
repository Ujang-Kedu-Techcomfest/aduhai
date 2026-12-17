"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, ImageOff, MapPin, Users } from "lucide-react";
import type { AduanPublik } from "@/server/dal/publik";
import { KETERANGAN_TAHAP_KINI, TAHAP_WARGA, tahapWarga } from "@/lib/tahap-warga";
import { GarisTahap } from "@/components/gerak";
import { StatusBadge } from "@/components/ui";
import { BadgeTingkatPrioritas, StatusBadgePublik } from "./label-publik";
import { JudulAduan } from "./judul-aduan";

const FORMAT_JAM = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Jakarta",
});

/** "Baru saja" / "12 menit lalu" / "3 jam lalu" / "Kemarin" / "5 hari lalu". */
function umurRelatif(dibuat: Date, sekarang: number): string {
  const menit = Math.max(0, Math.floor((sekarang - dibuat.getTime()) / 60_000));
  if (menit < 2) return "Baru saja";
  if (menit < 60) return `${menit} menit lalu`;
  const jam = Math.floor(menit / 60);
  if (jam < 24) return `${jam} jam lalu`;
  const hari = Math.floor(jam / 24);
  if (hari === 1) return "Kemarin";
  if (hari < 30) return `${hari} hari lalu`;
  return FORMAT_JAM.format(dibuat);
}

/** Waktu sekarang hanya di klien (server = null agar hidrasi cocok); berdetak tiap menit. */
let detikSekarang = Date.now();
const pendengarWaktu = new Set<() => void>();
let pewaktu: number | null = null;
function langgananWaktu(cb: () => void) {
  pendengarWaktu.add(cb);
  if (pewaktu === null) {
    pewaktu = window.setInterval(() => {
      detikSekarang = Date.now();
      pendengarWaktu.forEach((f) => f());
    }, 60_000);
  }
  return () => {
    pendengarWaktu.delete(cb);
    if (pendengarWaktu.size === 0 && pewaktu !== null) {
      window.clearInterval(pewaktu);
      pewaktu = null;
    }
  };
}
function useSekarang(): number | null {
  return React.useSyncExternalStore(langgananWaktu, () => detikSekarang, () => null);
}

/**
 * Kartu aduan publik untuk beranda: foto kerusakan, status berikon, urgensi, jumlah pelapor,
 * umur laporan, dan tahap penanganan. Seluruh kartu menjadi tautan ke detail publik.
 */
export function KartuLaporanPublik({
  aduan,
  href,
  statusResmi = false,
}: {
  aduan: AduanPublik;
  href: string;
  statusResmi?: boolean;
}) {
  const sekarang = useSekarang();
  const [fotoGagal, setFotoGagal] = React.useState(false);
  const tahap = tahapWarga(aduan.status);
  const dibuat = new Date(aduan.dibuatPada);
  const baru = sekarang !== null && sekarang - dibuat.getTime() < 24 * 3_600_000;

  return (
    <Link
      href={href}
      className="group/kartu flex h-full flex-col overflow-hidden rounded-card border border-border bg-card transition-[transform,border-color,box-shadow] duration-300 ease-[var(--ease-out)] hover:-translate-y-0.5 hover:border-selection-border hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
    >
      {/* Foto kerusakan */}
      <div className="relative aspect-[16/9] overflow-hidden bg-subtle">
        {aduan.fotoUrl && !fotoGagal ? (
          // eslint-disable-next-line @next/next/no-img-element -- route foto publik tanpa next/image
          <img
            src={aduan.fotoUrl}
            alt={`Foto kerusakan ${aduan.kategoriNama}`}
            loading="lazy"
            onError={() => setFotoGagal(true)}
            className="h-full w-full object-cover transition-transform duration-500 ease-[var(--ease-out)] group-hover/kartu:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-fg-muted">
            <ImageOff className="h-6 w-6" aria-hidden="true" />
            <span className="text-[12px]">Foto belum tersedia</span>
          </div>
        )}
        <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          <span className="rounded-full bg-white/95 shadow-sm">
            {statusResmi ? (
              <StatusBadge status={aduan.status} />
            ) : (
              <StatusBadgePublik status={aduan.status} belumTerverifikasi={aduan.belumTerverifikasi} />
            )}
          </span>
          {baru && (
            <span className="inline-flex h-6 items-center rounded-full bg-white/90 px-2.5 text-[11.5px] font-semibold leading-none text-brand shadow-xs ring-1 ring-inset ring-black/10 backdrop-blur-xs">
              Baru
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3 text-[12.5px] text-fg-muted">
          <span className="font-semibold tabular-nums tracking-wide">{aduan.kode}</span>
          <time dateTime={dibuat.toISOString()} title={`${FORMAT_JAM.format(dibuat)} WIB`}>
            {sekarang === null ? `${FORMAT_JAM.format(dibuat)} WIB` : umurRelatif(dibuat, sekarang)}
          </time>
        </div>

        <JudulAduan as="h3" className="mt-1.5" kategori={aduan.kategoriNama} jenis={aduan.jenisKerusakan} laporanUlang={aduan.laporanUlang} kelasJudul="text-[17px]" />
        <p className="mt-1 flex items-start gap-1.5 text-[13.5px] leading-snug text-fg-muted-strong">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="line-clamp-1">{aduan.alamat ?? "Kota Semarang"}</span>
        </p>
        {aduan.deskripsi && (
          <p className="mt-2.5 line-clamp-2 text-[13.5px] leading-relaxed text-fg-muted-strong">&ldquo;{aduan.deskripsi}&rdquo;</p>
        )}

        <div className="mt-3.5 flex flex-wrap items-center gap-2">
          {aduan.tingkat && <BadgeTingkatPrioritas tingkat={aduan.tingkat} skor={aduan.skor} />}
          <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-fg-muted-strong">
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            {aduan.jumlahPelapor > 1 ? `${aduan.jumlahPelapor} warga melaporkan` : "1 warga melaporkan"}
          </span>
        </div>

        <div className="mt-auto pt-4">
          {tahap === null ? (
            <p className="text-[13px] font-medium text-status-bahaya-fg">Tidak dilanjutkan oleh admin</p>
          ) : (
            <>
              <GarisTahap jumlah={TAHAP_WARGA.length} terisi={tahap} />
              <div className="mt-2 flex items-center justify-between gap-3 text-[12.5px]">
                <span className="text-fg-muted-strong">
                  Tahap {tahap}/{TAHAP_WARGA.length}: <span className="font-semibold text-fg">{KETERANGAN_TAHAP_KINI[tahap - 1]}</span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-brand">
                  Pantau
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover/kartu:translate-x-0.5" aria-hidden="true" />
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    </Link>
  );
}
