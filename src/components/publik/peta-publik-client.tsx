"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Lock,
  MapPin,
  Search,
  X,
} from "lucide-react";
import { STATUS_ADUAN, type StatusAduan } from "@/domain/status";
import { cn } from "@/lib/cn";
import { getTampilanStatus } from "@/lib/status-tampilan";
import type { LokasiPeta } from "@/server/dal/admin-kelola";
import type { TitikPeta } from "@/server/dal/publik";
import { EmptyState, Select } from "@/components/ui";
import { lokasiTerdekat } from "@/components/admin/lokasi-penting-peta";
import { WARNA_VARIAN } from "@/components/admin/warna-peta";
import { FotoPublikKartu } from "./foto-publik-kartu";
import {
  BadgeTingkatPrioritas,
  IkonKategoriPublik,
  KONFIG_TINGKAT_PRIORITAS,
  StatusBadgePublik,
  umurLaporanPublik,
} from "./label-publik";
import {
  PetaPublikMap,
  type WilayahKecamatanPublik,
} from "./peta-publik-map";

export type ItemPetaPublik = TitikPeta & {
  fotoUrl: string | null;
  deskripsi: string | null;
  kecamatanId?: string | null;
  kecamatanNama?: string | null;
  skorPrioritas?: number | null;
  dibuatPada?: string | null;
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

const OPSI_RENTANG_WAKTU = [
  { value: "semua", label: "Semua Waktu" },
  { value: "7", label: "7 Hari Terakhir" },
  { value: "30", label: "30 Hari Terakhir" },
  { value: "90", label: "90 Hari Terakhir" },
];

const HALAMAN_UKURAN = 12;

function PopupAduanPublik({
  item,
  lokasiPenting,
  waktuReferensiMs,
  onTutup,
}: {
  item: ItemPetaPublik;
  lokasiPenting: LokasiPeta[];
  waktuReferensiMs: number;
  onTutup: () => void;
}) {
  const mode = React.useContext(KonteksModePeta);
  const tingkat = KONFIG_TINGKAT_PRIORITAS[item.tingkat];
  const st = getTampilanStatus(item.status);
  const labelStatus = item.belumTerverifikasi
    ? "Belum terverifikasi"
    : st.label;
  const dekat = lokasiTerdekat(item.titik, lokasiPenting, 600);
  const fotoSrc = item.fotoUrl ?? `/api/foto-publik/${item.kode}/sebelum`;

  return (
    <div className="w-[288px] p-3 text-left">
      <div className="flex gap-3">
        <div className="relative h-[76px] w-[76px] shrink-0 overflow-hidden rounded-[8px] border border-border bg-subtle">
          {/* eslint-disable-next-line @next/next/no-img-element -- route foto publik tanpa next/image */}
          <img
            src={fotoSrc}
            alt={`Foto laporan ${item.kategoriNama}`}
            className="h-full w-full object-cover"
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
          />
          <div className="pointer-events-none absolute inset-0 -z-10 grid place-items-center bg-subtle text-brand/60">
            <IkonKategoriPublik
              kategori={item.kategoriNama}
              className="h-6 w-6"
            />
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-1">
            <p className="text-[11.5px] font-semibold tabular-nums text-fg-muted">
              #{item.kode}
            </p>
            <button
              type="button"
              onClick={onTutup}
              aria-label="Tutup popup aduan"
              className="-mr-1 -mt-1 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-fg-muted hover:bg-subtle hover:text-fg"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <p className="flex items-center gap-1.5 text-[14px] font-bold leading-snug text-fg">
            <IkonKategoriPublik
              kategori={item.kategoriNama}
              className="h-3.5 w-3.5 shrink-0 text-brand"
            />
            <span className="truncate">{item.kategoriNama}</span>
          </p>
          <p className="mt-0.5 line-clamp-2 text-[12px] leading-snug text-fg-muted-strong">
            {item.alamat ?? "Lokasi tanpa alamat"}
            {item.kecamatanNama ? `, Kec. ${item.kecamatanNama}` : ""}
          </p>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        <span
          className={cn(
            "rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums",
            tingkat.kelas,
          )}
        >
          {item.skorPrioritas != null
            ? `${tingkat.label} · ${item.skorPrioritas}`
            : tingkat.label}
        </span>
        <span className="rounded-full bg-subtle px-2 py-0.5 text-[11px] font-medium text-fg-muted-strong tabular-nums">
          {item.jumlahPelapor} pelapor
        </span>
        {item.laporanUlang > 0 && (
          <span className="rounded-full bg-status-bahaya-bg px-2 py-0.5 text-[11px] font-semibold text-status-bahaya-fg tabular-nums">
            {item.laporanUlang} ulang
          </span>
        )}
      </div>

      <dl className="mt-2.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 border-t border-border pt-2.5 text-[12px]">
        <dt className="text-fg-muted">Status</dt>
        <dd className="flex items-center gap-1.5 font-medium text-fg">
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ background: WARNA_VARIAN[st.varian] }}
            aria-hidden="true"
          />
          {labelStatus}
        </dd>
        <dt className="text-fg-muted">Dilaporkan</dt>
        <dd className="font-medium text-fg">
          {umurLaporanPublik(item.dibuatPada ?? null, waktuReferensiMs)}
        </dd>
        {dekat && (
          <>
            <dt className="text-fg-muted">Dekat</dt>
            <dd className="min-w-0 font-medium text-fg">
              <span className="block truncate">
                {dekat.l.nama}{" "}
                <span className="font-normal text-fg-muted">
                  · {Math.round(dekat.jarak)} m
                </span>
              </span>
            </dd>
          </>
        )}
      </dl>

      <Link
        href={hrefDetailAduan(mode, item.kode)}
        className="mt-3 flex h-9 items-center justify-center gap-1.5 rounded-control bg-brand text-[12.5px] font-semibold text-fg-inverse transition-colors hover:bg-brand-hover"
      >
        <span>Lihat detail aduan</span>
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </Link>
    </div>
  );
}

