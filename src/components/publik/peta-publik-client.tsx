"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Lock, MapPin, Search, Users } from "lucide-react";
import { STATUS_ADUAN, type StatusAduan } from "@/domain/status";
import { cn } from "@/lib/cn";
import { Badge, EmptyState, Select } from "@/components/ui";
import type { TitikPeta } from "@/server/dal/publik";
import { FotoPublikKartu } from "./foto-publik-kartu";
import { BadgeTingkatPrioritas, StatusBadgePublik } from "./label-publik";
import { PetaPublikMap } from "./peta-publik-map";

export type ItemPetaPublik = TitikPeta & {
  fotoUrl: string | null;
  deskripsi: string | null;
};

const LABEL_FILTER_STATUS: Partial<Record<StatusAduan, string>> = {
  menunggu_verifikasi: "Belum Terverifikasi",
  didisposisikan: "Didisposisikan",
  dikerjakan: "Dalam Pengerjaan",
  menunggu_cek_bukti: "Menunggu Hasil Cek",
  perlu_tinjau_bukti: "Bukti Perlu Ditinjau",
  foto_ulang: "Foto Ulang",
  selesai: "Selesai",
  selesai_terverifikasi: "Selesai Terverifikasi",
  dibuka_kembali: "Dibuka Kembali",
};

const OPSI_STATUS_UTAMA: StatusAduan[] = [
  "menunggu_verifikasi",
  "didisposisikan",
  "dikerjakan",
  "selesai",
  "selesai_terverifikasi",
];

const HALAMAN_UKURAN = 12;

