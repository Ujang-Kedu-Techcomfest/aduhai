import type * as React from "react";
import Link from "next/link";
import { ArrowRight, FileText, History, Layers } from "lucide-react";
import { KepalaHalaman } from "@/components/admin/halaman-admin";
import { TombolKembali } from "@/components/layout/tombol-kembali";
import { rapikanJenisPetugas } from "@/components/petugas/jenis-label";
import { JudulAduan } from "@/components/publik/judul-aduan";
import { PetaDetailLokasi } from "@/components/publik/peta-detail-publik";
import { PrioritasBadge, StatusBadge } from "@/components/ui/badge";
import { SalinKode } from "@/components/ui/salin-kode";
import { cn } from "@/lib/cn";
import { TimelineAduan, type LangkahTimelineAduan, type PeranTimeline } from "@/components/ui/timeline-aduan";
import type { LokasiPeta } from "@/server/dal/admin-kelola";
import { itemPendukungAduan, titikPendukungAduan, type PendukungMilik, type SumberPendukung } from "./item-pendukung";
import {
  BarisDetail,
  KartuDetail,
  KartuFotoAduan,
  KartuPendukung,
  KartuRincianLaporan,
  TataDetail,
  URUT,
  waktuWib,
} from "./kartu-detail";

/** Halaman satu laporan pendukung untuk semua peran; susunannya mengikuti `DetailAduanUmum`. */
export function DetailPendukungUmum({
  peran,
  urlInduk,
  detail: d,
  nomor,
  timeline,
  timelineRinci = false,
  lokasiPenting,
  milik,
  catatan,
}: {
  peran: PeranTimeline;
  /** URL detail aduan utamanya untuk peran ini. */
  urlInduk: string;
  detail: SumberPendukung;
  /** Urutan laporan pendukung, mulai 1; pemanggil memastikan laporannya ada. */
  nomor: number;
  timeline: LangkahTimelineAduan[];
  timelineRinci?: boolean;
  lokasiPenting: LokasiPeta[];
  /** Kode dan kepemilikan tiap laporan pendukung; hanya untuk pelapor aduan ini dan peran internal. */
  milik?: PendukungMilik[];
  /** Pesan khusus peran di bawah kepala halaman. */
  catatan?: React.ReactNode;
}) {
  const p = d.pendukung[nomor - 1];
  const tambahan = milik?.[nomor - 1];
  const jenis = rapikanJenisPetugas(p.jenisKerusakan ?? d.jenisKerusakan);
  const kategori = p.kategoriNama ?? d.kategoriNama;
  const alamat = p.alamat ?? d.alamat ?? "Alamat belum terisi";
  const umum = peran === "publik" || peran === "warga";
  const lainnya = itemPendukungAduan(d, urlInduk, milik).filter((_, i) => i !== nomor - 1);

  const lencana = (
    <>
      <StatusBadge status={d.status} publik={peran === "publik"} />
      <span className="inline-flex h-6 items-center rounded-full border border-border bg-subtle px-2.5 text-[12px] font-semibold tabular-nums text-fg-muted-strong">
        Laporan pendukung {nomor} dari {d.pendukung.length}
      </span>
      {tambahan?.milikSaya && (
        <span className="inline-flex h-6 items-center rounded-full border border-selection-border bg-selection-bg px-2.5 text-[12px] font-semibold text-brand">
          Laporan Anda
        </span>
      )}
    </>
  );

  return (
    <div className={cn("space-y-6 text-fg", umum ? "wadah py-7 sm:py-9" : peran === "petugas" && "px-4 py-4 lg:p-0")}>
      {umum ? (
        <header className="min-w-0 space-y-1.5">
          <TombolKembali cadangan={urlInduk} labelCadangan={`Kembali ke aduan ${d.kode}`} />
          <JudulAduan
            as="h1"
            className="pt-1"
            kategori={kategori}
            jenis={jenis}
            kelasJudul="text-[26px] tracking-tight leading-tight sm:text-[32px]"
          />
          <p className="text-sm text-fg-muted-strong sm:text-base">{alamat}</p>
          <div className="flex flex-wrap items-center gap-2 pt-1.5">{lencana}</div>
        </header>
      ) : (
        // Panel admin, OPD, petugas: kepala yang sama dengan halaman detail aduannya.
        // Di HP petugas tautan kembali disembunyikan karena sudah ada di app bar.
        <div className={cn(peran === "petugas" && "max-lg:[&>header>a]:hidden")}>
          <KepalaHalaman
            kembali={{ href: urlInduk, label: `Aduan ${d.kode}` }}
            judul={`${tambahan?.kode ?? `Pendukung ${nomor}`} · ${jenis ?? kategori}`}
            deskripsi={alamat}
            aksi={lencana}
          />
        </div>
      )}

      {catatan}

      <TataDetail
        kiri={
          <>
            <KartuFotoAduan sebelum={{ url: p.fotoUrl, ket: `Dilaporkan ${waktuWib(p.dibuatPada)}` }} />
            <KartuRincianLaporan
              kategori={kategori}
              jenis={jenis}
              keparahan={p.keparahan}
              deskripsi={p.deskripsi}
              dariAi={p.dianalisisAi}
              fotoRelevan={p.fotoRelevan}
            />
            <PetaDetailLokasi
              className={URUT.lain}
              kode={tambahan?.kode ?? d.kode}
              alamat={alamat}
              lat={p.titik.lat}
              lng={p.titik.lng}
              titikUtama={d.titik}
              titikPendukung={titikPendukungAduan(d, nomor)}
              lokasiPenting={lokasiPenting}
            />
          </>
        }
        kanan={
          <>
            <KartuDetail
              ikon={FileText}
              judul="Rincian pendukung"
              className={URUT.rincianAduan}
              kanan={tambahan && <SalinKode kode={tambahan.kode} />}
            >
              <dl className="-my-2.5 divide-y divide-border text-[14px]">
                <BarisDetail label="Digabung ke">
                  <Link href={urlInduk} className="tabular-nums text-brand hover:underline">
                    {d.kode}
                  </Link>
                </BarisDetail>
                <BarisDetail label="Jarak dari titik aduan">{p.jarakM} m</BarisDetail>
                <BarisDetail label="Dinas penanggung jawab">
                  {d.opd?.nama ?? <span className="font-medium text-fg-muted">Belum ditentukan</span>}
                </BarisDetail>
                <BarisDetail label="Pelapor">
                  {tambahan?.milikSaya ? "Anda" : <span className="font-medium text-fg-muted">Identitas disamarkan</span>}
                </BarisDetail>
                <BarisDetail label="Dilaporkan">
                  <span className="tabular-nums">{waktuWib(p.dibuatPada)}</span>
                </BarisDetail>
              </dl>
            </KartuDetail>
            <KartuDetail
              ikon={Layers}
              judul="Aduan utama"
              className={URUT.aksi}
              ket="Laporan ini ditangani bersama aduan utamanya, jadi status dan prioritasnya sama."
            >
              <div className="flex items-center gap-3.5">
                {d.fotoSebelumUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={d.fotoSebelumUrl}
                    alt={`Foto aduan ${d.kode}`}
                    className="h-[72px] w-24 shrink-0 rounded-control border border-border object-cover"
                  />
                )}
                <div className="min-w-0 space-y-1">
                  <p className="text-[14px] font-semibold tabular-nums text-fg">{d.kode}</p>
                  <p className="text-[12.5px] text-fg-muted">{d.jumlahPelapor} warga melapor</p>
                  <PrioritasBadge skor={d.skorPrioritas} awalan />
                </div>
              </div>
              <Link
                href={urlInduk}
                className="mt-4 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-control border border-border bg-card px-4 text-sm font-semibold text-brand transition-colors hover:border-selection-border hover:bg-subtle"
              >
                Lihat aduan utama
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </KartuDetail>
            <KartuDetail ikon={History} judul="Timeline aduan" className={URUT.timeline}>
              <TimelineAduan peran={peran} tanpaPelaku={!timelineRinci} langkah={timeline} />
            </KartuDetail>
            <KartuPendukung className={URUT.lain} judul="Pendukung lainnya" item={lainnya} />
          </>
        }
      />
    </div>
  );
}
