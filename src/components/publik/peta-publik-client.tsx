"use client";

import { adalahSelesai, LABEL_URGENSI, URUTAN_URGENSI, WARNA_URGENSI } from "@/lib/peta-urgensi";
import { motion } from "motion/react";
import { LegendaUrgensi } from "@/components/peta/legenda-urgensi";
import { PopupAduanPublik } from "@/components/publik/popup-aduan-publik";
import { JudulAduan } from "@/components/publik/judul-aduan";
import * as React from "react";
import { PitaKepala } from "@/components/publik/header-halaman";
import Link from "next/link";
import {
  ArrowRight,
  MapPin,
  Search,
} from "lucide-react";
import { STATUS_ADUAN, type StatusAduan } from "@/domain/status";
import { cn } from "@/lib/cn";
import type { LokasiPeta } from "@/server/dal/admin-kelola";
import type { TitikPeta } from "@/server/dal/publik";
import { EmptyState, Select } from "@/components/ui";
import { MenuUrutan } from "@/components/ui/menu-urutan";
import { lokasiTerdekat } from "@/components/admin/lokasi-penting-peta";
import {
  StatusBadgePublik,
  labelTingkatPendek,
  umurLaporanPublik,
} from "./label-publik";
import {
  PetaPublikMap,
  type WilayahKecamatanPublik,
} from "./peta-publik-map";

