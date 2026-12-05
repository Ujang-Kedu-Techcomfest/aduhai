"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  ChevronRight,
  Clock,
  Inbox,
  RotateCcw,
  Star,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { Thumbnail } from "@/components/admin/thumbnail";
import type { RingkasanBerandaOperator } from "@/server/dal/beranda-opd";
import type { InfoTampilanAduan } from "@/server/dal/opd-tampilan";
import {
  AngkaNaik,
  BadgeStatusTugasOpd,
  HalamanOpd,
  IlustrasiHpBukti,
  KELAS_KARTU,
  PilPrioritasOpd,
  TeksSisaHari,
} from "./halaman-opd";
import type { TitikMiniOpd } from "./peta-mini-opd";

const PetaMiniOpd = dynamic(() => import("./peta-mini-opd").then((m) => m.PetaMiniOpd), {
  ssr: false,
  loading: () => <div className="h-[168px] w-full animate-pulse rounded-control bg-subtle" />,
});

function KartuKpi({
  href,
  label,
  nilai,
  subteks,
  ikon: Ikon,
  warnaIkon,
  aksenNilai,
}: {
  href: string;
  label: string;
  nilai: number;
  subteks: string;
  ikon: LucideIcon;
  warnaIkon: string;
  aksenNilai?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        KELAS_KARTU,
        "group flex flex-col justify-between p-4 transition-[border-color,box-shadow,transform] duration-[var(--duration-cepat)] hover:-translate-y-0.5 hover:border-border-control hover:shadow-card active:scale-[0.99]",
      )}
    >
      <div className="flex items-center gap-2.5">
        <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-control", warnaIkon)}>
          <Ikon className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
        </span>
        <span className="text-[13.5px] font-medium text-fg-muted-strong">{label}</span>
      </div>
      <p className={cn("mt-3 text-[32px] font-bold leading-none tracking-tight text-fg", aksenNilai)}>
        <AngkaNaik nilai={nilai} />
      </p>
      <p className="mt-2 text-[12.5px] text-fg-muted">{subteks}</p>
    </Link>
  );
}

