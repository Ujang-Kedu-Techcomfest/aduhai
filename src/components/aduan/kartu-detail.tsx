import * as React from "react";
import Link from "next/link";
import {
  Camera,
  CheckCircle2,
  ClipboardList,
  FileText,
  Link2,
  Star,
  Users,
  type LucideIcon,
} from "lucide-react";
import { BadgeSumberData } from "@/components/ui/badge-sumber-data";
import { PrioritasBadge, StatusBadge } from "@/components/ui/badge";
import { RincianSkorPrioritas } from "@/components/ui/rincian-skor-prioritas";
import { SalinKode } from "@/components/ui/salin-kode";
import type { FotoGaleri } from "@/components/ui/lihat-foto";
import type { FaktorSkor } from "@/domain/prioritas";
import type { StatusAduan } from "@/domain/status";
import { cn } from "@/lib/cn";
import { DaftarPendukung, type ItemPendukung } from "./daftar-pendukung";
import { FotoDetail } from "./foto-detail";

/*
 * Kartu halaman detail aduan yang dipakai bersama lintas peran, supaya istilah, urutan, dan gayanya sama.
 * Aman untuk Server & Client Component.
 */

const FORMAT_WAKTU = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});
export const waktuWib = (d: Date | string) => `${FORMAT_WAKTU.format(new Date(d))} WIB`;

export function KartuDetail({
  ikon: Ikon,
  judul,
  ket,
  kanan,
  children,
  className,
}: {
  ikon?: LucideIcon;
  judul: string;
  ket?: React.ReactNode;
  kanan?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("min-w-0 rounded-large border border-border bg-card p-5 shadow-card sm:p-6", className)}>
      <header className="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2 className="flex items-center gap-2 text-[16px] font-bold text-fg">
          {Ikon && <Ikon className="h-[18px] w-[18px] shrink-0 text-brand" strokeWidth={2} aria-hidden="true" />}
          {judul}
        </h2>
        {kanan}
        {ket && <p className="w-full text-[13px] leading-relaxed text-fg-muted">{ket}</p>}
      </header>
      {children}
    </section>
  );
}

/**
 * Dua kolom detail (lebar kolom mengikuti ruang isi, bukan layar, jadi pas juga di panel bersidebar).
 * Di layar sempit kedua kolom melebur jadi satu dan urutannya diatur `URUT`.
 */
export function TataDetail({ kiri, kanan }: { kiri: React.ReactNode; kanan: React.ReactNode }) {
  return (
    <div className="@container">
      <div className="flex flex-col gap-5 @4xl:grid @4xl:grid-cols-[minmax(0,1fr)_minmax(340px,38%)] @4xl:items-start @4xl:gap-6">
        <div className="contents @4xl:flex @4xl:min-w-0 @4xl:flex-col @4xl:gap-6">{kiri}</div>
        <div className="contents @4xl:flex @4xl:min-w-0 @4xl:flex-col @4xl:gap-6">{kanan}</div>
      </div>
    </div>
  );
}

/** Urutan kartu saat satu kolom (HP): foto & rincian dulu, lalu aksi, timeline, sisanya. */
export const URUT = {
  rincianAduan: "order-1 @4xl:order-none",
  aksi: "order-2 @4xl:order-none",
  timeline: "order-3 @4xl:order-none",
  lain: "order-4 @4xl:order-none",
} as const;

type FotoKartu = { url: string | null; ket?: React.ReactNode };