export type ItemPetaPublik = Omit<TitikPeta, "skorPrioritas"> & {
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

const OPSI_URUTAN = [
  { value: "terbaru", label: "Terbaru", panjang: "Terbaru" },
  { value: "urgensi", label: "Urgensi", panjang: "Urgensi tertinggi" },
  { value: "pelapor", label: "Pelapor", panjang: "Pelapor terbanyak" },
];

function PopupPetaAduan({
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
  const dekat = lokasiTerdekat(item.titik, lokasiPenting, 600);
  return (
    <PopupAduanPublik
      varian="ringkas"
      onTutup={onTutup}
      a={{
        kode: item.kode,
        kategoriNama: item.kategoriNama,
        jenisKerusakan: item.jenisKerusakan,
        status: item.status,
        belumTerverifikasi: item.belumTerverifikasi,
        alamat: [item.alamat, item.kecamatanNama ? `Kec. ${item.kecamatanNama}` : null].filter(Boolean).join(", ") || null,
        deskripsi: item.deskripsi,
        fotoSrc: item.fotoUrl ?? `/api/foto-publik/${item.kode}/sebelum`,
        tingkat: item.tingkat,
        skorPrioritas: item.skorPrioritas,
        jumlahPelapor: item.jumlahPelapor,
        umur: umurLaporanPublik(item.dibuatPada ?? null, waktuReferensiMs),
        laporanUlang: item.laporanUlang,
        dekat: dekat ? { nama: dekat.l.nama, jarakM: dekat.jarak } : null,
        hrefDetail: hrefDetailAduan(mode, item.kode),
      }}
    />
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
    return null;
  });
  const [popupTerbuka, setPopupTerbuka] = React.useState<boolean>(() =>
    Boolean(kodeAwal),
  );
  const [batasDaftar, setBatasDaftar] = React.useState<number>(HALAMAN_UKURAN);
  const [waktuReferensiMs] = React.useState<number>(() => Date.now());
  const refItemDaftar = React.useRef(new Map<string, HTMLButtonElement>());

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
      // Bawaan: aduan selesai tidak ditampilkan; tetap bisa dilihat lewat filter status "Selesai".
      if (filterStatus === "semua" ? adalahSelesai(item.status) : item.status !== filterStatus) return false;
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

  // Kartu di daftar yang sedang disorot kursor: pin-nya di peta ikut membesar.
  const [kodeDisorot, setKodeDisorot] = React.useState<string | null>(null);
  const [urutan, setUrutan] = React.useState<string>("terbaru");

  const terpilih = React.useMemo(() => {
    if (tersaring.length === 0) return null;
    if (dipilihKodeManual) {
      const cocok = tersaring.find((i) => i.kode === dipilihKodeManual);
      if (cocok) return cocok;
    }
    // Belum ada yang dipilih sampai pengguna mengklik titik/kartu (peta juga belum diarahkan ke mana pun).
    return null;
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


  const daftarUrut = React.useMemo(() => {
    if (urutan === "terbaru") return tersaring;
    const salin = [...tersaring];
    if (urutan === "urgensi") {
      // Yang masih berjalan dulu, lalu skor prioritas tertinggi (selesai paling bawah).
      salin.sort(
        (a, b) =>
          Number(adalahSelesai(a.status)) - Number(adalahSelesai(b.status)) ||
          URUTAN_URGENSI.indexOf(a.tingkat) - URUTAN_URGENSI.indexOf(b.tingkat) ||
          (b.skorPrioritas ?? 0) - (a.skorPrioritas ?? 0),
      );
    } else {
      salin.sort((a, b) => b.jumlahPelapor - a.jumlahPelapor);
    }
    return salin;
  }, [tersaring, urutan]);
  const daftarTerlihat = daftarUrut.slice(0, batasDaftar);
  const masihAdaBerikutnya = tersaring.length > batasDaftar;

  // Klik titik di peta: sorot & gulirkan item yang sama di daftar (hanya di dalam panel, halaman tidak ikut bergeser).
  React.useEffect(() => {
    if (!terpilih || !popupTerbuka) return;
    const el = refItemDaftar.current.get(terpilih.kode);
    const wadah = el?.closest("ul");
    if (!el || !wadah) return;
    const atas = el.offsetTop - wadah.offsetTop;
    if (atas < wadah.scrollTop || atas + el.offsetHeight > wadah.scrollTop + wadah.clientHeight) {
      wadah.scrollTo({ top: atas - 8, behavior: "smooth" });
    }
  }, [terpilih, popupTerbuka]);

  function pilihTitikDanBukaPopup(kode: string, scrollKePeta = false) {
    setDipilihKodeManual(kode);
    setPopupTerbuka(true);
    if (scrollKePeta && window.matchMedia("(max-width: 1023px)").matches) {
      petaContainerRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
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
    <div className="text-fg">
      {/* Header Halaman Publik */}
      <PitaKepala>
        <div className="auth-muncul space-y-1.5">
          <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-[#BFDBFE]">Peta &amp; aduan</p>
          <h1 className="text-balance text-[28px] font-bold leading-tight tracking-tight text-white sm:text-[36px]">
            {mode === "warga" ? "Peta Aduan Kota" : "Peta dan Aduan Publik"}
          </h1>
          <p className="max-w-2xl text-[15px] leading-relaxed sm:text-[16px] text-white/75">
            Klik titik aduan pada peta untuk melihat foto &amp; status, atau
            saring berdasarkan kecamatan dan fasilitas sekitar di Kota Semarang.
          </p>
          <ul className="flex flex-wrap gap-2 pt-2" aria-label="Ringkasan aduan pada filter aktif">
            {[
              [tersaring.length, "aduan tampil"],
              [ringkasanDaerah.prioritasTinggi, "prioritas tinggi"],
              [ringkasanDaerah.selesai, "selesai"],
              [ringkasanDaerah.totalPelapor, "pelapor"],
            ].map(([n, l]) => (
              <li
                key={l}
                className="rounded-full border border-white/20 bg-white/[0.08] px-3 py-1 text-[12.5px] text-white/80 tabular-nums"
              >
                <span className="font-semibold text-white">{Number(n).toLocaleString("id-ID")}</span> {l}
              </li>
            ))}
          </ul>
        </div>

        <div className="auth-muncul flex shrink-0 flex-col items-start gap-2 sm:items-end" style={{ animationDelay: "120ms" }}>
          {/* Desktop: ringkasan urgensi aduan yang sedang tampil (warna = warna pin), sekaligus legenda */}
          <KartuUrgensiPeta items={tersaring} />
          <Link
            href={mode === "warga" ? "/warga/semua-laporan" : "/aduan"}
            className="inline-flex h-10 items-center gap-2 rounded-control bg-oranye px-4 text-sm font-semibold text-white transition-colors hover:bg-oranye-strong lg:hidden"
          >
            <span>Daftar &amp; Pencarian Aduan</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </PitaKepala>
      <div className="wadah space-y-5 py-7 sm:py-9">

      {/* Panel Filter Terpadu & Rentang Daerah */}
      <div className="auth-muncul rounded-large border border-border bg-card p-4 sm:p-5 shadow-card space-y-3.5" style={{ animationDelay: "80ms" }}>
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-12">
          <div className="col-span-2 lg:col-span-4">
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
          <div className="-mx-4 flex items-center gap-2 overflow-x-auto border-t border-border px-4 pt-3 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
            <span className="mr-1 shrink-0 text-xs font-semibold text-fg-muted-strong">
              Rentang Daerah:
            </span>
            <button
              type="button"
              onClick={() => pilihDaerah("semua")}
              className={cn(
                "shrink-0 cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors tabular-nums",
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
                    "shrink-0 cursor-pointer whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium transition-colors tabular-nums",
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

      {/* Konten utama: daftar aduan (kiri) dan peta besar (kanan); di HP peta di atas */}
      <section ref={petaContainerRef} aria-label="Sebaran peta dan daftar aduan" className="scroll-mt-24">
        {gagalMuat ? (
          <div
            role="alert"
            className="rounded-card border border-status-bahaya-fg/30 bg-status-bahaya-bg px-5 py-4 text-sm text-status-bahaya-fg"
          >
            Data peta aduan publik tidak dapat dimuat saat ini. Muat ulang halaman beberapa saat lagi.
          </div>
        ) : tersaring.length === 0 ? (
          <div className="rounded-large border border-border bg-card p-6 shadow-card">
            <EmptyState
              ikon={<MapPin className="h-6 w-6" aria-hidden="true" />}
              judul="Belum ada aduan pada filter ini"
              deskripsi="Ubah kata kunci, daerah kecamatan, kategori, status, atau rentang waktu untuk menampilkan titik aduan lainnya."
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
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-[minmax(320px,380px)_1fr] lg:gap-5">
            {/* Peta */}
            <div className="auth-muncul overflow-hidden rounded-large border border-border bg-card shadow-card lg:order-2" style={{ animationDelay: "220ms" }}>
              <PetaPublikMap
                items={tersaring}
                dipilihKode={terpilih?.kode ?? null}
                popupTerbuka={popupTerbuka}
                onPilih={(kode) => pilihTitikDanBukaPopup(kode)}
                onTutupPopup={() => setPopupTerbuka(false)}
                wilayah={wilayah}
                wilayahIdDipilih={filterWilayah}
                lokasiPenting={lokasiPenting}
                kelasTinggi="h-[460px] sm:h-[560px] lg:h-[680px]"
                sorotKode={kodeDisorot}
                renderPopup={(item) => (
                  <PopupPetaAduan
                    item={item}
                    lokasiPenting={lokasiPenting}
                    waktuReferensiMs={waktuReferensiMs}
                    onTutup={() => setPopupTerbuka(false)}
                  />
                )}
              />
              <LegendaUrgensi ringkas className="border-t border-border px-4 py-2.5 text-xs" />
            </div>

            {/* Daftar aduan */}
            <div className="auth-muncul flex flex-col overflow-hidden rounded-large border border-border bg-card shadow-card lg:order-1 lg:h-[722px]" style={{ animationDelay: "160ms" }}>
              <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
                <div>
                  <h2 className="text-[15px] font-semibold text-fg">Daftar aduan</h2>
                  <p className="text-xs text-fg-muted tabular-nums">
                    {tersaring.length.toLocaleString("id-ID")} titik
                    {wilayahAktifObj ? ` di Kec. ${wilayahAktifObj.nama}` : " di Kota Semarang"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {wilayahAktifObj && (
                    <button
                      type="button"
                      onClick={() => pilihDaerah("semua")}
                      className="cursor-pointer whitespace-nowrap rounded-full bg-subtle px-2.5 py-1 text-xs font-semibold text-brand transition-colors hover:bg-selection-bg"
                    >
                      Semua daerah
                    </button>
                  )}
                  <MenuUrutan id="urutan-daftar-peta" nilai={urutan} onPilih={setUrutan} opsi={OPSI_URUTAN} />
                </div>
              </div>
              <ul className="max-h-[520px] flex-1 divide-y divide-border overflow-y-auto overscroll-contain lg:max-h-none">
                {daftarTerlihat.map((item, idx) => {
                  const aktif = terpilih?.kode === item.kode;
                  const selesai = adalahSelesai(item.status);
                  return (
                    <li key={item.kode} className="animate-ganti" style={{ animationDelay: `${Math.min(idx, 8) * 40}ms` }}>
                      <button
                        ref={(el) => {
                          if (el) refItemDaftar.current.set(item.kode, el);
                          else refItemDaftar.current.delete(item.kode);
                        }}
                        type="button"
                        onClick={() => pilihTitikDanBukaPopup(item.kode, true)}
                        onMouseEnter={() => setKodeDisorot(item.kode)}
                        onMouseLeave={() => setKodeDisorot((k) => (k === item.kode ? null : k))}
                        onFocus={() => setKodeDisorot(item.kode)}
                        onBlur={() => setKodeDisorot((k) => (k === item.kode ? null : k))}
                        aria-pressed={aktif}
                        className={cn(
                          "group relative flex w-full cursor-pointer gap-3 px-4 py-3 text-left transition-colors duration-200",
                          aktif ? "bg-selection-bg" : "hover:bg-subtle/70",
                        )}
                      >
                        {aktif && <span className="absolute inset-y-0 left-0 w-[3px] bg-brand" aria-hidden="true" />}
                        <FotoMini src={item.fotoUrl ?? `/api/foto-publik/${encodeURIComponent(item.kode)}/sebelum`} />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center justify-between gap-2">
                            <span className="text-[11.5px] font-semibold tabular-nums text-fg-muted">{item.kode}</span>
                            <StatusBadgePublik status={item.status} belumTerverifikasi={item.belumTerverifikasi} />
                          </span>
                          <JudulAduan
                            className="mt-1"
                            kategori={item.kategoriNama}
                            jenis={item.jenisKerusakan}
                            laporanUlang={item.dilaporkanUlang}
                            kelasJudul="text-[14.5px] transition-colors group-hover:text-brand"
                          />
                          <span className="mt-0.5 flex min-w-0 items-center gap-1 text-[12.5px] text-fg-muted-strong">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-fg-muted" aria-hidden="true" />
                            <span className="truncate">{item.alamat ?? "Kota Semarang"}</span>
                          </span>
                          {/* Urgensi + dukungan + umur: satu baris metadata tenang tanpa badge pil tambahan */}
                          <span className="mt-2 flex items-center justify-between gap-2 text-[11.5px] tabular-nums text-fg-muted">
                            <span className="truncate">
                              {item.jumlahPelapor} pelapor · {umurLaporanPublik(item.dibuatPada ?? null, waktuReferensiMs)}
                            </span>
                            {!selesai && (
                              <span
                                className={cn(
                                  "shrink-0",
                                  item.tingkat === "kritis"
                                    ? "font-semibold text-prioritas-kritis-fg"
                                    : item.tingkat === "tinggi"
                                      ? "font-semibold text-prioritas-tinggi-fg"
                                      : "font-medium text-fg-muted-strong",
                                )}
                              >
                                {labelTingkatPendek(item.tingkat)}
                                {item.skorPrioritas != null ? ` · ${Math.round(item.skorPrioritas)}` : ""}
                              </span>
                            )}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
                {masihAdaBerikutnya && (
                  <li className="p-3">
                    <button
                      type="button"
                      onClick={() => setBatasDaftar((b) => b + HALAMAN_UKURAN)}
                      className="inline-flex h-9 w-full cursor-pointer items-center justify-center rounded-control border border-border bg-card text-sm font-semibold text-brand transition-colors hover:bg-subtle"
                    >
                      Tampilkan {Math.min(HALAMAN_UKURAN, tersaring.length - batasDaftar)} lagi
                    </button>
                  </li>
                )}
              </ul>
              <div className="border-t border-border px-4 py-3">
                <Link
                  href={mode === "warga" ? "/warga/semua-laporan" : "/aduan"}
                  className="group inline-flex items-center gap-1.5 text-[13px] font-semibold text-brand"
                >
                  Buka daftar lengkap &amp; pencarian
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        )}
      </section>
      </div>
    </div>
    </KonteksModePeta.Provider>
  );
}

/** Ringkasan urgensi di header peta: bar bertumpuk + jumlah per tingkat, warna sama dengan pin peta. */
function KartuUrgensiPeta({ items }: { items: ItemPetaPublik[] }) {
  const mode = React.useContext(KonteksModePeta);
  const aktif = items.filter((i) => !adalahSelesai(i.status));
  const hitung = URUTAN_URGENSI.map((t) => ({ t, n: aktif.filter((i) => i.tingkat === t).length }));
  const total = aktif.length;
  const [sorot, setSorot] = React.useState<string | null>(null);
  // Abu "rendah" pin terlalu gelap di latar navy; versi terang hanya untuk kartu ini.
  const warna = (t: (typeof URUTAN_URGENSI)[number]) => (t === "rendah" ? "#A3B1C6" : WARNA_URGENSI[t]);
  return (
    <div className="hidden w-[400px] rounded-[18px] bg-white/[0.08] p-5 ring-1 ring-white/15 lg:block">
      <div className="flex items-baseline justify-between gap-3 whitespace-nowrap">
        <p className="text-[13px] font-semibold text-white">Urgensi aduan berjalan</p>
        <p className="text-[12px] text-white/65 tabular-nums">{total.toLocaleString("id-ID")} titik belum selesai</p>
      </div>
      <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
        {hitung.map(({ t, n }, i) =>
          n > 0 ? (
            <motion.span
              key={t}
              className="h-full border-r-2 border-[#173A73] last:border-r-0 transition-opacity duration-200"
              style={{ background: warna(t), opacity: sorot && sorot !== t ? 0.35 : 1 }}
              initial={{ width: 0 }}
              animate={{ width: `${(n / Math.max(1, total)) * 100}%` }}
              transition={{ duration: 0.8, delay: 0.35 + i * 0.1, ease: [0.22, 1, 0.36, 1] }}
            />
          ) : null,
        )}
      </div>
      <ul className="mt-3 grid grid-cols-4 gap-2">
        {hitung.map(({ t, n }) => (
          <li
            key={t}
            onMouseEnter={() => setSorot(t)}
            onMouseLeave={() => setSorot(null)}
            className={cn("rounded-control px-2 py-1.5 transition-colors", sorot === t ? "bg-white/10" : "")}
          >
            <span className="flex items-center gap-1.5 text-[11.5px] text-white/70">
              <span className="h-2 w-2 rounded-full" style={{ background: warna(t) }} aria-hidden="true" />
              {LABEL_URGENSI[t]}
            </span>
            <span className="mt-0.5 block text-[17px] font-bold tabular-nums text-white">{n}</span>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex justify-end border-t border-white/10 pt-3">
        <Link
          href={mode === "warga" ? "/warga/semua-laporan" : "/aduan"}
          className="group inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-control bg-oranye px-3.5 text-[13px] font-semibold text-white transition-colors hover:bg-oranye-strong"
        >
          Daftar &amp; pencarian aduan
          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}

/** Foto kecil di daftar aduan; bila gagal dimuat tampil ikon kamera. */
function FotoMini({ src }: { src: string }) {
  const [gagal, setGagal] = React.useState(false);
  return (
    <span className="relative grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-[8px] bg-subtle text-fg-muted">
      {gagal ? (
        <MapPin className="h-5 w-5 opacity-60" aria-hidden="true" />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- route foto publik, ukuran kecil
        <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" onError={() => setGagal(true)} />
      )}
    </span>
  );
}
