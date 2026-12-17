"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  ChevronRight,
  Clock,
  Inbox,
  MapPin,
  RotateCcw,
  Star,
  Wrench,
} from "lucide-react";
import { Thumbnail } from "@/components/admin/thumbnail";
import { AngkaNaik, formatJenisKerusakan } from "@/components/opd/halaman-opd";
import { PetaMiniOpd, type TitikMiniOpd } from "@/components/opd/peta-mini-opd";
import { EmptyState, LencanaOpd } from "@/components/ui";
import { BannerPasangPwa } from "@/components/pwa/banner-pasang-pwa";
import { cn } from "@/lib/cn";
import type { RingkasanBerandaPetugas, TugasPetugas } from "@/server/dal/petugas";
import type { InfoTampilanPetugas, KinerjaPetugasBulan } from "@/server/dal/petugas-tampilan";
import {
  BadgeStatusPetugas,
  KartuUnggahLewatHp,
  LoncengHp,
  PilPrioritasPetugas,
  TeksSisaHariPetugas,
  gabungAlamatKecamatan,
  namaDepan,
} from "./halaman-petugas";
import { JudulAduan } from "@/components/publik/judul-aduan";

export function BerandaPetugasClient({
  sapaan,
  nama,
  opd,
  wilayahNama,
  ringkasan,
  kinerja,
  semuaAktif,
  infoAduan,
}: {
  sapaan: string;
  nama: string;
  opd: { nama: string; singkatan: string };
  wilayahNama: string | null;
  ringkasan: RingkasanBerandaPetugas;
  kinerja: KinerjaPetugasBulan;
  semuaAktif: TugasPetugas[];
  infoAduan: Record<string, InfoTampilanPetugas>;
}) {
  const router = useRouter();
  const sapaanJudul = `${sapaan}, ${namaDepan(nama)}`;
  // Nomor di peta = nomor di daftar "Kerjakan dulu"; tugas lain tampil sebagai titik tanpa nomor.
  const titikPeta: TitikMiniOpd[] = semuaAktif.slice(0, 10).map((t) => {
    const i = ringkasan.kerjakanDulu.findIndex((k) => k.id === t.id);
    return { id: t.id, lat: t.titik.lat, lng: t.titik.lng, skor: t.skorPrioritas, ...(i >= 0 ? { urutan: i + 1 } : {}) };
  });

  return (
    <div>
      {/* ═══════════════════ HEADER HP (M01 Beranda HP) ═══════════════════ */}
      <section className="rounded-b-[24px] bg-brand px-4 pb-5 pt-4 text-fg-inverse lg:hidden">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <LencanaOpd singkatan={opd.singkatan} ukuran="md" onDark />
            <span className="truncate text-[15.5px] font-bold tracking-tight text-fg-inverse">
              ADUHAI · {opd.singkatan}
            </span>
          </div>
          <LoncengHp gelap />
        </div>

        <div className="mt-4">
          <h1 className="text-[22px] font-bold leading-snug tracking-tight text-fg-inverse">{sapaanJudul}</h1>
          <p className="mt-0.5 text-[13px] text-sidebar-dark-icon">
            Petugas lapangan {opd.singkatan}
            {wilayahNama ? ` · ${wilayahNama}` : ""}
          </p>
        </div>

        {/* 5 KPI gelap: baris atas 3 kotak, baris bawah 2 kotak sesuai M01 */}
        <div className="mt-4 grid grid-cols-3 gap-2.5">
          <Link
            href="/petugas/tugas?tab=aktif"
            className="rounded-card bg-white/[0.08] p-3 ring-1 ring-white/10 transition-colors active:bg-white/[0.14]"
          >
            <div className="flex items-center gap-1.5 text-[12px] font-medium text-sidebar-dark-text">
              <Inbox className="h-4 w-4 shrink-0 text-sidebar-dark-icon" strokeWidth={2} aria-hidden="true" />
              <span className="truncate">Tugas baru</span>
            </div>
            <p className="mt-1.5 text-[22px] font-bold leading-none tabular-nums text-fg-inverse">
              {ringkasan.baruDiterima}
            </p>
            <p className="mt-1 truncate text-[11px] text-sidebar-dark-icon">Dari operator</p>
          </Link>

          <Link
            href="/petugas/tugas?tab=aktif"
            className="rounded-card bg-white/[0.08] p-3 ring-1 ring-white/10 transition-colors active:bg-white/[0.14]"
          >
            <div className="flex items-center gap-1.5 text-[12px] font-medium text-sidebar-dark-text">
              <Wrench className="h-4 w-4 shrink-0 text-sidebar-dark-icon" strokeWidth={2} aria-hidden="true" />
              <span className="truncate">Dikerjakan</span>
            </div>
            <p className="mt-1.5 text-[22px] font-bold leading-none tabular-nums text-fg-inverse">
              {ringkasan.tugasAktif}
            </p>
            <p className="mt-1 truncate text-[11px] text-sidebar-dark-icon">
              {ringkasan.mendekatiBatas > 0 ? `${ringkasan.mendekatiBatas} dekat batas` : "Sesuai jadwal"}
            </p>
          </Link>

          <Link
            href="/petugas/tugas?tab=menunggu_cek"
            className="rounded-card bg-white/[0.08] p-3 ring-1 ring-white/10 transition-colors active:bg-white/[0.14]"
          >
            <div className="flex items-center gap-1.5 text-[12px] font-medium text-sidebar-dark-text">
              <Clock className="h-4 w-4 shrink-0 text-sidebar-dark-icon" strokeWidth={2} aria-hidden="true" />
              <span className="truncate">Hasil cek</span>
            </div>
            <p className="mt-1.5 text-[22px] font-bold leading-none tabular-nums text-fg-inverse">
              {ringkasan.menungguHasilCek}
            </p>
            <p className="mt-1 truncate text-[11px] text-sidebar-dark-icon">Sistem &amp; AI</p>
          </Link>
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-2.5">
          <Link
            href="/petugas/tindak-lanjut"
            className="rounded-card bg-white/[0.08] p-3 ring-1 ring-white/10 transition-colors active:bg-white/[0.14]"
          >
            <div className="flex items-center gap-1.5 text-[12px] font-medium text-sidebar-dark-text">
              <RotateCcw className="h-4 w-4 shrink-0 text-badge-champagne-bg" strokeWidth={2} aria-hidden="true" />
              <span className="truncate">Foto ulang</span>
            </div>
            <p
              className={cn(
                "mt-1.5 text-[22px] font-bold leading-none tabular-nums",
                ringkasan.perluTindakLanjut > 0 ? "text-badge-champagne-bg" : "text-fg-inverse",
              )}
            >
              {ringkasan.perluTindakLanjut}
            </p>
            <p className="mt-1 truncate text-[11px] text-sidebar-dark-icon">Diminta admin</p>
          </Link>

          <Link
            href="/petugas/tugas?tab=aktif"
            className="rounded-card bg-white/[0.08] p-3 ring-1 ring-white/10 transition-colors active:bg-white/[0.14]"
          >
            <div className="flex items-center gap-1.5 text-[12px] font-medium text-sidebar-dark-text">
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#FCA5A5]" strokeWidth={2} aria-hidden="true" />
              <span className="truncate">Lewat batas</span>
            </div>
            <p
              className={cn(
                "mt-1.5 text-[22px] font-bold leading-none tabular-nums",
                ringkasan.lewatBatas > 0 ? "text-[#FCA5A5]" : "text-fg-inverse",
              )}
            >
              {ringkasan.lewatBatas}
            </p>
            <p className="mt-1 truncate text-[11px] text-sidebar-dark-icon">
              {ringkasan.lewatBatas > 0 ? "Segera selesaikan" : "Tidak ada lewat"}
            </p>
          </Link>
        </div>
      </section>

      {/* ═══════════════════ HEADER & KPI DESKTOP (D01 Beranda) ═══════════════════ */}
      <div className="hidden space-y-6 lg:block">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-fg">{sapaanJudul}</h1>
          <p className="mt-1 text-[14px] text-fg-muted">
            Petugas lapangan {opd.singkatan}
            {wilayahNama ? ` · wilayah kerja Kec. ${wilayahNama}` : ` · ${opd.nama}`}
          </p>
        </div>

        <div className="grid grid-cols-5 gap-4">
          <KartuKpiDesktop
            href="/petugas/tugas?tab=aktif"
            ikon={<Inbox className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />}
            warnaIkon="bg-status-info-bg text-status-info-fg"
            judul="Tugas aktif"
            nilai={ringkasan.tugasAktif}
            keterangan={ringkasan.baruDiterima > 0 ? `${ringkasan.baruDiterima} belum dimulai` : "Semua sedang berjalan"}
          />
          <KartuKpiDesktop
            href="/petugas/tugas?tab=aktif"
            ikon={<Wrench className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />}
            warnaIkon="bg-status-dikerjakan-bg text-status-dikerjakan-fg"
            judul="Dikerjakan"
            nilai={ringkasan.dikerjakan}
            keterangan={
              ringkasan.lewatBatas > 0
                ? `${ringkasan.lewatBatas} lewat batas waktu`
                : ringkasan.mendekatiBatas > 0
                  ? `${ringkasan.mendekatiBatas} mendekati batas waktu`
                  : "Sesuai target waktu"
            }
          />
          <KartuKpiDesktop
            href="/petugas/tugas?tab=menunggu_cek"
            ikon={<Clock className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />}
            warnaIkon="bg-attention-bg text-attention-fg"
            judul="Menunggu hasil cek"
            nilai={ringkasan.menungguHasilCek}
            keterangan={
              ringkasan.menungguHasilCek > 0 ? "Sedang diperiksa sistem & AI" : "Belum ada bukti yang diperiksa"
            }
          />
          <KartuKpiDesktop
            href="/petugas/tindak-lanjut"
            ikon={<RotateCcw className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />}
            warnaIkon="bg-status-bahaya-bg text-status-bahaya-fg"
            judul="Perlu tindak lanjut"
            nilai={ringkasan.perluTindakLanjut}
            keterangan={ringkasan.perluTindakLanjut > 0 ? "Foto ulang dari admin" : "Tidak ada permintaan foto ulang"}
          />
          <KartuKpiDesktop
            href="/petugas/tugas?tab=aktif"
            ikon={<AlertTriangle className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />}
            warnaIkon="bg-status-bahaya-bg text-status-bahaya-fg"
            judul="Lewat batas waktu"
            nilai={ringkasan.lewatBatas}
            keterangan={ringkasan.lewatBatas > 0 ? "Segera selesaikan" : "Nihil lewat batas"}
          />
        </div>
      </div>

      {/* ═══════════════════ ISI UTAMA (RESPONSIF HP + DESKTOP) ═══════════════════ */}
      <div className="space-y-6 px-4 pt-5 lg:mt-6 lg:px-0 lg:pt-0">
        <BannerPasangPwa peran="petugas" />
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
          {/* Kolom kiri: Kerjakan dulu */}
          <section className="min-w-0 flex-1">
            {/* Header seksi di HP */}
            <div className="mb-2.5 flex items-center justify-between lg:hidden">
              <h2 className="text-[16px] font-bold text-fg">Kerjakan dulu</h2>
              <Link href="/petugas/tugas" className="text-[13px] font-semibold text-brand hover:underline">
                Semua
              </Link>
            </div>

            <div className="overflow-hidden rounded-card border border-border bg-card shadow-card">
              {/* Header dalam kartu di Desktop */}
              <div className="hidden items-center justify-between border-b border-border px-5 py-4 lg:flex">
                <h2 className="text-[16px] font-semibold text-fg">Kerjakan dulu</h2>
                <span className="text-[12.5px] text-fg-muted">Urut skor prioritas &amp; sisa waktu</span>
              </div>

              {ringkasan.kerjakanDulu.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    ikon={<Wrench className="h-6 w-6" strokeWidth={1.8} />}
                    judul="Belum ada tugas aktif"
                    deskripsi="Semua tugas lapangan Anda sudah selesai atau sedang menunggu hasil pemeriksaan bukti."
                  />
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {ringkasan.kerjakanDulu.map((t, urutanIdx) => {
                    const info = infoAduan[t.id];
                    const lokasi = gabungAlamatKecamatan(t.alamat, info?.kecamatanNama);
                    return (
                      <li key={t.id}>
                        <Link
                          href={`/petugas/aduan/${t.id}?dari=beranda`}
                          className="flex items-start gap-3.5 p-4 transition-colors hover:bg-subtle/70 lg:items-center lg:px-5"
                        >
                          <span className="relative shrink-0">
                            <Thumbnail url={info?.fotoUrl ?? null} ukuran="sedang" />
                            <span className="absolute -left-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-brand text-[11px] font-bold tabular-nums text-fg-inverse ring-2 ring-card">
                              {urutanIdx + 1}
                            </span>
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-col gap-1 lg:flex-row lg:items-center lg:gap-2">
                              <JudulAduan as="p" kategori={t.kategoriNama} jenis={info?.jenisKerusakan} laporanUlang={info?.laporanUlang} kelasJudul="text-[14.5px] font-semibold" />
                              <div>
                                <PilPrioritasPetugas skor={t.skorPrioritas} />
                              </div>
                            </div>
                            <p className="mt-1 truncate text-[12.5px] text-fg-muted">
                              {lokasi || t.kode}
                            </p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-2 lg:hidden">
                              <BadgeStatusPetugas status={t.status} label={t.label} />
                              <TeksSisaHariPetugas sisaHari={t.sisaHari} />
                            </div>
                          </div>
                          <div className="hidden shrink-0 items-center gap-3 lg:flex">
                            <BadgeStatusPetugas status={t.status} label={t.label} />
                            <TeksSisaHariPetugas sisaHari={t.sisaHari} />
                            <ChevronRight className="h-4 w-4 text-fg-muted" strokeWidth={2} aria-hidden="true" />
                          </div>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}

              <div className="hidden border-t border-border px-5 py-3.5 lg:block">
                <Link
                  href="/petugas/tugas"
                  className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-brand hover:underline"
                >
                  Lihat semua tugas
                  <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </section>

          {/* Kolom kanan: Perlu perhatian + Peta tugas + Unggah bukti lewat HP */}
          <div className="w-full space-y-5 lg:w-[360px] lg:shrink-0">
            {/* Perlu perhatian */}
            <section>
              <div className="mb-2.5 flex items-center justify-between lg:hidden">
                <h2 className="text-[16px] font-bold text-fg">Perlu perhatian</h2>
                <span className="text-[13px] font-bold tabular-nums text-brand">
                  {ringkasan.perluPerhatian.length}
                </span>
              </div>

              <div className="overflow-hidden rounded-card border border-border bg-card shadow-card">
                <div className="hidden items-center justify-between border-b border-border px-5 py-4 lg:flex">
                  <h2 className="text-[15.5px] font-semibold text-fg">Perlu perhatian</h2>
                  <span className="inline-flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-attention-bg px-1.5 text-[12px] font-semibold text-attention-fg ring-1 ring-inset ring-attention-border tabular-nums">
                    {ringkasan.perluPerhatian.length}
                  </span>
                </div>

                {ringkasan.perluPerhatian.length === 0 ? (
                  <p className="px-4 py-5 text-[13px] text-fg-muted lg:px-5">
                    Tidak ada tugas yang terlambat, mendekati batas waktu, atau diminta foto ulang saat ini.
                  </p>
                ) : (
                  <ul className="divide-y divide-border">
                    {ringkasan.perluPerhatian.slice(0, 5).map((p) => {
                      const info = infoAduan[p.aduanId];
                      const namaKerusakan = formatJenisKerusakan(info?.jenisKerusakan, p.kategoriNama);
                      const fotoUlang = p.jenis === "foto_ulang";
                      const judulItem = fotoUlang
                        ? `Minta foto ulang · ${namaKerusakan}`
                        : p.jenis === "lewat_batas"
                          ? `Lewat batas · ${namaKerusakan}`
                          : `Mendekati batas · ${namaKerusakan}`;
                      return (
                        <li key={`${p.jenis}-${p.aduanId}`}>
                          <Link
                            href={
                              fotoUlang
                                ? `/petugas/aduan/${p.aduanId}?dari=tindak-lanjut`
                                : `/petugas/aduan/${p.aduanId}?dari=beranda`
                            }
                            className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-subtle/70 lg:px-5"
                          >
                            <span
                              className={cn(
                                "flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]",
                                fotoUlang
                                  ? "bg-attention-bg text-attention-fg"
                                  : "bg-status-bahaya-bg text-status-bahaya-fg",
                              )}
                            >
                              {fotoUlang ? (
                                <Camera className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
                              ) : (
                                <AlertTriangle className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
                              )}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[13.5px] font-semibold text-fg">{judulItem}</p>
                              <p className="mt-0.5 truncate text-[12px] text-fg-muted">{p.keterangan}</p>
                            </div>
                            <ChevronRight className="h-4 w-4 shrink-0 text-fg-muted" strokeWidth={2} aria-hidden="true" />
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </section>

            {/* Peta tugas */}
            <section>
              <div className="mb-2.5 flex items-center justify-between lg:hidden">
                <h2 className="text-[16px] font-bold text-fg">Peta tugas</h2>
                <Link href="/petugas/peta" className="text-[13px] font-semibold text-brand hover:underline">
                  Lihat peta
                </Link>
              </div>

              <div className="overflow-hidden rounded-card border border-border bg-card p-3 shadow-card lg:p-5">
                <div className="mb-3 hidden items-center justify-between lg:flex">
                  <h2 className="text-[15.5px] font-semibold text-fg">Peta tugas</h2>
                  <Link
                    href="/petugas/peta"
                    className="inline-flex items-center gap-1 text-[13px] font-medium text-fg-muted hover:text-brand"
                  >
                    Lihat peta
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                  </Link>
                </div>

                {titikPeta.length === 0 ? (
                  <div className="flex h-40 flex-col items-center justify-center gap-1.5 rounded-[10px] bg-subtle text-center">
                    <MapPin className="h-5 w-5 text-fg-muted" strokeWidth={2} aria-hidden="true" />
                    <p className="text-[12.5px] text-fg-muted">Belum ada titik tugas aktif di peta</p>
                  </div>
                ) : (
                  <PetaMiniOpd
                    titik={titikPeta}
                    onPilih={(id) => router.push(`/petugas/aduan/${id}?dari=peta`)}
                  />
                )}
              </div>
            </section>

            {/* Kartu Desktop: Unggah bukti lewat HP */}
            <div className="hidden lg:block">
              <KartuUnggahLewatHp varian="beranda" />
            </div>
          </div>
        </div>

        {/* ═══════════════════ KINERJA SAYA BULAN INI ═══════════════════ */}
        {/* Versi HP (M01): kartu 4 kotak */}
        <section className="rounded-card border border-border bg-card p-4 shadow-card lg:hidden">
          <div className="flex items-center justify-between">
            <h2 className="text-[15.5px] font-bold text-fg">Kinerja saya bulan ini</h2>
            <Link href="/petugas/riwayat" className="text-[13px] font-semibold text-brand hover:underline">
              Lihat
            </Link>
          </div>
          <div className="mt-3 grid grid-cols-4 gap-2">
            <div className="rounded-[10px] bg-subtle p-2.5">
              <p className="text-[17px] font-bold leading-tight tabular-nums text-fg">{kinerja.selesai}</p>
              <p className="mt-0.5 text-[11px] leading-snug text-fg-muted">selesai</p>
            </div>
            <div className="rounded-[10px] bg-subtle p-2.5">
              <p className="text-[17px] font-bold leading-tight tabular-nums text-fg">
                {kinerja.persenLolosPertama === null ? "—" : `${kinerja.persenLolosPertama}%`}
              </p>
              <p className="mt-0.5 text-[11px] leading-snug text-fg-muted">lolos pertama</p>
            </div>
            <div className="rounded-[10px] bg-subtle p-2.5">
              <p className="inline-flex items-center gap-0.5 text-[17px] font-bold leading-tight tabular-nums text-fg">
                {kinerja.kepuasan === null ? (
                  "—"
                ) : (
                  <>
                    <Star className="h-3.5 w-3.5 fill-current text-fg" strokeWidth={2} aria-hidden="true" />
                    {kinerja.kepuasan.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
                  </>
                )}
              </p>
              <p className="mt-0.5 text-[11px] leading-snug text-fg-muted">kepuasan</p>
            </div>
            <div className="rounded-[10px] bg-subtle p-2.5">
              <p
                className={cn(
                  "text-[17px] font-bold leading-tight tabular-nums",
                  kinerja.laporanUlang > 0 ? "text-status-bahaya-fg" : "text-fg",
                )}
              >
                {kinerja.laporanUlang}
              </p>
              <p className="mt-0.5 text-[11px] leading-snug text-fg-muted">laporan ulang</p>
            </div>
          </div>
        </section>

        {/* Versi Desktop (D01): strip horizontal bawah */}
        <section className="hidden items-center justify-between gap-6 rounded-card border border-border bg-card px-6 py-4 shadow-card lg:flex">
          <div className="grid flex-1 grid-cols-4 gap-6">
            <div>
              <p className="text-[12px] text-fg-muted">Selesai bulan ini</p>
              <p className="mt-0.5 text-[18px] font-bold tabular-nums text-fg">{kinerja.selesai} tugas</p>
            </div>
            <div>
              <p className="text-[12px] text-fg-muted">Lolos verifikasi pertama</p>
              <p className="mt-0.5 text-[18px] font-bold tabular-nums text-fg">
                {kinerja.persenLolosPertama === null ? "—" : `${kinerja.persenLolosPertama}%`}
              </p>
            </div>
            <div>
              <p className="text-[12px] text-fg-muted">Kepuasan warga</p>
              <p className="mt-0.5 inline-flex items-center gap-1 text-[18px] font-bold tabular-nums text-fg">
                {kinerja.kepuasan === null ? (
                  "—"
                ) : (
                  <>
                    ★ {kinerja.kepuasan.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
                  </>
                )}
              </p>
            </div>
            <div>
              <p className="text-[12px] text-fg-muted">Laporan ulang</p>
              <p
                className={cn(
                  "mt-0.5 text-[18px] font-bold tabular-nums",
                  kinerja.laporanUlang > 0 ? "text-status-bahaya-fg" : "text-fg",
                )}
              >
                {kinerja.laporanUlang} laporan
              </p>
            </div>
          </div>
          <Link
            href="/petugas/riwayat"
            className="inline-flex h-10 shrink-0 items-center justify-center rounded-control border border-border bg-card px-4 text-[13.5px] font-semibold text-fg transition-colors hover:border-border-control hover:bg-subtle"
          >
            Lihat Riwayat Pekerjaan
          </Link>
        </section>
      </div>
    </div>
  );
}

function KartuKpiDesktop({
  href,
  ikon,
  warnaIkon,
  judul,
  nilai,
  keterangan,
}: {
  href: string;
  ikon: React.ReactNode;
  warnaIkon: string;
  judul: string;
  nilai: number;
  keterangan: string;
}) {
  return (
    <Link
      href={href}
      className="group flex flex-col justify-between rounded-card border border-border bg-card p-5 shadow-card transition-[border-color,transform] duration-[var(--duration-cepat)] hover:-translate-y-0.5 hover:border-border-control"
    >
      <div className="flex items-center gap-2.5">
        <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-control", warnaIkon)}>
          {ikon}
        </span>
        <span className="truncate text-[13px] font-medium text-fg-muted-strong">{judul}</span>
      </div>
      <p className="mt-3 text-[28px] font-bold leading-none tracking-tight text-fg tabular-nums">
        <AngkaNaik nilai={nilai} />
      </p>
      <p className="mt-2 truncate text-[12px] text-fg-muted">{keterangan}</p>
    </Link>
  );
}