/** 01 Beranda Operator OPD (Figma `Hi-fi / Operator / 01 Beranda`). */
export function BerandaOperator({
  sapaan,
  opd,
  wilayah,
  ringkasan,
  infoAduan,
  titikPeta,
}: {
  sapaan: string;
  opd: { nama: string; singkatan: string };
  wilayah: string[];
  ringkasan: RingkasanBerandaOperator;
  infoAduan: Record<string, InfoTampilanAduan>;
  titikPeta: TitikMiniOpd[];
}) {
  const router = useRouter();
  const teksWilayah =
    wilayah.length === 0
      ? "seluruh Kota Semarang"
      : wilayah.length <= 2
        ? `wilayah kerja Kec. ${wilayah.join(" & ")}`
        : `wilayah kerja Kec. ${wilayah.slice(0, 2).join(", ")} +${wilayah.length - 2} lainnya`;

  const k = ringkasan.kinerjaBulanIni;

  return (
    <HalamanOpd>
      {/* Sapaan & cakupan wilayah kerja */}
      <header>
        <h1 className="text-[24px] font-bold leading-tight tracking-tight text-fg sm:text-[28px]">
          {sapaan}, Operator {opd.singkatan}
        </h1>
        <p className="mt-1.5 text-[14px] text-fg-muted-strong sm:text-[15px]">
          {opd.nama} · {teksWilayah}
        </p>
      </header>

      {/* 5 KPI Operasional */}
      <section aria-label="Ringkasan tugas operasional" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <KartuKpi
          href="/opd/tugas-masuk"
          label="Tugas masuk"
          nilai={ringkasan.tugasMasuk}
          subteks={ringkasan.tugasMasuk > 0 ? "Perlu diterima" : "Semua sudah diterima"}
          ikon={Inbox}
          warnaIkon="bg-status-info-bg text-status-info-fg"
        />
        <KartuKpi
          href="/opd/tugas-aktif"
          label="Dikerjakan"
          nilai={ringkasan.dikerjakan}
          subteks={
            ringkasan.mendekatiBatas > 0
              ? `${ringkasan.mendekatiBatas} mendekati batas waktu`
              : "Sedang ditangani petugas"
          }
          ikon={Wrench}
          warnaIkon="bg-status-dikerjakan-bg text-status-dikerjakan-fg"
        />
        <KartuKpi
          href="/opd/tugas-aktif?tab=menunggu_cek"
          label="Menunggu hasil cek"
          nilai={ringkasan.menungguHasilCek}
          subteks="Sistem & AI memeriksa bukti"
          ikon={Clock}
          warnaIkon="bg-status-menunggu-bg text-status-menunggu-fg"
        />
        <KartuKpi
          href="/opd/tindak-lanjut"
          label="Perlu tindak lanjut"
          nilai={ringkasan.perluTindakLanjut}
          subteks="Foto ulang dari admin"
          ikon={RotateCcw}
          warnaIkon="bg-status-bahaya-bg text-status-bahaya-fg"
        />
        <KartuKpi
          href="/opd/tugas-aktif"
          label="Lewat batas waktu"
          nilai={ringkasan.lewatBatas}
          subteks={ringkasan.lewatBatas > 0 ? "Segera selesaikan" : "Tidak ada keterlambatan"}
          ikon={AlertTriangle}
          warnaIkon="bg-status-bahaya-bg text-status-bahaya-fg"
          aksenNilai={ringkasan.lewatBatas > 0 ? "text-status-bahaya-fg" : undefined}
        />
      </section>

      {/* Kolom kiri: Kerjakan dulu · Kolom kanan: Perlu perhatian, Peta tugas, Bukti dari petugas */}
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <section className={cn(KELAS_KARTU, "flex min-w-0 flex-1 flex-col")}>
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
            <h2 className="text-[16px] font-semibold text-fg">Kerjakan dulu</h2>
            <span className="text-[12.5px] text-fg-muted">Urut skor prioritas &amp; sisa waktu</span>
          </header>

          {ringkasan.kerjakanDulu.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-[14px] font-medium text-fg">Belum ada tugas yang sedang dikerjakan</p>
              <p className="mt-1 text-[13px] text-fg-muted">
                {ringkasan.tugasMasuk > 0
                  ? `Ada ${ringkasan.tugasMasuk} tugas masuk menunggu diterima & ditugaskan ke petugas.`
                  : "Tugas baru yang didisposisikan admin akan tampil di sini."}
              </p>
              {ringkasan.tugasMasuk > 0 && (
                <Link
                  href="/opd/tugas-masuk"
                  className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-control bg-brand px-4 text-[13.5px] font-semibold text-fg-inverse hover:bg-brand-hover"
                >
                  Buka Tugas Masuk
                  <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                </Link>
              )}
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {ringkasan.kerjakanDulu.map((t) => {
                const info = infoAduan[t.id];
                const judul = info?.jenisKerusakan ?? t.kategoriNama;
                const lokasi = [t.alamat, info?.kecamatanNama ? `Kec. ${info.kecamatanNama}` : null]
                  .filter(Boolean)
                  .join(", ");
                return (
                  <li key={t.id}>
                    <Link
                      href={`/opd/tugas/${t.id}`}
                      className="group flex flex-wrap items-center gap-3.5 px-5 py-3.5 transition-colors hover:bg-subtle/60 sm:flex-nowrap"
                    >
                      <Thumbnail url={info?.fotoUrl ?? null} ukuran="sedang" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-[14.5px] font-semibold text-fg group-hover:text-brand">
                            {judul}
                          </span>
                          <PilPrioritasOpd skor={t.skorPrioritas} lengkap />
                        </div>
                        <p className="mt-1 truncate text-[13px] text-fg-muted">
                          {lokasi || t.kode}
                          {t.petugasNama ? ` · petugas ${t.petugasNama}` : ""}
                        </p>
                      </div>
                      <div className="ml-auto flex shrink-0 items-center gap-3 text-[13px]">
                        <BadgeStatusTugasOpd
                          status={t.status}
                          mulaiDikerjakanPada={info?.mulaiDikerjakanPada}
                          jenisUlang={info?.jenisUlang}
                        />
                        <TeksSisaHari sisaHari={t.sisaHari} status={t.status} />
                        <ChevronRight
                          className="h-4 w-4 text-fg-muted transition-transform duration-[var(--duration-cepat)] group-hover:translate-x-0.5 group-hover:text-brand"
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}

          <footer className="border-t border-border px-5 py-3.5">
            <Link
              href="/opd/tugas-aktif"
              className="group inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-fg transition-colors hover:text-brand"
            >
              Lihat semua tugas
              <ArrowRight
                className="h-4 w-4 transition-transform duration-[var(--duration-cepat)] group-hover:translate-x-0.5"
                strokeWidth={2}
                aria-hidden="true"
              />
            </Link>
          </footer>
        </section>

        <div className="flex w-full shrink-0 flex-col gap-4 lg:w-[356px]">
          {/* Perlu perhatian */}
          <section className={cn(KELAS_KARTU, "p-5")}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[16px] font-semibold text-fg">Perlu perhatian</h2>
              <span
                className={cn(
                  "inline-flex h-6 min-w-6 items-center justify-center rounded-badge px-2 text-[12px] font-bold tabular-nums",
                  ringkasan.perluPerhatian.length > 0
                    ? "bg-attention-bg text-attention-fg ring-1 ring-inset ring-attention-border"
                    : "bg-subtle text-fg-muted",
                )}
              >
                {ringkasan.perluPerhatian.length}
              </span>
            </div>

            {ringkasan.perluPerhatian.length === 0 ? (
              <p className="mt-3 text-[13px] text-fg-muted">
                Tidak ada tugas yang mendekati batas waktu atau diminta foto ulang saat ini.
              </p>
            ) : (
              <ul className="mt-3.5 space-y-3">
                {ringkasan.perluPerhatian.slice(0, 4).map((p) => {
                  const info = infoAduan[p.aduanId];
                  const nama = info?.jenisKerusakan ?? p.kategoriNama;
                  const fotoUlang = p.jenis === "foto_ulang";
                  const href = fotoUlang ? "/opd/tindak-lanjut" : `/opd/tugas/${p.aduanId}`;
                  return (
                    <li key={`${p.jenis}-${p.aduanId}`}>
                      <Link
                        href={href}
                        className="group flex items-start gap-3 rounded-control p-1.5 -mx-1.5 transition-colors hover:bg-subtle"
                      >
                        <span
                          className={cn(
                            "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-control",
                            fotoUlang
                              ? "bg-status-menunggu-bg text-status-menunggu-fg"
                              : "bg-status-bahaya-bg text-status-bahaya-fg",
                          )}
                        >
                          {fotoUlang ? (
                            <Camera className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                          ) : (
                            <RotateCcw className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13.5px] font-semibold text-fg group-hover:text-brand">
                            {fotoUlang ? "Minta foto ulang" : "Mendekati batas"} · {nama}
                          </span>
                          <span className="mt-0.5 block line-clamp-1 text-[12.5px] text-fg-muted">
                            {fotoUlang ? `Admin: ${p.keterangan}` : p.keterangan}
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Peta tugas */}
          <section className={cn(KELAS_KARTU, "p-5")}>
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-[16px] font-semibold text-fg">Peta tugas</h2>
              <Link
                href="/opd/peta"
                className="group inline-flex items-center gap-1 text-[13px] font-medium text-fg-muted-strong transition-colors hover:text-brand"
              >
                Lihat peta
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform duration-[var(--duration-cepat)] group-hover:translate-x-0.5"
                  strokeWidth={2}
                  aria-hidden="true"
                />
              </Link>
            </div>
            <PetaMiniOpd titik={titikPeta} onPilih={(id) => router.push(`/opd/tugas/${id}`)} />
          </section>

          {/* Bukti dari petugas */}
          <section className={cn(KELAS_KARTU, "flex items-center gap-3.5 p-5")}>
            <IlustrasiHpBukti />
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold text-fg">Bukti dari petugas</h2>
              <p className="mt-1 text-[12.5px] leading-relaxed text-fg-muted-strong">
                Petugas lapangan mengambil foto bukti dari aplikasi ADUHAI di HP masing-masing. Hasil pemeriksaannya muncul di sini.
              </p>
            </div>
          </section>
        </div>
      </div>

      {/* Pita ringkasan kinerja bulan ini */}
      <section
        aria-label="Kinerja bulan ini"
        className={cn(
          KELAS_KARTU,
          "flex flex-wrap items-center justify-between gap-6 px-6 py-4",
        )}
      >
        <dl className="grid flex-1 grid-cols-2 gap-6 sm:grid-cols-4">
          <div>
            <dt className="text-[12.5px] text-fg-muted">Selesai bulan ini</dt>
            <dd className="mt-0.5 text-[20px] font-bold tabular-nums text-fg">{k.selesai} aduan</dd>
          </div>
          <div>
            <dt className="text-[12.5px] text-fg-muted">Lolos verifikasi pertama</dt>
            <dd className="mt-0.5 text-[20px] font-bold tabular-nums text-fg">
              {k.lolosPertama === null ? "–" : `${k.lolosPertama}%`}
            </dd>
          </div>
          <div>
            <dt className="text-[12.5px] text-fg-muted">Kepuasan warga</dt>
            <dd className="mt-0.5 inline-flex items-center gap-1.5 text-[20px] font-bold tabular-nums text-fg">
              {k.kepuasan === null ? (
                "–"
              ) : (
                <>
                  <Star className="h-4 w-4 fill-fg text-fg" aria-hidden="true" />
                  {k.kepuasan.toLocaleString("id-ID")}
                </>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-[12.5px] text-fg-muted">Laporan ulang</dt>
            <dd className="mt-0.5 text-[20px] font-bold tabular-nums text-fg">{k.laporanUlang} laporan</dd>
          </div>
        </dl>
        <Link
          href="/opd/kinerja"
          className="group inline-flex items-center gap-1.5 text-[14px] font-semibold text-fg transition-colors hover:text-brand"
        >
          Lihat Kinerja OPD
          <ArrowRight
            className="h-4 w-4 transition-transform duration-[var(--duration-cepat)] group-hover:translate-x-0.5"
            strokeWidth={2}
            aria-hidden="true"
          />
        </Link>
      </section>
    </HalamanOpd>
  );
}
