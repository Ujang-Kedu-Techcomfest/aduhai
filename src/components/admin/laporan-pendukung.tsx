"use client";

import { BadgeSumberData } from "@/components/ui/badge-sumber-data";
import * as React from "react";
import dynamic from "next/dynamic";
import {
  ChevronLeft,
  Camera,
  MapPin,
  ClipboardList,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";
import type { DetailAduan } from "@/server/dal/admin-aduan";
import { Skeleton, TombolFotoZoom } from "@/components/ui";
import { bacaAi } from "./baca-ai";

export { bacaAi };

/** Komponen bersama tampilan satu laporan warga (Laporan Masuk & Detail Aduan). */

const PetaTitik = dynamic(
  () => import("./peta-titik").then((m) => m.PetaTitik),
  {
    ssr: false,
    loading: () => (
      <Skeleton className="h-full min-h-[220px] w-full rounded-card" />
    ),
  },
);

const RELATIF = new Intl.RelativeTimeFormat("id-ID", { numeric: "auto" });

export function waktuRelatif(d: Date | string) {
  const detik = (new Date(d).getTime() - Date.now()) / 1000;
  const satuan: [Intl.RelativeTimeFormatUnit, number][] = [
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  for (const [u, s] of satuan)
    if (Math.abs(detik) >= s) return RELATIF.format(Math.round(detik / s), u).replace("kemarin dulu", "2 hari lalu");
  return "baru saja";
}

const FORMAT_WAKTU_LENGKAP = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  timeZone: "Asia/Jakarta",
});