export function PetaPublikClient({
  items,
  gagalMuat = false,
  kodeAwal,
  statusAwal,
}: {
  items: ItemPetaPublik[];
  gagalMuat?: boolean;
  kodeAwal?: string;
  statusAwal?: string;
}) {
  const [filterStatus, setFilterStatus] = React.useState<string>(
    statusAwal && statusAwal !== "ditolak" ? statusAwal : "semua",
  );
  const [filterKategori, setFilterKategori] = React.useState<string>("semua");
  const [kataKunci, setKataKunci] = React.useState<string>("");
  const [dipilihKodeManual, setDipilihKodeManual] = React.useState<string | null>(() => {
    if (kodeAwal) {
      const cocok = items.find((i) => i.kode.toLowerCase() === kodeAwal.toLowerCase());
      if (cocok) return cocok.kode;
    }
    return items[0]?.kode ?? null;
  });
  const [batasDaftar, setBatasDaftar] = React.useState<number>(HALAMAN_UKURAN);

  const opsiStatus = React.useMemo(() => {
    const statusAda = new Set(items.map((i) => i.status));
    const tambahan = STATUS_ADUAN.filter(
      (s) =>
        s !== "ditolak" &&
        !OPSI_STATUS_UTAMA.includes(s) &&
        statusAda.has(s),
    );
    return [
      { value: "semua", label: "Semua Status" },
      ...[...OPSI_STATUS_UTAMA, ...tambahan].map((s) => ({
        value: s,
        label: LABEL_FILTER_STATUS[s] ?? s,
      })),
    ];
  }, [items]);

  const opsiKategori = React.useMemo(() => {
    const namaUnik = Array.from(new Set(items.map((i) => i.kategoriNama))).sort((a, b) =>
      a.localeCompare(b, "id"),
    );
    return [
      { value: "semua", label: "Semua Kategori" },
      ...namaUnik.map((nama) => ({ value: nama, label: nama })),
    ];
  }, [items]);

  const tersaring = React.useMemo(() => {
    const k = kataKunci.trim().toLowerCase();
    return items.filter((item) => {
      if (filterStatus !== "semua" && item.status !== filterStatus) return false;
      if (filterKategori !== "semua" && item.kategoriNama !== filterKategori) return false;
      if (k) {
        const cocokKode = item.kode.toLowerCase().includes(k);
        const cocokAlamat = (item.alamat ?? "").toLowerCase().includes(k);
        const cocokKategori = item.kategoriNama.toLowerCase().includes(k);
        if (!cocokKode && !cocokAlamat && !cocokKategori) return false;
      }
      return true;
    });
  }, [filterKategori, filterStatus, items, kataKunci]);

  const terpilih = React.useMemo(() => {
    if (tersaring.length === 0) return null;
    if (dipilihKodeManual) {
      const cocok = tersaring.find((i) => i.kode === dipilihKodeManual);
      if (cocok) return cocok;
    }
    return tersaring[0];
  }, [dipilihKodeManual, tersaring]);

  const daftarTerlihat = tersaring.slice(0, batasDaftar);
  const masihAdaBerikutnya = tersaring.length > batasDaftar;

  return (
    <div className="wadah space-y-6 py-7 sm:py-9 text-fg">
      {/* Banner Akses Tamu */}
      <section
        aria-label="Informasi akses tamu"
        className="flex flex-col gap-4 rounded-card border border-oranye/45 bg-attention-bg px-4 py-4 shadow-card sm:flex-row sm:items-center sm:justify-between sm:px-6"
      >
        <div className="flex items-start gap-3.5 sm:items-center">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-white/80 text-fg ring-1 ring-black/10">
            <Lock className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
          </div>
          <div className="space-y-0.5">
            <h2 className="text-base sm:text-lg font-semibold text-fg">
              Akses Tamu (hanya baca)
            </h2>
            <p className="text-sm sm:text-[15px] text-fg/90">
              Telusuri peta dan status aduan warga. Masuk untuk membuat atau
              mendukung laporan.
            </p>
          </div>
        </div>

        <Link
          href="/masuk"
          className="inline-flex h-11 shrink-0 items-center justify-center rounded-control bg-oranye px-5 text-sm sm:text-[15px] font-semibold text-white transition-colors hover:bg-oranye-strong"
        >
          Masuk untuk Melapor
        </Link>
      </section>

      {/* Header + Filter Peta */}
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1.5">
            <h1 className="text-[28px] sm:text-[36px] font-bold tracking-tight text-fg leading-tight">
              Peta dan Aduan Publik
            </h1>
            <p className="text-sm sm:text-[17px] text-fg-muted-strong">
              Lihat lokasi kerusakan dan pantau status penanganan laporan di Kota Semarang.
            </p>
          </div>
          <Link
            href="/aduan"
            className="inline-flex h-10 shrink-0 items-center gap-1.5 self-start rounded-control border border-border bg-card px-4 text-sm font-semibold text-brand transition-colors hover:border-selection-border hover:bg-subtle sm:self-auto"
          >
            <span>Pencarian Lengkap Aduan</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <label htmlFor="peta-cari-teks" className="sr-only">
              Cari kode atau alamat di peta
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted"
                aria-hidden="true"
              />
              <input
                id="peta-cari-teks"
                type="search"
                value={kataKunci}
                onChange={(e) => {
                  setKataKunci(e.target.value);
                  setBatasDaftar(HALAMAN_UKURAN);
                }}
                placeholder="Cari kode (ADH-...) atau alamat di peta..."
                className="h-10 w-full rounded-control border border-border-control bg-card pl-9 pr-3 text-sm text-fg placeholder:text-fg-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
            </div>
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="filter-kategori-publik" className="sr-only">
              Filter Kategori
            </label>
            <Select
              id="filter-kategori-publik"
              value={filterKategori}
              onValueChange={(v) => {
                setFilterKategori(v);
                setBatasDaftar(HALAMAN_UKURAN);
              }}
              options={opsiKategori}
            />
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="filter-status-publik" className="sr-only">
              Filter Status
            </label>
            <Select
              id="filter-status-publik"
              value={filterStatus}
              onValueChange={(v) => {
                setFilterStatus(v);
                setBatasDaftar(HALAMAN_UKURAN);
              }}
              options={opsiStatus}
            />
          </div>
        </div>
      </div>

      {/* Konten Utama Peta & Detail Aduan Terpilih */}
      <section
        aria-label="Sebaran peta dan rincian aduan"
        className="rounded-large border border-border bg-card p-4 sm:p-6 shadow-card space-y-6"
      >
        {gagalMuat ? (
          <div
            role="alert"
            className="rounded-card border border-status-bahaya-fg/30 bg-status-bahaya-bg px-5 py-4 text-sm text-status-bahaya-fg"
          >
            Data peta aduan publik tidak dapat dimuat saat ini. Muat ulang
            halaman beberapa saat lagi.
          </div>
        ) : tersaring.length === 0 ? (
          <EmptyState
            ikon={<MapPin className="h-6 w-6" aria-hidden="true" />}
            judul="Belum ada aduan pada filter ini"
            deskripsi="Ubah kata kunci, kategori, atau status di atas untuk menampilkan titik aduan publik lainnya."
          />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.15fr_0.95fr] lg:items-start">
              {/* Kolom Kiri: Peta Sebaran Klaster Kerusakan */}
              <div className="overflow-hidden rounded-card border border-border bg-card shadow-2xs">
                <div className="flex items-center justify-between gap-3 bg-brand px-4 py-3 text-white">
                  <h2 className="text-sm sm:text-base font-semibold">
                    Peta Sebaran Klaster Kerusakan
                  </h2>
                  <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-medium tabular-nums">
                    {tersaring.length} lokasi
                  </span>
                </div>

                <PetaPublikMap
                  items={tersaring}
                  dipilihKode={terpilih?.kode ?? null}
                  onPilih={(kode) => setDipilihKodeManual(kode)}
                />

                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border bg-card px-4 py-3 text-xs sm:text-[13px] text-fg">
                  <span className="inline-flex items-center gap-2">
                    <span className="h-3.5 w-3.5 rounded-full bg-[#B91C1C]" aria-hidden="true" />
                    <span>Prioritas Tinggi</span>
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span className="h-3.5 w-3.5 rounded-full bg-[#D9480F]" aria-hidden="true" />
                    <span>Dalam Pengerjaan</span>
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span className="h-3.5 w-3.5 rounded-full bg-[#15803D]" aria-hidden="true" />
                    <span>Selesai Terverifikasi</span>
                  </span>
                </div>
              </div>

              {/* Kolom Kanan: Kartu Detail Aduan Terpilih */}
              {terpilih && (
                <article className="flex h-full flex-col justify-between gap-5 rounded-card border border-border bg-card p-5 shadow-2xs">
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs sm:text-[13px] font-semibold tabular-nums text-fg-muted-strong">
                          #{terpilih.kode}
                        </p>
                        <h3 className="mt-1 text-lg sm:text-xl font-bold tracking-tight text-fg">
                          {terpilih.kategoriNama}
                        </h3>
                        <p className="mt-0.5 text-sm sm:text-[15px] text-fg-muted-strong">
                          {terpilih.alamat ?? "Kota Semarang"}
                        </p>
                      </div>
                      <StatusBadgePublik
                        status={terpilih.status}
                        belumTerverifikasi={terpilih.belumTerverifikasi}
                      />
                    </div>

                    <FotoPublikKartu
                      src={terpilih.fotoUrl}
                      alt={`Foto laporan ${terpilih.kategoriNama} di ${terpilih.alamat ?? "Kota Semarang"}`}
                      pesanKosong="Foto laporan publik belum tersedia"
                    />

                    <div className="flex flex-wrap items-center gap-2">
                      <BadgeTingkatPrioritas tingkat={terpilih.tingkat} />
                      <Badge tone="netral">
                        <Users className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{terpilih.jumlahPelapor} Pelapor</span>
                      </Badge>
                      {terpilih.laporanUlang > 0 && (
                        <Badge tone="bahaya">
                          {terpilih.laporanUlang} Laporan Ulang
                        </Badge>
                      )}
                    </div>

                    <p className="text-sm sm:text-[15px] leading-relaxed text-fg">
                      {terpilih.deskripsi ??
                        `Laporan ${terpilih.kategoriNama.toLowerCase()} dari ${terpilih.jumlahPelapor} warga di ${terpilih.alamat ?? "Kota Semarang"} sedang dipantau proses penanganannya.`}
                    </p>
                  </div>

                  {/* Aksi Detail Lengkap & Ajakan Masuk */}
                  <div className="space-y-3">
                    <Link
                      href={`/aduan/${encodeURIComponent(terpilih.kode)}`}
                      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-control border border-brand bg-card px-4 text-sm font-semibold text-brand transition-colors hover:bg-brand-soft"
                    >
                      <span>Lihat Detail, Timeline &amp; Bukti</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>

                    <div className="rounded-card border border-border bg-subtle p-4 space-y-3">
                      <p className="text-xs sm:text-sm font-medium leading-relaxed text-fg">
                        Menemukan kerusakan serupa? Masuk untuk mendukung laporan
                        ini atau membuat laporan baru.
                      </p>
                      <Link
                        href="/masuk"
                        className="inline-flex h-10 w-full items-center justify-center rounded-control bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-hover"
                      >
                        Masuk untuk Dukung / Lapor
                      </Link>
                    </div>
                  </div>
                </article>
              )}
            </div>

            {/* Daftar Ringkas Titik Aduan agar Mudah Dipilih */}
            <div className="space-y-3 border-t border-border pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm sm:text-base font-semibold text-fg tabular-nums">
                  Daftar Titik Aduan ({daftarTerlihat.length} dari {tersaring.length})
                </h2>
                <span className="text-xs text-fg-muted">
                  Pilih salah satu laporan untuk melihat detail dan lokasinya di peta
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {daftarTerlihat.map((item) => {
                  const aktif = terpilih?.kode === item.kode;
                  return (
                    <button
                      key={item.kode}
                      type="button"
                      onClick={() => setDipilihKodeManual(item.kode)}
                      aria-pressed={aktif}
                      className={cn(
                        "flex cursor-pointer flex-col justify-between gap-2 rounded-card border p-3.5 text-left transition-colors",
                        aktif
                          ? "border-brand bg-selection-bg ring-1 ring-brand/20"
                          : "border-border bg-page hover:border-selection-border hover:bg-card",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold tabular-nums text-fg-muted-strong">
                          #{item.kode}
                        </span>
                        <StatusBadgePublik
                          status={item.status}
                          belumTerverifikasi={item.belumTerverifikasi}
                        />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-fg">
                          {item.kategoriNama}
                        </p>
                        <p className="mt-0.5 line-clamp-1 text-xs text-fg-muted-strong">
                          {item.alamat ?? "Kota Semarang"}
                        </p>
                      </div>
                      <div className="flex items-center justify-between text-[11.5px] text-fg-muted">
                        <span>{item.jumlahPelapor} pelapor</span>
                        <span className="font-medium text-brand">
                          Lihat titik →
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {masihAdaBerikutnya && (
                <div className="flex justify-center pt-2">
                  <button
                    type="button"
                    onClick={() => setBatasDaftar((b) => b + HALAMAN_UKURAN)}
                    className="inline-flex h-10 cursor-pointer items-center rounded-control border border-border bg-card px-5 text-sm font-semibold text-brand transition-colors hover:border-selection-border hover:bg-subtle"
                  >
                    Tampilkan {Math.min(HALAMAN_UKURAN, tersaring.length - batasDaftar)} Titik Berikutnya
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