/** Foto laporan; begitu ada bukti petugas, tampil berdampingan sebelum–sesudah (bukan diulang di kartu lain). */
export function KartuFotoAduan({
  sebelum,
  sesudah,
  lolos = false,
  labelLolos = "Bukti lolos pemeriksaan",
  catatan,
  className,
}: {
  sebelum: FotoKartu;
  sesudah?: FotoKartu | null;
  /** Bukti petugas sudah lolos pemeriksaan. */
  lolos?: boolean;
  labelLolos?: string;
  catatan?: React.ReactNode;
  className?: string;
}) {
  const galeri: FotoGaleri[] = [];
  if (sebelum.url) galeri.push({ src: sebelum.url, label: "Sebelum · foto warga" });
  if (sesudah?.url) galeri.push({ src: sesudah.url, label: "Sesudah · foto petugas" });
  return (
    <KartuDetail
      ikon={Camera}
      judul={sesudah ? "Foto sebelum & sesudah" : "Foto laporan"}
      className={className}
      kanan={
        sesudah && lolos ? (
          <span className="inline-flex h-6 items-center gap-1 rounded-full border border-status-sukses-fg/20 bg-status-sukses-bg px-2 text-[12px] font-semibold text-status-sukses-fg">
            <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
            {labelLolos}
          </span>
        ) : undefined
      }
    >
      {sesudah ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <FotoDetail url={sebelum.url} label="Sebelum · foto warga" ket={sebelum.ket} galeri={galeri} indeks={0} />
          <FotoDetail
            url={sesudah.url}
            label="Sesudah · foto petugas"
            ket={sesudah.ket}
            galeri={galeri}
            indeks={sebelum.url ? 1 : 0}
          />
        </div>
      ) : (
        <FotoDetail url={sebelum.url} label="Foto warga" ket={sebelum.ket} galeri={galeri} indeks={0} lebar />
      )}
      {catatan && (
        <p className="mt-4 border-t border-border pt-3 text-[12.5px] leading-relaxed text-fg-muted">{catatan}</p>
      )}
    </KartuDetail>
  );
}

function Isian({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[13px] font-medium text-fg-muted-strong">{label}</dt>
      <dd className="mt-1.5 rounded-control border border-border bg-card px-3.5 py-2.5 text-[14px] font-semibold leading-snug text-fg">
        {children}
      </dd>
    </div>
  );
}

/** Isi laporan warga: kategori, jenis, keparahan, deskripsi (pola sama dengan Laporan Masuk admin, hanya-baca). */
export function KartuRincianLaporan({
  kategori,
  jenis,
  keparahan,
  deskripsi,
  dariAi,
  fotoRelevan = false,
  className,
}: {
  kategori: string;
  jenis: string | null;
  keparahan: number | null;
  deskripsi: string | null;
  dariAi: boolean;
  fotoRelevan?: boolean;
  className?: string;
}) {
  return (
    <KartuDetail
      ikon={ClipboardList}
      judul="Rincian laporan"
      className={className}
      kanan={
        <span className="flex flex-wrap items-center gap-1.5">
          {dariAi && fotoRelevan && (
            <span className="inline-flex h-6 items-center gap-1 rounded-full border border-status-sukses-fg/20 bg-status-sukses-bg px-2 text-[12px] font-semibold text-status-sukses-fg">
              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
              Foto relevan
            </span>
          )}
          <BadgeSumberData dariAi={dariAi} />
        </span>
      }
    >
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 [&>:last-child]:col-span-2 sm:[&>:last-child]:col-span-1">
        <Isian label="Kategori">{kategori}</Isian>
        <Isian label="Jenis kerusakan">{jenis ?? "Tidak disebutkan"}</Isian>
        <Isian label="Tingkat keparahan">{keparahan ? `${keparahan} dari 5` : "Belum dinilai"}</Isian>
      </dl>
      <p className="mt-4 text-[13px] font-medium text-fg-muted-strong">Deskripsi</p>
      <p className="mt-1.5 rounded-control border border-border bg-subtle px-3.5 py-3 text-[14px] leading-relaxed text-fg text-pretty">
        {deskripsi ?? "Pelapor tidak menuliskan deskripsi."}
      </p>
    </KartuDetail>
  );
}

export type BarisRincian = { label: string; isi: React.ReactNode };

/** Satu tabel ringkas "label — nilai" berisi data pokok aduan. `null`/`false` di `baris` dilewati. */
export function KartuRincianAduan({
  kode,
  status,
  skor,
  faktorSkor,
  baris,
  className,
}: {
  kode: string;
  status: React.ReactNode;
  skor: number | null;
  faktorSkor: FaktorSkor | null;
  baris: Array<BarisRincian | null | false>;
  className?: string;
}) {
  return (
    <KartuDetail ikon={FileText} judul="Rincian aduan" kanan={<SalinKode kode={kode} />} className={className}>
      <dl className="-my-2.5 divide-y divide-border text-[14px]">
        <BarisDetail label="Status">{status}</BarisDetail>
        {skor !== null && (
          <div className="py-2.5">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-fg-muted-strong">Prioritas</dt>
              <dd>
                <PrioritasBadge skor={skor} />
              </dd>
            </div>
            {faktorSkor && <RincianSkorPrioritas faktor={faktorSkor} skor={skor} className="mt-1.5" />}
          </div>
        )}
        {baris.map((b) => b && <BarisDetail key={b.label} label={b.label}>{b.isi}</BarisDetail>)}
      </dl>
    </KartuDetail>
  );
}