/** Jarak dua titik (meter, haversine). */
function jarakMeter(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
) {
  const r = (x: number) => (x * Math.PI) / 180;
  const h =
    Math.sin(r(b.lat - a.lat) / 2) ** 2 +
    Math.cos(r(a.lat)) *
      Math.cos(r(b.lat)) *
      Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

/** Rincian waktu & lokasi satu laporan warga. */
export function RincianLaporan({
  l,
  titikUtama,
}: {
  l: DetailAduan["laporan"][number];
  titikUtama?: { lat: number; lng: number };
}) {
  const baris: [string, React.ReactNode][] = [
    ["Kode laporan", l.kode],
    [
      "Waktu laporan",
      `${FORMAT_WAKTU_LENGKAP.format(new Date(l.dibuatPada)).replace(/\./g, ":")} WIB`,
    ],
    ["Dikirim", waktuRelatif(l.dibuatPada)],
    [
      "Koordinat",
      <a
        key="k"
        href={`https://www.google.com/maps?q=${l.titik.lat},${l.titik.lng}`}
        target="_blank"
        rel="noreferrer"
        className="tabular-nums text-brand underline-offset-2 hover:underline"
      >
        {l.titik.lat.toFixed(6)}, {l.titik.lng.toFixed(6)}
      </a>,
    ],
  ];
  if (titikUtama)
    baris.push([
      "Jarak ke titik utama",
      `${Math.round(jarakMeter(titikUtama, l.titik))} m`,
    ]);
  return (
    <dl className="grid gap-x-6 gap-y-2.5 rounded-card border border-border px-4 py-3 text-[13.5px] sm:grid-cols-2">
      {baris.map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className="text-[12px] font-medium text-fg-muted">{k}</dt>
          <dd className="mt-0.5 font-medium text-fg">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export const FORMAT_TANGGAL = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Jakarta",
});

/** Hasil AI tersimpan sebagai JSON bebas; ambil field yang dikenal saja. */

function Isian({ label, nilai }: { label: string; nilai: React.ReactNode }) {
  return (
    <div className="text-[13px] font-medium text-fg-muted-strong">
      {label}
      <div className="mt-1.5 flex h-10 items-center rounded-control border border-border bg-subtle px-3.5 text-[14px] font-normal text-fg">
        {nilai}
      </div>
    </div>
  );
}

/** Satu laporan pendukung (warga lain yang melaporkan masalah sama), tampil di panel kanan; tata letak sama dengan aduan utama, hanya baca. */
export function DetailLaporanPendukung({
  l,
  d,
  onKembali,
}: {
  l: DetailAduan["laporan"][number];
  d: DetailAduan;
  onKembali?: () => void;
}) {
  const ai = bacaAi(l.hasilAi);
  // Laporan ulang tanpa foto sendiri: tampilkan foto aduan asal, berlabel jelas.
  const fotoDariAsal = !l.fotoUrl && !!d.fotoAsal;
  const fotoTampil = l.fotoUrl ?? d.fotoAsal?.url ?? null;
  const ref = React.useRef<HTMLElement>(null);
  React.useEffect(() => {
    if (onKembali) ref.current?.scrollIntoView({ block: "start" });
  }, [l.kode, onKembali]);
  return (
    <article ref={ref} className="flex scroll-mt-24 flex-col gap-5">
      {onKembali && (
        <button
          type="button"
          onClick={onKembali}
          className="-ml-1 inline-flex w-fit items-center gap-1 rounded-control px-1 py-0.5 text-[13.5px] font-semibold text-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          Kembali ke aduan {d.kode}
        </button>
      )}
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-fg-muted">
            {l.kode} · laporan pendukung untuk {d.kode}
          </p>
          <h2 className="mt-0.5 text-[22px] font-bold tracking-tight text-fg">
            {ai.jenis ?? l.kategoriNama ?? d.kategori.nama}
          </h2>
        </div>
        <span className="rounded-full bg-subtle px-2.5 py-1 text-[12.5px] font-medium text-fg-muted-strong">
          Digabung ke aduan
        </span>
      </header>

      <div className="grid gap-4 md:grid-cols-2">
        <figure className="relative aspect-[4/3] overflow-hidden rounded-card border border-border bg-subtle">
          {fotoTampil ? (
            <TombolFotoZoom
              foto={[{ src: fotoTampil, label: fotoDariAsal ? `Foto aduan asal ${d.fotoAsal?.kode}` : `Foto laporan pendukung ${l.kode}` }]}
              ariaLabel={`Perbesar foto ${l.kode}`}
              className="block h-full w-full"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={fotoTampil}
                alt={`Foto laporan ${l.kode}`}
                className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
              />
            </TombolFotoZoom>
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-fg-muted">
              <Camera
                className="h-8 w-8"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span className="text-[13px]">Foto tidak tersedia</span>
            </div>
          )}
          <figcaption className="pointer-events-none absolute bottom-2 left-2 rounded-full bg-fg/75 px-2.5 py-1 text-[12px] font-medium text-white backdrop-blur-sm">
            {fotoDariAsal
              ? `Foto aduan asal ${d.fotoAsal?.kode} · laporan ulang tanpa foto baru`
              : `Foto warga · ${FORMAT_TANGGAL.format(new Date(l.dibuatPada))}`}
          </figcaption>
        </figure>
        <div className="aspect-[4/3]">
          <PetaTitik
            lat={d.titik.lat}
            lng={d.titik.lng}
            titikPendukung={d.laporan
              .filter((x) => x.peran === "pendukung")
              .map((x) => ({
                ...x.titik,
                label: x.kode,
                aktif: x.kode === l.kode,
              }))}
          />
        </div>
      </div>
      <p className="-mt-1 flex items-start gap-2 text-[13.5px] text-fg-muted-strong">
        <MapPin
          className="mt-0.5 h-4 w-4 shrink-0 text-fg-muted"
          strokeWidth={2}
          aria-hidden="true"
        />
        {l.alamat ?? d.alamat ?? "Alamat belum terisi"}
        {d.kecamatanNama ? `, Kec. ${d.kecamatanNama}` : ""}
      </p>
      <RincianLaporan l={l} titikUtama={d.titik} />

      <Bagian
        judul="Rincian laporan"
        ikon={ClipboardList}
        aksi={
          <span className="flex flex-wrap items-center gap-1.5">
            {// relevan null: AI tidak pernah berjalan (laporan manual) atau tidak tersedia; admin memeriksa foto sendiri.
          ai.dariPelapor ? (
            <BadgeSumberData dariAi={false} />
          ) : ai.relevan === false ? (
            <span className="inline-flex h-6 items-center gap-1 rounded-full border border-attention-fg/20 bg-attention-bg px-2 text-[12px] font-semibold text-attention-fg">
              <AlertTriangle
                className="h-3.5 w-3.5"
                strokeWidth={2.25}
                aria-hidden="true"
              />
              Foto diragukan
            </span>
          ) : (
            <span className="inline-flex h-6 items-center gap-1 rounded-full border border-status-sukses-fg/20 bg-status-sukses-bg px-2 text-[12px] font-semibold text-status-sukses-fg">
              <CheckCircle2
                className="h-3.5 w-3.5"
                strokeWidth={2.25}
                aria-hidden="true"
              />
              Foto relevan
            </span>
          )}
            {!ai.dariPelapor && <BadgeSumberData dariAi />}
          </span>
        
        }
      >
        <p className="-mt-1 mb-3 text-[12.5px] text-fg-muted">
          Laporan pendukung hanya untuk dibaca; koreksi dilakukan di aduan
          utama.
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          <Isian label="Kategori" nilai={l.kategoriNama ?? d.kategori.nama} />
          <Isian label="Jenis kerusakan" nilai={ai.jenis ?? "—"} />
          <Isian
            label="Tingkat keparahan"
            nilai={
              (l.keparahan ?? ai.keparahan)
                ? `${l.keparahan ?? ai.keparahan} dari 5`
                : "—"
            }
          />
        </div>
        <p className="mt-3 text-[13px] font-medium text-fg-muted-strong">
          Deskripsi
        </p>
        <div className="mt-1.5 rounded-control border border-border bg-subtle px-3.5 py-3 text-[14px] leading-relaxed text-fg">
          {l.deskripsi ?? ai.deskripsi ?? "Tidak ada deskripsi."}
        </div>
      </Bagian>
    </article>
  );
}

export function Bagian({
  judul,
  ikon: Ikon,
  aksi,
  children,
}: {
  judul: string;
  ikon?: typeof Sparkles;
  aksi?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="border-t border-border pt-5">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-[16px] font-semibold text-fg">
          {Ikon && (
            <Ikon
              className="h-[18px] w-[18px] text-brand"
              strokeWidth={2}
              aria-hidden="true"
            />
          )}
          {judul}
        </h3>
        {aksi}
      </div>
      {children}
    </section>
  );
}
