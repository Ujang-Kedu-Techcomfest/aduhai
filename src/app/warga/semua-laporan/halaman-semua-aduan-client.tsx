"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Search,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  RotateCcw,
} from "lucide-react";
// Impor langsung (bukan barrel): barrel ikut memuat HeroBeranda → komponen server yang membaca DB.
import { KartuAduan } from "@/components/warga/kartu-aduan";
import type { StatusAduan } from "@/domain/status";

export interface ItemSemuaAduan {
  kode: string;
  kategori: string;
  status: StatusAduan;
  dibuatPadaIso: string;
  alamat: string | null;
  deskripsi?: string;
}

export function HalamanSemuaAduanClient({
  daftarAduan,
  kataAwal = "",
}: {
  daftarAduan: ItemSemuaAduan[];
  /** Kata kunci awal dari `?q=` (mis. dari kartu lacak di beranda). */
  kataAwal?: string;
}) {
  const [kataKunci, setKataKunci] = React.useState(kataAwal);
  const [statusFilter, setStatusFilter] = React.useState("semua");
  const [kategoriFilter, setKategoriFilter] = React.useState("semua");

  const [halamanSekarang, setHalamanSekarang] = React.useState(1);
  const [jumlahPerHalaman, setJumlahPerHalaman] = React.useState(12);

  const aduanTerfilter = React.useMemo(() => {
    return daftarAduan.filter((item) => {
      const q = kataKunci.trim().toLowerCase();
      const cocokKataKunci =
        !q ||
        item.kode.toLowerCase().includes(q) ||
        (item.deskripsi ?? "").toLowerCase().includes(q) ||
        (item.alamat ?? "").toLowerCase().includes(q) ||
        item.kategori.toLowerCase().includes(q);

      const cocokStatus =
        statusFilter === "semua" || item.status === statusFilter;

      const cocokKategori =
        kategoriFilter === "semua" ||
        item.kategori.toLowerCase().includes(kategoriFilter.toLowerCase());

      return cocokKataKunci && cocokStatus && cocokKategori;
    });
  }, [daftarAduan, kataKunci, statusFilter, kategoriFilter]);

  const totalItem = aduanTerfilter.length;
  const totalHalaman = Math.max(1, Math.ceil(totalItem / jumlahPerHalaman));
  const halamanAktif = Math.min(halamanSekarang, totalHalaman);
  const indeksAwal = (halamanAktif - 1) * jumlahPerHalaman;
  const indeksAkhir = Math.min(indeksAwal + jumlahPerHalaman, totalItem);
  const dataHalaman = aduanTerfilter.slice(indeksAwal, indeksAkhir);

  const keHalaman = (halaman: number) => {
    const target = Math.max(1, Math.min(halaman, totalHalaman));
    setHalamanSekarang(target);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const adaFilterAktif =
    kataKunci.trim() !== "" ||
    statusFilter !== "semua" ||
    kategoriFilter !== "semua";

  const resetFilter = () => {
    setKataKunci("");
    setStatusFilter("semua");
    setKategoriFilter("semua");
    setHalamanSekarang(1);
  };

  return (
    <div className="min-h-screen bg-page text-fg">
      {/* Header Banner selaras dengan HeroBeranda (Twilight Indigo #0F2C59 + lengkung bawah) */}
      <div className="relative isolate overflow-hidden bg-brand pb-14 pt-7 text-fg-inverse sm:pb-16 sm:pt-9">
        <svg
          aria-hidden="true"
          className="absolute inset-x-0 -bottom-px -z-10 h-10 w-full text-page sm:h-12"
          viewBox="0 0 1440 96"
          preserveAspectRatio="none"
          fill="currentColor"
        >
          <path d="M0 64C240 96 480 24 760 40C1040 56 1240 88 1440 56V96H0Z" />
        </svg>

        <div className="wadah">
          <div className="mb-4">
            <Link
              href="/warga"
              className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-white/85 transition-colors hover:text-white hover:underline"
            >
              <ArrowLeft className="h-4 w-4 text-[#CA8A04]" aria-hidden="true" />
              <span>Kembali ke Beranda</span>
            </Link>
          </div>

          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <h1 className="text-2xl font-bold leading-tight tracking-tight text-fg-inverse sm:text-3xl lg:text-[34px]">
                Semua Aduan <span className="text-[#CA8A04]">Warga</span>
              </h1>
              <p className="mt-1.5 max-w-2xl text-[15px] font-normal leading-relaxed text-white/80">
                Pantau seluruh laporan kerusakan infrastruktur yang masuk, diverifikasi, dan dikerjakan oleh instansi terkait di Kota Semarang.
              </p>
            </div>

            <p className="self-start text-xs font-medium text-white/80 tabular-nums sm:text-sm md:self-auto">
              Halaman {halamanAktif} dari {totalHalaman} · {totalItem} aduan
            </p>
          </div>
        </div>
      </div>

      {/* Konten Halaman */}
      <div className="wadah pt-6 sm:pt-8">
        {/* Filter Bar & Opsi Per Halaman */}
        <div className="mb-7 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-12">
            {/* Search Input */}
            <div className="relative flex items-center rounded-card border border-border bg-card px-3.5 py-2.5 shadow-2xs transition-all focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/15 sm:col-span-6">
              <Search className="mr-2.5 h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />
              <input
                type="text"
                value={kataKunci}
                onChange={(e) => {
                  setKataKunci(e.target.value);
                  setHalamanSekarang(1);
                }}
                placeholder="Cari kode aduan (ADH-...), alamat, atau kata kunci..."
                className="w-full bg-transparent text-sm text-fg placeholder:text-fg-muted focus:outline-none"
              />
            </div>

            {/* Dropdown Status */}
            <div className="relative flex items-center rounded-card border border-border bg-card px-3.5 py-2.5 shadow-2xs transition-all focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/15 sm:col-span-3">
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setHalamanSekarang(1);
                }}
                aria-label="Filter Status Aduan"
                className="w-full cursor-pointer appearance-none bg-transparent pr-6 text-sm font-medium text-fg focus:outline-none"
              >
                <option value="semua">Semua Status</option>
                <option value="menunggu_verifikasi">Menunggu Verifikasi</option>
                <option value="didisposisikan">Didisposisikan</option>
                <option value="dikerjakan">Dalam Pengerjaan</option>
                <option value="menunggu_cek_bukti">Menunggu Hasil Cek</option>
                <option value="perlu_tinjau_bukti">Bukti Perlu Ditinjau</option>
                <option value="selesai">Selesai</option>
                <option value="selesai_terverifikasi">Selesai Terverifikasi</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-fg-muted" aria-hidden="true" />
            </div>

            {/* Dropdown Kategori */}
            <div className="relative flex items-center rounded-card border border-border bg-card px-3.5 py-2.5 shadow-2xs transition-all focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/15 sm:col-span-3">
              <select
                value={kategoriFilter}
                onChange={(e) => {
                  setKategoriFilter(e.target.value);
                  setHalamanSekarang(1);
                }}
                aria-label="Filter Kategori Infrastruktur"
                className="w-full cursor-pointer appearance-none bg-transparent pr-6 text-sm font-medium text-fg focus:outline-none"
              >
                <option value="semua">Semua Kategori</option>
                <option value="jalan">Jalan &amp; Jembatan</option>
                <option value="drainase">Drainase &amp; Saluran</option>
                <option value="trotoar">Trotoar</option>
                <option value="lampu">Lampu Penerangan</option>
                <option value="rambu">Rambu &amp; Marka</option>
                <option value="pohon">Pohon &amp; Taman</option>
                <option value="halte">Halte</option>
                <option value="bermain">Taman Bermain</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-fg-muted" aria-hidden="true" />
            </div>
          </div>

          {/* Pengaturan Jumlah Per Halaman & Tombol Reset */}
          <div className="flex shrink-0 items-center justify-end gap-2.5">
            {adaFilterAktif && (
              <button
                type="button"
                onClick={resetFilter}
                className="inline-flex items-center gap-1.5 rounded-control border border-[#B45309]/30 bg-[#B45309]/10 px-3 py-2 text-xs font-semibold text-[#B45309] transition-colors hover:bg-[#B45309] hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset</span>
              </button>
            )}
            <span className="whitespace-nowrap text-xs font-medium text-fg-muted">
              Per halaman:
            </span>
            <div className="relative flex items-center rounded-card border border-border bg-card px-3 py-2 shadow-2xs focus-within:border-brand">
              <select
                value={jumlahPerHalaman}
                onChange={(e) => {
                  setJumlahPerHalaman(Number(e.target.value));
                  setHalamanSekarang(1);
                }}
                aria-label="Pilih jumlah laporan per halaman"
                className="cursor-pointer appearance-none bg-transparent pr-6 text-xs font-semibold text-brand focus:outline-none"
              >
                <option value={12}>12 Laporan</option>
                <option value={18}>18 Laporan</option>
                <option value={24}>24 Laporan</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-[#B45309]" aria-hidden="true" />
            </div>
          </div>
        </div>

        {/* Grid Kartu Aduan terpadu (sama persis dengan gaya KartuAduan Beranda + tautan detail) */}
        {dataHalaman.length > 0 ? (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {dataHalaman.map((item) => (
                <KartuAduan
                  key={item.kode}
                  kode={item.kode}
                  kategori={item.kategori}
                  status={item.status}
                  dibuatPada={new Date(item.dibuatPadaIso)}
                  alamat={item.alamat}
                  deskripsi={item.deskripsi}
                  href={`/warga/aduan/${encodeURIComponent(item.kode)}?dari=semua`}
                />
              ))}
            </div>

            {/* Pagination Controls */}
            <div className="mt-10 mb-4 flex flex-col items-center justify-between gap-4 rounded-card border border-border bg-card p-4 shadow-2xs sm:flex-row">
              <div className="text-xs font-medium text-fg-muted-strong">
                Menampilkan <strong className="text-brand">{indeksAwal + 1}</strong>–
                <strong className="text-brand">{indeksAkhir}</strong> dari{" "}
                <strong className="text-[#B45309]">{totalItem}</strong> laporan
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => keHalaman(1)}
                  disabled={halamanAktif === 1}
                  aria-label="Halaman Pertama"
                  className="flex h-8 w-8 items-center justify-center rounded-control border border-border bg-card text-fg transition-colors hover:border-brand/40 hover:bg-subtle disabled:pointer-events-none disabled:opacity-40"
                >
                  <ChevronsLeft className="h-4 w-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => keHalaman(halamanAktif - 1)}
                  disabled={halamanAktif === 1}
                  aria-label="Halaman Sebelumnya"
                  className="flex h-8 w-8 items-center justify-center rounded-control border border-border bg-card text-fg transition-colors hover:border-brand/40 hover:bg-subtle disabled:pointer-events-none disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>

                {Array.from({ length: totalHalaman }, (_, i) => i + 1)
                  .filter((p) => {
                    return (
                      p === 1 ||
                      p === totalHalaman ||
                      Math.abs(p - halamanAktif) <= 1
                    );
                  })
                  .map((p, idx, arr) => {
                    const elemenSebelumnya = arr[idx - 1];
                    const adaTitik = elemenSebelumnya && p - elemenSebelumnya > 1;

                    return (
                      <React.Fragment key={p}>
                        {adaTitik && (
                          <span className="select-none px-1 text-xs text-fg-muted">
                            ...
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => keHalaman(p)}
                          aria-current={p === halamanAktif ? "page" : undefined}
                          className={`flex h-8 min-w-8 items-center justify-center rounded-control px-2 text-xs font-semibold transition-colors ${p === halamanAktif
                            ? "border-b-2 border-[#CA8A04] bg-brand text-fg-inverse"
                            : "border border-border bg-card text-fg hover:border-brand/40 hover:bg-subtle"
                            }`}
                        >
                          {p}
                        </button>
                      </React.Fragment>
                    );
                  })}

                <button
                  type="button"
                  onClick={() => keHalaman(halamanAktif + 1)}
                  disabled={halamanAktif === totalHalaman}
                  aria-label="Halaman Selanjutnya"
                  className="flex h-8 w-8 items-center justify-center rounded-control border border-border bg-card text-fg transition-colors hover:border-brand/40 hover:bg-subtle disabled:pointer-events-none disabled:opacity-40"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => keHalaman(totalHalaman)}
                  disabled={halamanAktif === totalHalaman}
                  aria-label="Halaman Terakhir"
                  className="flex h-8 w-8 items-center justify-center rounded-control border border-border bg-card text-fg transition-colors hover:border-brand/40 hover:bg-subtle disabled:pointer-events-none disabled:opacity-40"
                >
                  <ChevronsRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-card border border-dashed border-[#B45309]/40 bg-card py-16 text-center shadow-2xs">
            <p className="text-base font-semibold text-fg">
              Tidak ada aduan yang sesuai filter
            </p>
            <p className="mt-1 text-xs text-fg-muted">
              Coba ubah kata kunci pencarian atau reset filter status/kategori.
            </p>
            <button
              type="button"
              onClick={resetFilter}
              className="mt-4 inline-flex items-center gap-1.5 rounded-control bg-[#B45309] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-brand"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Filter</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