/** Sudut pandang halaman peta: tamu (publik) atau warga yang sudah masuk. */
type ModePeta = "publik" | "warga";
const KonteksModePeta = React.createContext<ModePeta>("publik");

function hrefDetailAduan(mode: ModePeta, kode: string) {
  return mode === "warga"
    ? `/warga/aduan/${encodeURIComponent(kode)}?dari=semua`
    : `/aduan/${encodeURIComponent(kode)}`;
}

export function PetaPublikClient({
  items,
  wilayah = [],
  lokasiPenting = [],
  gagalMuat = false,
  kodeAwal,
  statusAwal,
  mode = "publik",
}: {
  mode?: ModePeta;
  items: ItemPetaPublik[];
  wilayah?: WilayahKecamatanPublik[];
  lokasiPenting?: LokasiPeta[];
  gagalMuat?: boolean;
  kodeAwal?: string;
  statusAwal?: string;
}) {
  const petaContainerRef = React.useRef<HTMLDivElement>(null);
  const [filterStatus, setFilterStatus] = React.useState<string>(
    statusAwal && statusAwal !== "ditolak" ? statusAwal : "semua",
  );
  const [filterKategori, setFilterKategori] = React.useState<string>("semua");
  const [filterWilayah, setFilterWilayah] = React.useState<string>("semua");
  const [filterRentangHari, setFilterRentangHari] =
    React.useState<string>("semua");
  const [kataKunci, setKataKunci] = React.useState<string>("");
  const [dipilihKodeManual, setDipilihKodeManual] = React.useState<
    string | null
  >(() => {
    if (kodeAwal) {
      const cocok = items.find(
        (i) => i.kode.toLowerCase() === kodeAwal.toLowerCase(),
      );
      if (cocok) return cocok.kode;
    }
    return items[0]?.kode ?? null;
  });
  const [popupTerbuka, setPopupTerbuka] = React.useState<boolean>(() =>
    Boolean(kodeAwal),
  );
  const [batasDaftar, setBatasDaftar] = React.useState<number>(HALAMAN_UKURAN);
  const [waktuReferensiMs] = React.useState<number>(() => Date.now());

  const hitungPerDaerah = React.useMemo(() => {
    const peta = new Map<string, number>();
    for (const item of items) {
      if (item.kecamatanId) {
        peta.set(item.kecamatanId, (peta.get(item.kecamatanId) ?? 0) + 1);
      }
    }
    return peta;
  }, [items]);

  const daerahPopuler = React.useMemo(() => {
    return wilayah
      .map((w) => ({
        id: w.id,
        nama: w.nama,
        jumlah: hitungPerDaerah.get(w.id) ?? 0,
      }))
      .filter((w) => w.jumlah > 0)
      .sort((a, b) => b.jumlah - a.jumlah || a.nama.localeCompare(b.nama, "id"));
  }, [hitungPerDaerah, wilayah]);

  const opsiWilayah = React.useMemo(() => {
    const daftar = wilayah.map((w) => {
      const jml = hitungPerDaerah.get(w.id) ?? 0;
      return {
        value: w.id,
        label: jml > 0 ? `${w.nama} (${jml})` : w.nama,
      };
    });
    return [{ value: "semua", label: "Semua Daerah" }, ...daftar];
  }, [hitungPerDaerah, wilayah]);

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
    const namaUnik = Array.from(
      new Set(items.map((i) => i.kategoriNama)),
    ).sort((a, b) => a.localeCompare(b, "id"));
    return [
      { value: "semua", label: "Semua Kategori" },
      ...namaUnik.map((nama) => ({ value: nama, label: nama })),
    ];
  }, [items]);

  const tersaring = React.useMemo(() => {
    const k = kataKunci.trim().toLowerCase();
    const batasWaktuMs =
      filterRentangHari !== "semua"
        ? waktuReferensiMs - Number(filterRentangHari) * 86_400_000
        : null;

    return items.filter((item) => {
      if (filterStatus !== "semua" && item.status !== filterStatus) return false;
      if (filterKategori !== "semua" && item.kategoriNama !== filterKategori)
        return false;
      if (filterWilayah !== "semua" && item.kecamatanId !== filterWilayah)
        return false;
      if (batasWaktuMs !== null && item.dibuatPada) {
        const ms = Date.parse(item.dibuatPada);
        if (!Number.isNaN(ms) && ms < batasWaktuMs) return false;
      }
      if (k) {
        const cocokKode = item.kode.toLowerCase().includes(k);
        const cocokAlamat = (item.alamat ?? "").toLowerCase().includes(k);
        const cocokKategori = item.kategoriNama.toLowerCase().includes(k);
        const cocokKec = (item.kecamatanNama ?? "").toLowerCase().includes(k);
        if (!cocokKode && !cocokAlamat && !cocokKategori && !cocokKec)
          return false;
      }
      return true;
    });
  }, [
    filterKategori,
    filterRentangHari,
    filterStatus,
    filterWilayah,
    items,
    kataKunci,
    waktuReferensiMs,
  ]);

  const terpilih = React.useMemo(() => {
    if (tersaring.length === 0) return null;
    if (dipilihKodeManual) {
      const cocok = tersaring.find((i) => i.kode === dipilihKodeManual);
      if (cocok) return cocok;
    }
    return tersaring[0];
  }, [dipilihKodeManual, tersaring]);

  const wilayahAktifObj = React.useMemo(
    () =>
      filterWilayah !== "semua"
        ? wilayah.find((w) => w.id === filterWilayah) ?? null
        : null,
    [filterWilayah, wilayah],
  );

  const ringkasanDaerah = React.useMemo(() => {
    let selesai = 0;
    let prioritasTinggi = 0;
    let dalamProses = 0;
    let totalPelapor = 0;
    for (const i of tersaring) {
      totalPelapor += i.jumlahPelapor;
      if (i.status === "selesai" || i.status === "selesai_terverifikasi") {
        selesai += 1;
      } else {
        dalamProses += 1;
      }
      if (i.tingkat === "tinggi" || i.tingkat === "kritis") {
        prioritasTinggi += 1;
      }
    }
    return { selesai, prioritasTinggi, dalamProses, totalPelapor };
  }, [tersaring]);

  const persenSelesai =
    tersaring.length > 0
      ? Math.round((ringkasanDaerah.selesai / tersaring.length) * 100)
      : 0;
  const persenTinggi =
    tersaring.length > 0
      ? Math.round((ringkasanDaerah.prioritasTinggi / tersaring.length) * 100)
      : 0;

  const daftarTerlihat = tersaring.slice(0, batasDaftar);
  const masihAdaBerikutnya = tersaring.length > batasDaftar;

  function pilihTitikDanBukaPopup(kode: string, scrollKePeta = false) {
    setDipilihKodeManual(kode);
    setPopupTerbuka(true);
    if (scrollKePeta) {
      petaContainerRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }
  }

  function pilihDaerah(id: string) {
    setFilterWilayah(id);
    setPopupTerbuka(false);
    setBatasDaftar(HALAMAN_UKURAN);
  }

  function resetSemuaFilter() {
    setKataKunci("");
    setFilterKategori("semua");
    setFilterStatus("semua");
    setFilterWilayah("semua");
    setFilterRentangHari("semua");
    setPopupTerbuka(false);
    setBatasDaftar(HALAMAN_UKURAN);
  }

  return (
    <KonteksModePeta.Provider value={mode}>
    <div className="wadah space-y-5 py-7 sm:py-9 text-fg">
      {/* Banner Akses Tamu Ringkas */}
      {mode === "publik" && (
      <section
        aria-label="Informasi akses tamu"
        className="flex flex-col gap-3 rounded-card border border-oranye/35 bg-attention-bg/90 px-4 py-3 shadow-2xs sm:flex-row sm:items-center sm:justify-between sm:px-5"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control bg-white/85 text-fg ring-1 ring-black/10">
            <Lock className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
          </span>
          <p className="text-xs sm:text-sm text-fg">
            <strong className="font-semibold">Akses Tamu (hanya baca)</strong> —{" "}
            Telusuri peta interaktif, patokan gedung, dan status aduan warga.
            Masuk untuk membuat atau mendukung laporan.
          </p>
        </div>

        <Link
          href="/masuk"
          className="inline-flex h-9 shrink-0 items-center justify-center rounded-control bg-oranye px-4 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-oranye-strong"
        >
          Masuk untuk Melapor
        </Link>
      </section>
      )}

      {/* Header Halaman Publik */}
      <header className="flex flex-col justify-between gap-4 rounded-large border border-border bg-card px-6 py-5 shadow-card sm:flex-row sm:items-center sm:px-7 sm:py-6">
        <div className="space-y-1.5">
          <h1 className="text-[26px] sm:text-[32px] font-bold tracking-tight text-fg leading-tight">
            {mode === "warga" ? "Peta Aduan Kota" : "Peta dan Aduan Publik"}
          </h1>
          <p className="max-w-2xl text-sm sm:text-[15px] leading-relaxed text-fg-muted-strong">
            Klik titik aduan pada peta untuk melihat foto &amp; status, atau
            saring berdasarkan kecamatan dan fasilitas sekitar di Kota Semarang.
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
          <p className="text-xs font-medium text-fg-muted tabular-nums">
            {items.length.toLocaleString("id-ID")} aduan terdata ·{" "}
            {lokasiPenting.length.toLocaleString("id-ID")} lokasi patokan
          </p>
          <Link
            href={mode === "warga" ? "/warga/semua-laporan" : "/aduan"}
            className="inline-flex h-10 items-center gap-2 rounded-control bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-hover"
          >
            <span>Daftar &amp; Pencarian Aduan</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </header>

      {/* 4 Kartu Ringkasan Peta Seragam Biru Navy */}
      <section
        aria-label="Ringkasan aduan pada filter aktif"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <article className="flex flex-col justify-between gap-2.5 rounded-large border border-brand bg-brand p-5 text-white shadow-card">
          <span className="text-[13px] font-medium text-white/80">
            Aduan Tampil di Peta
          </span>
          <p className="text-[30px] font-bold leading-none tracking-tight text-white tabular-nums">
            {tersaring.length.toLocaleString("id-ID")}
          </p>
          <p className="truncate text-xs text-white/75">
            {wilayahAktifObj
              ? `Wilayah Kec. ${wilayahAktifObj.nama}`
              : "Seluruh Kota Semarang"}
          </p>
        </article>

        <article className="flex flex-col justify-between gap-2.5 rounded-large border border-brand bg-brand p-5 text-white shadow-card">
          <span className="text-[13px] font-medium text-white/80">
            Prioritas Tinggi / Kritis
          </span>
          <p className="text-[30px] font-bold leading-none tracking-tight text-white tabular-nums">
            {ringkasanDaerah.prioritasTinggi.toLocaleString("id-ID")}
          </p>
          <div className="space-y-1.5">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15" aria-hidden="true">
              <div
                className="h-full rounded-full bg-[#F87171]"
                style={{ width: `${Math.min(100, Math.max(persenTinggi, ringkasanDaerah.prioritasTinggi > 0 ? 8 : 0))}%` }}
              />
            </div>
            <p className="truncate text-xs text-white/75 tabular-nums">
              {ringkasanDaerah.dalamProses.toLocaleString("id-ID")} aduan masih aktif
            </p>
          </div>
        </article>

        <article className="flex flex-col justify-between gap-2.5 rounded-large border border-brand bg-brand p-5 text-white shadow-card">
          <span className="text-[13px] font-medium text-white/80">
            Sudah Selesai
          </span>
          <p className="text-[30px] font-bold leading-none tracking-tight text-white tabular-nums">
            {ringkasanDaerah.selesai.toLocaleString("id-ID")}
          </p>
          <div className="space-y-1.5">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15" aria-hidden="true">
              <div
                className="h-full rounded-full bg-[#4ADE80]"
                style={{ width: `${Math.min(100, Math.max(persenSelesai, ringkasanDaerah.selesai > 0 ? 8 : 0))}%` }}
              />
            </div>
            <p className="truncate text-xs text-white/75 tabular-nums">
              {persenSelesai}% selesai &amp; terverifikasi
            </p>
          </div>
        </article>

        <article className="flex flex-col justify-between gap-2.5 rounded-large border border-brand bg-brand p-5 text-white shadow-card">
          <span className="text-[13px] font-medium text-white/80">
            Total Pelapor Terlibat
          </span>
          <p className="text-[30px] font-bold leading-none tracking-tight text-white tabular-nums">
            {ringkasanDaerah.totalPelapor.toLocaleString("id-ID")}
          </p>
          <p className="truncate text-xs text-white/75">
            Akumulasi dukungan warga terdampak
          </p>
        </article>
      </section>

      {/* Panel Filter Terpadu & Rentang Daerah */}
      <div className="rounded-large border border-border bg-card p-4 sm:p-5 shadow-card space-y-3.5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <div className="sm:col-span-2 lg:col-span-4">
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
                placeholder="Cari kode (ADH-...), jalan, atau kecamatan..."
                className="h-10 w-full rounded-control border border-border-control bg-page/70 pl-9 pr-3 text-sm text-fg placeholder:text-fg-muted focus:border-brand focus:bg-card focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
            </div>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="filter-daerah-publik" className="sr-only">
              Filter Daerah Kecamatan
            </label>
            <Select
              id="filter-daerah-publik"
              value={filterWilayah}
              onValueChange={pilihDaerah}
              options={opsiWilayah}
            />
          </div>

          <div className="lg:col-span-2">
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

          <div className="lg:col-span-2">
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

          <div className="lg:col-span-2">
            <label htmlFor="filter-rentang-publik" className="sr-only">
              Filter Rentang Waktu
            </label>
            <Select
              id="filter-rentang-publik"
              value={filterRentangHari}
              onValueChange={(v) => {
                setFilterRentangHari(v);
                setBatasDaftar(HALAMAN_UKURAN);
              }}
              options={OPSI_RENTANG_WAKTU}
            />
          </div>
        </div>

        {/* Strip Rentang per Daerah (Kecamatan) */}
        {daerahPopuler.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
            <span className="mr-1 text-xs font-semibold text-fg-muted-strong">
              Rentang Daerah:
            </span>
            <button
              type="button"
              onClick={() => pilihDaerah("semua")}
              className={cn(
                "cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors tabular-nums",
                filterWilayah === "semua"
                  ? "bg-brand text-white"
                  : "bg-subtle text-fg hover:bg-selection-bg",
              )}
            >
              Semua ({items.length})
            </button>
            {daerahPopuler.slice(0, 8).map((d) => {
              const aktif = filterWilayah === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => pilihDaerah(aktif ? "semua" : d.id)}
                  className={cn(
                    "cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition-colors tabular-nums",
                    aktif
                      ? "bg-brand text-white font-semibold"
                      : "bg-subtle text-fg-muted-strong hover:bg-selection-bg hover:text-fg",
                  )}
                >
                  {d.nama} ({d.jumlah})
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Konten Utama Peta & Detail Aduan Terpilih */}
      <section
        ref={petaContainerRef}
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
            deskripsi="Ubah kata kunci, daerah kecamatan, kategori, status, atau rentang waktu di atas untuk menampilkan titik aduan publik lainnya."
            aksi={
              <button
                type="button"
                onClick={resetSemuaFilter}
                className="inline-flex h-10 cursor-pointer items-center rounded-control bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-hover"
              >
                Reset Semua Filter
              </button>
            }
          />
        ) : (
          <>
            {wilayahAktifObj && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-brand/25 bg-brand-soft/60 px-4 py-2.5 text-xs sm:text-sm">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-fg">
                  <span className="font-bold text-brand">
                    Kec. {wilayahAktifObj.nama}
                  </span>
                  <span className="tabular-nums">
                    {tersaring.length} aduan tampil
                  </span>
                  <span className="tabular-nums text-fg-muted-strong">
                    {ringkasanDaerah.prioritasTinggi} prioritas tinggi/kritis
                  </span>
                  <span className="tabular-nums text-status-sukses-fg font-medium">
                    {ringkasanDaerah.selesai} selesai
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => pilihDaerah("semua")}
                  className="cursor-pointer text-xs font-semibold text-brand hover:underline"
                >
                  Tampilkan seluruh Semarang
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.2fr_0.85fr] lg:items-start">
              {/* Kolom Kiri: Peta Interaktif ala Dashboard Admin */}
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
                  popupTerbuka={popupTerbuka}
                  onPilih={(kode) => pilihTitikDanBukaPopup(kode)}
                  onTutupPopup={() => setPopupTerbuka(false)}
                  wilayah={wilayah}
                  wilayahIdDipilih={filterWilayah}
                  lokasiPenting={lokasiPenting}
                  renderPopup={(item) => (
                    <PopupAduanPublik
                      item={item}
                      lokasiPenting={lokasiPenting}
                      waktuReferensiMs={waktuReferensiMs}
                      onTutup={() => setPopupTerbuka(false)}
                    />
                  )}
                />

                {/* Legenda Status & Bubble Klaster ala Dashboard Admin */}
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border bg-card px-4 py-3 text-xs text-fg-muted-strong">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#A16207]" />
                      Belum terverifikasi
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#0F2C59]" />
                      Didisposisikan
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#1D4ED8]" />
                      Dalam pengerjaan
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#15803D]" />
                      Selesai
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#B91C1C]" />
                      Laporan ulang
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11.5px] text-fg-muted">
                    <span>Klaster pelapor:</span>
                    {["#F2B53A", "#F08A24", "#E5484D", "#B4232A"].map((w) => (
                      <span
                        key={w}
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ background: w }}
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Kolom Kanan: Kartu Detail Aduan Terpilih */}
              {terpilih && (
                <article className="flex h-full flex-col justify-between gap-5 rounded-card border border-border bg-card p-5 shadow-2xs">
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold tabular-nums text-fg-muted-strong">
                          #{terpilih.kode}
                        </p>
                        <h3 className="mt-0.5 text-lg sm:text-xl font-bold tracking-tight text-fg">
                          {terpilih.kategoriNama}
                        </h3>
                        <p className="mt-0.5 text-sm text-fg-muted-strong">
                          {terpilih.alamat ?? "Kota Semarang"}
                          {terpilih.kecamatanNama
                            ? `, Kec. ${terpilih.kecamatanNama}`
                            : ""}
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

                    <p className="text-sm leading-relaxed text-fg">
                      {terpilih.deskripsi ??
                        `Laporan ${terpilih.kategoriNama.toLowerCase()} dari ${terpilih.jumlahPelapor} warga di ${terpilih.alamat ?? "Kota Semarang"} sedang dipantau proses penanganannya.`}
                    </p>

                    <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 border-y border-border py-3 text-xs sm:text-[13px]">
                      <div>
                        <dt className="text-fg-muted">Prioritas</dt>
                        <dd className="mt-0.5">
                          <BadgeTingkatPrioritas
                            tingkat={terpilih.tingkat}
                            skor={terpilih.skorPrioritas ?? undefined}
                          />
                        </dd>
                      </div>
                      <div>
                        <dt className="text-fg-muted">Dukungan Warga</dt>
                        <dd className="mt-0.5 font-semibold text-fg tabular-nums">
                          {terpilih.jumlahPelapor} pelapor
                          {terpilih.laporanUlang > 0
                            ? ` · ${terpilih.laporanUlang} ulang`
                            : ""}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-fg-muted">Dilaporkan</dt>
                        <dd className="mt-0.5 font-medium text-fg">
                          {umurLaporanPublik(
                            terpilih.dibuatPada ?? null,
                            waktuReferensiMs,
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-fg-muted">Kecamatan</dt>
                        <dd className="mt-0.5 truncate font-medium text-fg">
                          {terpilih.kecamatanNama ?? "Kota Semarang"}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  {/* Aksi Detail Lengkap & Ajakan Masuk */}
                  <div className="space-y-3">
                    <Link
                      href={hrefDetailAduan(mode, terpilih.kode)}
                      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-control bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-hover"
                    >
                      <span>Lihat Detail, Timeline &amp; Bukti</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>

                    <p className="text-center text-xs text-fg-muted-strong">
                      Menemukan kerusakan serupa?{" "}
                      <Link
                        href={mode === "warga" ? "/warga/lapor" : "/masuk"}
                        className="font-semibold text-brand hover:underline"
                      >
                        {mode === "warga" ? "Buat laporan baru →" : "Masuk untuk mendukung atau melapor →"}
                      </Link>
                    </p>
                  </div>
                </article>
              )}
            </div>

            {/* Daftar Ringkas Titik Aduan agar Mudah Dipilih */}
            <div className="space-y-3 border-t border-border pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm sm:text-base font-semibold text-fg tabular-nums">
                  Daftar Titik Aduan ({daftarTerlihat.length} dari{" "}
                  {tersaring.length})
                </h2>
                <span className="text-xs text-fg-muted">
                  Pilih salah satu laporan untuk membuka popup foto dan lokasinya
                  di peta
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {daftarTerlihat.map((item) => {
                  const aktif = terpilih?.kode === item.kode;
                  return (
                    <button
                      key={item.kode}
                      type="button"
                      onClick={() => pilihTitikDanBukaPopup(item.kode, true)}
                      aria-pressed={aktif}
                      className={cn(
                        "flex cursor-pointer flex-col justify-between gap-2.5 rounded-card border p-4 text-left transition-[transform,box-shadow,border-color,background-color] duration-200 hover:-translate-y-0.5",
                        aktif
                          ? "border-brand bg-selection-bg shadow-2xs ring-1 ring-brand/20"
                          : "border-border bg-page/70 hover:border-selection-border hover:bg-card hover:shadow-card",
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
                        <p className="truncate text-sm font-semibold text-fg">
                          {item.kategoriNama}
                        </p>
                        <p className="mt-0.5 line-clamp-1 text-xs text-fg-muted-strong">
                          {item.alamat ?? "Kota Semarang"}
                          {item.kecamatanNama
                            ? ` · ${item.kecamatanNama}`
                            : ""}
                        </p>
                      </div>
                      <div className="flex items-center justify-between text-[11.5px] text-fg-muted">
                        <span>{item.jumlahPelapor} pelapor</span>
                        <span className="font-medium text-brand">
                          Lihat di peta →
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
                    Tampilkan{" "}
                    {Math.min(HALAMAN_UKURAN, tersaring.length - batasDaftar)}{" "}
                    Titik Berikutnya
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </section>
    </div>
    </KonteksModePeta.Provider>
  );
}