export function BarisDetail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5">
      <dt className="shrink-0 text-fg-muted-strong">{label}</dt>
      <dd className="min-w-0 text-right font-semibold text-fg">{children}</dd>
    </div>
  );
}

/** Ringkasan penilaian warga atas hasil perbaikan. */
export function KartuPenilaian({
  beres,
  belumBeres,
  rataBintang,
  className,
}: {
  beres: number;
  belumBeres: number;
  rataBintang: number | null;
  className?: string;
}) {
  const total = beres + belumBeres;
  return (
    <KartuDetail ikon={Star} judul="Penilaian warga" className={className}>
      {total === 0 ? (
        <p className="text-[14px] text-fg-muted">
          Belum ada penilaian. Pelapor dapat menilai hasil perbaikan dalam 14 hari setelah aduan selesai.
        </p>
      ) : (
        <dl className="grid grid-cols-3 divide-x divide-border text-center">
          {[
            {
              label: "Kepuasan",
              nilai: (
                <span className="inline-flex items-center gap-1.5">
                  {rataBintang !== null && (
                    <Star className="h-4 w-4 fill-accent-gold text-accent-gold" aria-hidden="true" />
                  )}
                  {rataBintang !== null ? `${rataBintang.toLocaleString("id-ID")} / 5` : "–"}
                </span>
              ),
              warna: "text-fg",
            },
            { label: "Sudah beres", nilai: `${beres} warga`, warna: "text-status-sukses-fg" },
            { label: "Belum beres", nilai: `${belumBeres} warga`, warna: belumBeres > 0 ? "text-status-bahaya-fg" : "text-fg" },
          ].map((x) => (
            <div key={x.label} className="px-2">
              <dt className="text-[12.5px] text-fg-muted-strong">{x.label}</dt>
              <dd className={cn("mt-1 text-[16px] font-bold tabular-nums", x.warna)}>{x.nilai}</dd>
            </div>
          ))}
        </dl>
      )}
    </KartuDetail>
  );
}

/** Laporan warga lain di titik yang sama yang digabung ke aduan ini. Tidak tampil bila kosong. */
export function KartuPendukung({
  item,
  judul = "Laporan pendukung",
  ket,
  className,
}: {
  item: ItemPendukung[];
  judul?: string;
  ket?: string;
  className?: string;
}) {
  if (item.length === 0) return null;
  return (
    <KartuDetail
      ikon={Users}
      judul={`${judul} (${item.length})`}
      kanan={<span className="text-[12.5px] text-fg-muted">Radius 20 m</span>}
      ket={ket}
      className={className}
    >
      <DaftarPendukung item={item} />
    </KartuDetail>
  );
}

export type AduanTerkait = { kode: string; status?: StatusAduan; href?: string };

/** Hubungan laporan ulang: aduan asal dan/atau laporan ulang setelahnya. */
export function KartuLaporanTerkait({
  asal,
  ulang,
  publik = false,
  className,
}: {
  asal: AduanTerkait | null;
  ulang: AduanTerkait[];
  publik?: boolean;
  className?: string;
}) {
  if (!asal && ulang.length === 0) return null;
  const baris = [
    ...(asal ? [{ ...asal, ket: "Aduan asal" }] : []),
    ...ulang.map((u) => ({ ...u, ket: "Laporan ulang" })),
  ];
  return (
    <KartuDetail
      ikon={Link2}
      judul="Laporan terkait"
      ket="Warga menilai perbaikan belum beres, lalu melaporkannya lagi."
      className={className}
    >
      <ul className="-my-2.5 divide-y divide-border">
        {baris.map((b) => (
          <li key={b.kode} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[14px]">
            <span>
              <span className="text-fg-muted-strong">{b.ket} </span>
              {b.href ? (
                <Link href={b.href} className="font-semibold tabular-nums text-brand hover:underline">
                  {b.kode}
                </Link>
              ) : (
                <span className="font-semibold tabular-nums text-fg">{b.kode}</span>
              )}
            </span>
            {b.status && <StatusBadge status={b.status} publik={publik} />}
          </li>
        ))}
      </ul>
    </KartuDetail>
  );
}
