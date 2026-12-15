"use client";

import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import { GERAK_POPUP_PETA } from "@/components/gerak/gerak-popup-peta";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ChevronRight, Download, MapPin, Search, SearchX } from "lucide-react";
import type { AduanAdmin, LaporanAdmin } from "@/server/dal/admin-daftar";
import type { StatusLaporan } from "@/server/dal/laporan";
import { STATUS_ADUAN, type StatusAduan } from "@/domain/status";
import type { TingkatPrioritas } from "@/domain/prioritas";
import { useTingkatPrioritas } from "@/components/ambang-prioritas";
import { getTampilanStatus, type VarianStatus } from "@/lib/status-tampilan";
import { Badge, EmptyState, Pagination, PrioritasBadge, Select, Skeleton, StatusBadge } from "@/components/ui";
import { cn } from "@/lib/cn";
import { Thumbnail } from "./thumbnail";
import { PilihPeriode, dalamPeriode, labelPeriode, type Periode } from "./pilih-periode";
import { WARNA_VARIAN } from "./warna-peta";
import { KELAS_HALAMAN_ADMIN, KELAS_KEPALA_TABEL, KELAS_TABEL, KepalaKolom, KepalaUrut, useUrutan, KELAS_WADAH_TABEL } from "./halaman-admin";
import { useKlikBaris } from "./klik-baris";
import { JudulAduan } from "@/components/publik/judul-aduan";

const PetaAduan = dynamic(() => import("./peta-aduan").then((m) => m.PetaAduan), {
  ssr: false,
  loading: () => <Skeleton className="h-[600px] w-full rounded-large" />,
});

type OpdRingkas = { id: string; nama: string; singkatan: string };
type Tampilan = "aduan" | "laporan";
type Mode = "tabel" | "peta";
type KolomAduan = "no" | "kode" | "kategori" | "opd" | "status" | "skor" | "umur" | "target" | "laporan";

const FORMAT_TANGGAL = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });
const FORMAT_WAKTU = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Jakarta" });
const LABEL_PRIORITAS: Record<TingkatPrioritas, string> = { kritis: "Kritis", tinggi: "Tinggi", sedang: "Sedang", rendah: "Rendah" };

const umurHari = (d: Date | string, sekarang: number) => Math.max(0, Math.floor((sekarang - new Date(d).getTime()) / 86_400_000));
const STATUS_SELESAI = new Set(["selesai", "selesai_terverifikasi"]);
const HARI_MS = 86_400_000;
const tanggalWib = (t: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(t);
/** Selisih hari kalender (WIB) target − acuan; negatif = lewat. */
const selisihHari = (target: string, acuan: number) => Math.round((Date.parse(`${target}T00:00:00Z`) - Date.parse(`${tanggalWib(acuan)}T00:00:00Z`)) / HARI_MS);
const FORMAT_TGL_PENDEK = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function SelDilaporkan({ a, sekarang }: { a: AduanAdmin; sekarang: number }) {
  const hari = umurHari(a.dibuatPada, sekarang);
  const selesai = STATUS_SELESAI.has(a.status) && a.selesaiPada;
  const lamaSelesai = selesai ? Math.round((new Date(a.selesaiPada!).getTime() - new Date(a.dibuatPada).getTime()) / HARI_MS) : 0;
  return (
    <>
      <p className="text-fg-muted-strong">{hari === 0 ? "Hari ini" : hari === 1 ? "Kemarin" : `${hari} hari lalu`}</p>
      {selesai && (
        <p className="text-[12px] font-medium text-status-sukses-fg">
          {lamaSelesai < 1 ? "Selesai < 1 hari" : `Selesai dalam ${lamaSelesai} hari`}
        </p>
      )}
    </>
  );
}

function SelTarget({ a, sekarang }: { a: AduanAdmin; sekarang: number }) {
  if (!a.targetSelesai) return <span className="text-fg-muted">{a.status === "ditolak" ? "–" : "Belum ada"}</span>;
  const tgl = FORMAT_TGL_PENDEK.format(Date.parse(`${a.targetSelesai}T00:00:00Z`));
  let ket: React.ReactNode;
  if (STATUS_SELESAI.has(a.status) && a.selesaiPada) {
    const lewat = -selisihHari(a.targetSelesai, new Date(a.selesaiPada).getTime());
    ket = lewat > 0 ? <span className="text-status-bahaya-fg">Telat {lewat} hari</span> : <span className="text-status-sukses-fg">Tepat waktu</span>;
  } else if (a.status === "ditolak") {
    ket = null;
  } else {
    const sisa = selisihHari(a.targetSelesai, sekarang);
    ket =
      sisa < 0 ? (
        <span className="font-semibold text-status-bahaya-fg">Terlambat {-sisa} hari</span>
      ) : sisa === 0 ? (
        <span className="font-semibold text-status-menunggu-fg">Jatuh tempo hari ini</span>
      ) : (
        <span className={sisa <= 2 ? "text-status-menunggu-fg" : "text-fg-muted"}>Sisa {sisa} hari</span>
      );
  }
  return (
    <>
      <p className="text-fg-muted-strong">{tgl}</p>
      {ket && <p className="text-[12px]">{ket}</p>}
    </>
  );
}

/** Status laporan warga (bukan status aduan): label & warna badge. */
function tampilanStatusLaporan(l: LaporanAdmin): { label: string; varian: VarianStatus } {
  const s: StatusLaporan = l.statusLaporan;
  if (s === "jadi_aduan") return { label: l.peran === "utama" ? "Jadi aduan utama" : "Pendukung aduan", varian: "info" };
  if (s === "digabung") return { label: `Digabung ke ${l.aduan?.kode ?? "aduan lain"}`, varian: "dikerjakan" };
  if (s === "menunggu_verifikasi") return { label: "Menunggu verifikasi", varian: "menunggu" };
  if (s === "menunggu_ai") return { label: "Menunggu cek AI", varian: "menunggu" };
  return { label: l.alasanTolak ? `Ditolak · ${l.alasanTolak}` : "Ditolak", varian: "bahaya" };
}

const STATUS_LAPORAN_OPSI: { value: StatusLaporan; label: string }[] = [
  { value: "menunggu_ai", label: "Menunggu cek AI" },
  { value: "menunggu_verifikasi", label: "Menunggu verifikasi" },
  { value: "jadi_aduan", label: "Jadi aduan" },
  { value: "digabung", label: "Digabung" },
  { value: "ditolak", label: "Ditolak" },
];

/** Tombol pil berpasangan (Per aduan | Per laporan, Tabel | Peta). */
function PilihanPil<T extends string>({ nilai, opsi, onUbah, label }: { nilai: T; opsi: { value: T; label: string }[]; onUbah: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {opsi.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={nilai === o.value}
          onClick={() => onUbah(o.value)}
          className={cn(
            "h-10 cursor-pointer rounded-full border px-4 text-[14px] font-medium transition-[background-color,border-color,color,transform] duration-[var(--duration-cepat)] active:scale-[0.97]",
            nilai === o.value ? "border-brand bg-brand text-fg-inverse" : "border-border bg-card text-fg hover:border-brand hover:text-brand",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Aduan menunggu verifikasi dibuka di Laporan Masuk (tempat aksinya); selain itu di Detail Aduan. */
function hrefAduan(id: string, status: StatusAduan) {
  return status === "menunggu_verifikasi" ? `/admin/laporan-masuk?id=${id}` : `/admin/aduan/${id}`;
}

const kelasSel = "px-3 py-3 align-middle";
const kelasBaris =
  "group border-b border-border transition-colors duration-[var(--duration-cepat)] last:border-b-0 hover:bg-selection-bg/60 animate-[aduhai-muncul_320ms_var(--ease-out)_both]";

export function DaftarAduan({
  aduan,
  laporan,
  opd,
  opdAwal = "",
  statusAwal = "",
  idTerlambat = [],
}: {
  /** Filter status awal dari tautan (mis. Dashboard): status aduan atau "terlambat". */
  statusAwal?: string;
  /** Aduan yang lewat batas waktu (dihitung server, sama dengan Dashboard). */
  idTerlambat?: string[];
  aduan: AduanAdmin[];
  laporan: LaporanAdmin[];
  opd: OpdRingkas[];
  /** Filter OPD awal (mis. dari tombol Detail di Kinerja OPD). */
  opdAwal?: string;
}) {
  const klikBaris = useKlikBaris();
  const tingkatDari = useTingkatPrioritas();
  const [sekarang] = React.useState(() => Date.now());
  const [tampilan, setTampilan] = React.useState<Tampilan>("aduan");
  const [mode, setMode] = React.useState<Mode>("tabel");
  const [cari, setCari] = React.useState("");
  const [status, setStatus] = React.useState(statusAwal);
  const setTerlambat = React.useMemo(() => new Set(idTerlambat), [idTerlambat]);
  const [opdId, setOpdId] = React.useState(opdAwal);
  const [kategori, setKategori] = React.useState("");
  const [kecamatan, setKecamatan] = React.useState("");
  const [prioritas, setPrioritas] = React.useState("");
  const [periode, setPeriode] = React.useState<Periode>({ jenis: "preset", hari: null });
  const [urut, setUrut] = React.useState<{ kolom: KolomAduan; arah: "naik" | "turun" }>({ kolom: "skor", arah: "turun" });
  const [perHalaman, setPerHalaman] = React.useState(10);
  const [halaman, setHalaman] = React.useState(1);
  const [dipilih, setDipilih] = React.useState<string | null>(null);
  const [idTerlihat, setIdTerlihat] = React.useState<string[] | null>(null);

  const namaOpd = React.useMemo(() => new Map(opd.map((o) => [o.id, o.singkatan])), [opd]);
  const kategoriAda = React.useMemo(() => [...new Set(aduan.map((a) => a.kategoriNama))].sort(), [aduan]);
  const kecamatanAda = React.useMemo(() => [...new Set(aduan.map((a) => a.kecamatanNama).filter((k): k is string => !!k))].sort(), [aduan]);
  const q = cari.trim().toLowerCase();

  // ─── Per aduan ───
  const aduanTersaring = React.useMemo(
    () =>
      aduan
        .filter((a) => !status || (status === "terlambat" ? setTerlambat.has(a.id) : a.status === status))
        .filter((a) => !opdId || (opdId === "belum" ? !a.opdId : a.opdId === opdId))
        .filter((a) => !kategori || a.kategoriNama === kategori)
        .filter((a) => !kecamatan || a.kecamatanNama === kecamatan)
        .filter((a) => !prioritas || tingkatDari(a.skorPrioritas) === prioritas)
        .filter((a) => dalamPeriode(a.dibuatPada, periode, sekarang))
        .filter((a) => !q || a.kode.toLowerCase().includes(q) || a.kategoriNama.toLowerCase().includes(q) || !!a.jenisKerusakan?.toLowerCase().includes(q) || a.alamat?.toLowerCase().includes(q)),
    [aduan, status, opdId, kategori, kecamatan, prioritas, periode, q, sekarang, tingkatDari, setTerlambat],
  );
  const nomorAduan = React.useMemo(() => new Map(aduan.map((a, i) => [a.id, i + 1])), [aduan]);
  const kunci: Record<KolomAduan, (a: AduanAdmin) => string | number> = {
    no: (a) => nomorAduan.get(a.id) ?? 0,
    kode: (a) => a.kode,
    kategori: (a) => a.kategoriNama,
    opd: (a) => (a.opdId ? (namaOpd.get(a.opdId) ?? "") : "~"),
    status: (a) => getTampilanStatus(a.status).label,
    skor: (a) => a.skorPrioritas,
    umur: (a) => -new Date(a.dibuatPada).getTime(),
    // Tanpa target ditaruh paling akhir saat diurutkan naik (paling mendesak dulu).
    target: (a) => (a.targetSelesai ? Date.parse(a.targetSelesai) : Number.MAX_SAFE_INTEGER),
    laporan: (a) => a.jumlahLaporan,
  };
  const aduanUrut = [...aduanTersaring].sort((x, y) => {
    const a = kunci[urut.kolom](x);
    const b = kunci[urut.kolom](y);
    const h = typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b), "id");
    return urut.arah === "naik" ? h : -h;
  });

  // ─── Per laporan ───
  const laporanSaring = laporan
    .filter((l) => !status || l.statusLaporan === status)
    .filter((l) => !kategori || l.kategoriNama === kategori)
    .filter((l) => dalamPeriode(l.dibuatPada, periode, sekarang))
    .filter((l) => !q || l.kode.toLowerCase().includes(q) || l.alamat?.toLowerCase().includes(q) || l.aduan?.kode.toLowerCase().includes(q));

  const { urut: urutLaporan, ubah: ubahUrutLaporan, terurut: laporanTersaring, nomor: nomorLaporan } = useUrutan(
    laporanSaring,
    { kolom: "masuk", arah: "turun" },
    {
      kode: (l) => l.kode,
      laporan: (l) => l.kategoriNama,
      pelapor: (l) => l.pelaporSamaran,
      masuk: (l) => new Date(l.dibuatPada).getTime(),
      status: (l) => tampilanStatusLaporan(l).label,
      aduan: (l) => l.aduan?.kode,
    },
    ["masuk"],
    laporan,
  );

  const jumlahBaris = tampilan === "aduan" ? aduanUrut.length : laporanTersaring.length;
  const totalHalaman = Math.max(1, Math.ceil(jumlahBaris / perHalaman));
  const hal = Math.min(halaman, totalHalaman);
  const mulai = (hal - 1) * perHalaman;

  const ubah = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setHalaman(1);
  };
  function gantiTampilan(t: Tampilan) {
    setTampilan(t);
    setStatus("");
    setHalaman(1);
    if (t === "laporan") setMode("tabel");
  }
  function hapusSaringan() {
    setCari("");
    setStatus("");
    setOpdId("");
    setKategori("");
    setKecamatan("");
    setPrioritas("");
    setPeriode({ jenis: "preset", hari: null });
    setHalaman(1);
  }
  const adaSaringan = !!(q || status || opdId || kategori || kecamatan || prioritas || periode.jenis === "rentang" || periode.hari !== null);

  function unduhCsv() {
    const sel = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const baris =
      tampilan === "aduan"
        ? [
            ["No. aduan", "Kategori", "Alamat", "Kecamatan", "OPD", "Status", "Skor prioritas", "Tingkat", "Jumlah laporan", "Masuk"],
            ...aduanUrut.map((a) => [a.kode, a.kategoriNama, a.alamat ?? "", a.kecamatanNama ?? "", a.opdId ? (namaOpd.get(a.opdId) ?? "") : "", getTampilanStatus(a.status).label, a.skorPrioritas, LABEL_PRIORITAS[tingkatDari(a.skorPrioritas)], a.jumlahLaporan, FORMAT_TANGGAL.format(new Date(a.dibuatPada))]),
          ]
        : [
            ["No. laporan", "Kategori", "Alamat", "Pelapor", "Masuk", "Status laporan", "Aduan"],
            ...laporanTersaring.map((l) => [l.kode, l.kategoriNama ?? "", l.alamat ?? "", `Warga #${l.pelaporSamaran}`, FORMAT_WAKTU.format(new Date(l.dibuatPada)), tampilanStatusLaporan(l).label, l.aduan?.kode ?? ""]),
          ];
    const blob = new Blob(["﻿" + baris.map((b) => b.map(sel).join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const el = document.createElement("a");
    el.href = url;
    el.download = `daftar-${tampilan}-${new Date().toISOString().slice(0, 10)}.csv`;
    el.click();
    URL.revokeObjectURL(url);
  }

  const kelasFilter = "!w-[192px] [&>button]:h-10";
  const aduanDiArea = idTerlihat ? aduanTersaring.filter((a) => idTerlihat.includes(a.id)) : aduanTersaring;
  const aduanDipilih = aduanTersaring.find((a) => a.id === dipilih) ?? null;

  return (
    <div className={KELAS_HALAMAN_ADMIN}>
      {/* Judul + Per aduan/Per laporan + Unduh */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold leading-tight tracking-tight text-fg">Daftar Aduan</h1>
          <p className="mt-1.5 text-[15px] text-fg-muted-strong">
            {tampilan === "aduan" ? "Semua aduan beserta status penanganannya." : "Setiap laporan warga, termasuk yang digabung ke aduan lain atau ditolak."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <PilihanPil label="Tampilan daftar" nilai={tampilan} onUbah={gantiTampilan} opsi={[{ value: "aduan", label: "Per aduan" }, { value: "laporan", label: "Per laporan" }]} />
          <button
            type="button"
            onClick={unduhCsv}
            disabled={jumlahBaris === 0}
            className="group inline-flex h-10 cursor-pointer items-center gap-2 rounded-control border border-border bg-card px-4 text-[14px] font-semibold text-fg transition-[background-color,border-color,transform] hover:border-brand hover:bg-brand-soft hover:text-brand active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-4 w-4 transition-transform group-hover:translate-y-0.5" strokeWidth={2} aria-hidden="true" />
            Unduh CSV
          </button>
        </div>
      </div>

      {/* Saringan + Tabel/Peta + baris */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <label className="relative w-full sm:w-[280px]">
            <span className="sr-only">Cari</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted" strokeWidth={2} aria-hidden="true" />
            <input
              value={cari}
              onChange={(e) => ubah(setCari)(e.target.value)}
              placeholder={tampilan === "aduan" ? "Cari nomor aduan atau alamat…" : "Cari nomor laporan atau alamat…"}
              className="h-10 w-full rounded-control border border-border bg-card pl-9 pr-3 text-[14px] text-fg placeholder:text-fg-muted transition-colors hover:border-border-control focus:border-brand focus:shadow-[inset_0_0_0_0.5px_var(--color-brand)] focus:outline-none"
            />
          </label>
          <Select
            className={kelasFilter}
            value={status}
            placeholder="Status: Semua"
            onValueChange={ubah(setStatus)}
            options={[
              { value: "", label: "Status: Semua" },
              ...(tampilan === "aduan"
                ? [
                    { value: "terlambat", label: `Lewat batas waktu (${idTerlambat.length})` },
                    ...STATUS_ADUAN.map((s) => ({ value: s, label: getTampilanStatus(s as StatusAduan).label })),
                  ]
                : STATUS_LAPORAN_OPSI),
            ]}
          />
          {tampilan === "aduan" && (
            <Select
              className={kelasFilter}
              value={opdId}
              placeholder="OPD: Semua"
              onValueChange={ubah(setOpdId)}
              options={[{ value: "", label: "OPD: Semua" }, { value: "belum", label: "Belum didisposisikan" }, ...opd.map((o) => ({ value: o.id, label: o.nama }))]}
            />
          )}
          <Select
            className={kelasFilter}
            value={kategori}
            placeholder="Kategori: Semua"
            cari
            onValueChange={ubah(setKategori)}
            options={[{ value: "", label: "Kategori: Semua" }, ...kategoriAda.map((k) => ({ value: k, label: k }))]}
          />
          {tampilan === "aduan" && (
            <>
              <Select
                className={kelasFilter}
                value={kecamatan}
                placeholder="Kecamatan: Semua"
                cari
                onValueChange={ubah(setKecamatan)}
                options={[{ value: "", label: "Kecamatan: Semua" }, ...kecamatanAda.map((k) => ({ value: k, label: k }))]}
              />
              <Select
                className={kelasFilter}
                value={prioritas}
                placeholder="Prioritas: Semua"
                onValueChange={ubah(setPrioritas)}
                options={[{ value: "", label: "Prioritas: Semua" }, ...(["kritis", "tinggi", "sedang", "rendah"] as const).map((p) => ({ value: p, label: LABEL_PRIORITAS[p] }))]}
              />
            </>
          )}
          <PilihPeriode nilai={periode} onUbah={ubah(setPeriode)} />
          {adaSaringan && (
            <button type="button" onClick={hapusSaringan} className="h-10 cursor-pointer rounded-control px-3 text-[14px] font-semibold text-brand transition-colors hover:bg-brand-soft">
              Hapus saringan
            </button>
          )}
        </div>
        <div className="flex items-center gap-3">
          {tampilan === "aduan" && (
            <PilihanPil label="Mode tampilan" nilai={mode} onUbah={setMode} opsi={[{ value: "tabel", label: "Tabel" }, { value: "peta", label: "Peta" }]} />
          )}
          {mode === "tabel" && (
            <div className="flex items-center gap-2 text-[14px] text-fg-muted-strong">
              Tampilkan
              <Select
                className="!w-[76px] [&>button]:h-10"
                value={String(perHalaman)}
                onValueChange={(v) => {
                  setPerHalaman(Number(v));
                  setHalaman(1);
                }}
                options={[10, 20, 50].map((n) => ({ value: String(n), label: String(n) }))}
              />
              baris
            </div>
          )}
        </div>
      </div>

      {/* Isi */}
      {mode === "peta" && tampilan === "aduan" ? (
        <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
          <div className="flex max-h-[600px] flex-col overflow-hidden rounded-large border border-border bg-card shadow-card">
            <p className="flex items-baseline justify-between border-b border-border px-4 py-3 text-[14px] font-semibold text-fg">
              {aduanDiArea.length} aduan di area peta
              <span className="text-[12.5px] font-normal text-fg-muted">dari {aduanTersaring.length}</span>
            </p>
            <ul className="flex-1 overflow-y-auto p-1.5">
              {aduanDiArea.length === 0 && <li className="px-3 py-8 text-center text-[13.5px] text-fg-muted">Geser atau perkecil peta untuk melihat aduan.</li>}
              {aduanDiArea.map((a) => (
                <li key={a.id}>
                  <button
                    type="button"
                    onClick={() => setDipilih(a.id)}
                    aria-current={dipilih === a.id ? "true" : undefined}
                    className={cn(
                      "group flex w-full cursor-pointer items-center gap-3 rounded-card border p-2 text-left transition-colors",
                      dipilih === a.id ? "border-selection-border bg-selection-bg" : "border-transparent hover:bg-subtle",
                    )}
                  >
                    <Thumbnail url={a.fotoUrl} ukuran="kecil" />
                    <span className="min-w-0 flex-1">
                      <JudulAduan kategori={a.kategoriNama} jenis={a.jenisKerusakan} kelasJudul="text-[13.5px] font-semibold" />
                      <span className="block truncate text-[12px] text-fg-muted">
                        {a.alamat ?? "-"}
                        {a.kecamatanNama ? ` · Kec. ${a.kecamatanNama}` : ""}
                      </span>
                      <span className="mt-1 flex flex-wrap gap-1">
                        <PrioritasBadge skor={a.skorPrioritas} className="h-5 px-2 text-[11px]" />
                        <StatusBadge status={a.status} className="h-5 px-2 text-[11px]" />
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <div className="relative h-[600px]">
            <PetaAduan
              legendaStatus
              tampilkanSelesai={status === "selesai" || status === "selesai_terverifikasi"}
              aduan={aduanTersaring}
              dipilih={dipilih}
              onPilih={setDipilih}
              onAreaBerubah={setIdTerlihat}
            />
            <AnimatePresence>{aduanDipilih && (
              <motion.div key={aduanDipilih.id} {...GERAK_POPUP_PETA} className="absolute bottom-4 right-4 z-10 w-[280px] rounded-card border border-border bg-card p-3 shadow-[0_16px_32px_-12px_rgb(15_44_89/0.35)]">
                <div className="aspect-[16/9] overflow-hidden rounded-control bg-subtle">
                  {aduanDipilih.fotoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={aduanDipilih.fotoUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <span className="flex h-full items-center justify-center text-[12.5px] text-fg-muted">Foto belum tersedia</span>
                  )}
                </div>
                <p className="mt-2.5 text-[14.5px] font-semibold text-fg">{aduanDipilih.kategoriNama}</p>
                <p className="flex items-start gap-1 text-[12.5px] text-fg-muted">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                  {aduanDipilih.alamat ?? "-"}
                  {aduanDipilih.kecamatanNama ? ` · Kec. ${aduanDipilih.kecamatanNama}` : ""}
                </p>
                <div className="mt-2 flex flex-wrap gap-1">
                  <PrioritasBadge skor={aduanDipilih.skorPrioritas} className="h-5 px-2 text-[11px]" />
                  <StatusBadge status={aduanDipilih.status} className="h-5 px-2 text-[11px]" />
                </div>
                <p className="mt-2 text-[12.5px] text-fg-muted-strong">
                  {aduanDipilih.kode} · {aduanDipilih.opdId ? (namaOpd.get(aduanDipilih.opdId) ?? "-") : "Belum didisposisikan"} · umur {umurHari(aduanDipilih.dibuatPada, sekarang)} hari
                </p>
                <Link
                  href={hrefAduan(aduanDipilih.id, aduanDipilih.status)}
                  className="mt-3 flex h-9 items-center justify-center rounded-control bg-brand text-[13.5px] font-semibold text-fg-inverse transition-[background-color,transform] hover:bg-brand-hover active:scale-[0.98]"
                >
                  {aduanDipilih.status === "menunggu_verifikasi" ? "Verifikasi sekarang" : "Buka detail"}
                </Link>
              </motion.div>
            )}</AnimatePresence>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[12.5px] text-fg-muted-strong lg:col-start-2">
            {(["menunggu", "info", "dikerjakan", "sukses", "bahaya"] as VarianStatus[]).map((v) => (
              <span key={v} className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: WARNA_VARIAN[v] }} aria-hidden="true" />
                {{ menunggu: "Menunggu", info: "Didisposisikan", dikerjakan: "Dikerjakan", sukses: "Selesai", bahaya: "Ditolak / foto ulang", eskalasi: "" }[v]}
              </span>
            ))}
            <span className="inline-flex items-center gap-1.5">
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-brand text-[9px] font-bold text-fg-inverse" aria-hidden="true">
                n
              </span>
              Klaster (klik untuk memperbesar)
            </span>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-large border border-border bg-card shadow-card">
          {jumlahBaris === 0 ? (
            <EmptyState
              className="m-4 border-0"
              ikon={<SearchX className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />}
              judul={adaSaringan ? "Tidak ada data yang cocok" : "Belum ada data"}
              deskripsi={adaSaringan ? `Ubah kata kunci atau saringan (periode: ${labelPeriode(periode)}).` : "Data dari warga akan tampil di sini."}
            />
          ) : (
            <>
              <div>
                {tampilan === "aduan" ? (
                  <div className={KELAS_WADAH_TABEL}><table className={KELAS_TABEL}>
                    <thead className={KELAS_KEPALA_TABEL}>
                      <tr>
                        <KepalaUrut label="No." kolom="no" urut={urut} onUrut={(k) => setUrut((u) => ({ kolom: k, arah: u.kolom === k && u.arah === "naik" ? "turun" : "naik" }))} className="w-16" />
                        <KepalaUrut label="No. aduan" kolom="kode" urut={urut} onUrut={(k) => setUrut((u) => ({ kolom: k, arah: u.kolom === k && u.arah === "naik" ? "turun" : "naik" }))} />
                        <KepalaKolom>Foto</KepalaKolom>
                        <KepalaUrut label="Aduan & lokasi" kolom="kategori" urut={urut} onUrut={(k) => setUrut((u) => ({ kolom: k, arah: u.kolom === k && u.arah === "naik" ? "turun" : "naik" }))} />
                        <KepalaUrut label="OPD" kolom="opd" urut={urut} onUrut={(k) => setUrut((u) => ({ kolom: k, arah: u.kolom === k && u.arah === "naik" ? "turun" : "naik" }))} />
                        <KepalaUrut label="Status" kolom="status" urut={urut} onUrut={(k) => setUrut((u) => ({ kolom: k, arah: u.kolom === k && u.arah === "naik" ? "turun" : "naik" }))} />
                        <KepalaUrut label="Skor prioritas" kolom="skor" urut={urut} onUrut={(k) => setUrut((u) => ({ kolom: k, arah: u.kolom === k && u.arah === "turun" ? "naik" : "turun" }))} />
                        <KepalaUrut label="Dilaporkan" kolom="umur" urut={urut} onUrut={(k) => setUrut((u) => ({ kolom: k, arah: u.kolom === k && u.arah === "naik" ? "turun" : "naik" }))} />
                        <KepalaUrut label="Target" kolom="target" urut={urut} onUrut={(k) => setUrut((u) => ({ kolom: k, arah: u.kolom === k && u.arah === "naik" ? "turun" : "naik" }))} />
                        <KepalaUrut label="Laporan" kolom="laporan" urut={urut} onUrut={(k) => setUrut((u) => ({ kolom: k, arah: u.kolom === k && u.arah === "turun" ? "naik" : "turun" }))} />
                        <th scope="col" className="w-10 px-2" aria-label="Aksi" />
                      </tr>
                    </thead>
                    <tbody>
                      {aduanUrut.slice(mulai, mulai + perHalaman).map((a, i) => (
                        <tr key={a.id} style={{ animationDelay: `${Math.min(i, 10) * 25}ms` }} {...klikBaris(hrefAduan(a.id, a.status))} className={cn(kelasBaris, "cursor-pointer")}>
                          <td className={cn(kelasSel, "tabular-nums text-fg-muted")}>{nomorAduan.get(a.id)}</td>
                          <td className={cn(kelasSel, "whitespace-nowrap font-medium tabular-nums text-fg")}>{a.kode}</td>
                          <td className={cn(kelasSel, "py-2.5")}>
                            <Thumbnail url={a.fotoUrl} ukuran="kecil" />
                          </td>
                          <td className={kelasSel}>
                            <p className="font-medium text-fg">{a.jenisKerusakan ?? a.kategoriNama}</p>
                            <p className="line-clamp-2 text-[12px] text-fg-muted">
                              {a.alamat ?? "-"}
                              {a.kecamatanNama ? `, Kec. ${a.kecamatanNama}` : ""}
                            </p>
                          </td>
                          <td className={cn(kelasSel, "text-fg-muted-strong")}>{a.opdId ? (namaOpd.get(a.opdId) ?? "-") : "-"}</td>
                          <td className={kelasSel}>
                            <StatusBadge status={a.status} />
                          </td>
                          <td className={kelasSel}>
                            <PrioritasBadge skor={a.skorPrioritas} />
                          </td>
                          <td className={cn(kelasSel, "whitespace-nowrap")}>
                            <SelDilaporkan a={a} sekarang={sekarang} />
                          </td>
                          <td className={cn(kelasSel, "whitespace-nowrap")}>
                            <SelTarget a={a} sekarang={sekarang} />
                          </td>
                          <td className={cn(kelasSel, "tabular-nums text-fg-muted-strong")}>
                            {a.jumlahLaporan > 1 ? `${a.jumlahLaporan} (1+${a.jumlahLaporan - 1})` : a.jumlahLaporan}
                          </td>
                          <td className="px-2 py-3">
                            <Link
                              href={hrefAduan(a.id, a.status)}
                              aria-label={a.status === "menunggu_verifikasi" ? `Verifikasi ${a.kode}` : `Detail ${a.kode}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-control text-fg-muted transition-[background-color,color,transform] hover:bg-brand-soft hover:text-brand group-hover:translate-x-0.5"
                            >
                              <ChevronRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table></div>
                ) : (
                  <div className={KELAS_WADAH_TABEL}><table className={KELAS_TABEL}>
                    <thead className={KELAS_KEPALA_TABEL}>
                      <tr>
                        <KepalaUrut label="No." kolom="no" urut={urutLaporan} onUrut={ubahUrutLaporan} className="w-16" />
                        <KepalaUrut label="No. laporan" kolom="kode" urut={urutLaporan} onUrut={ubahUrutLaporan} />
                        <KepalaKolom>Foto</KepalaKolom>
                        <KepalaUrut label="Laporan & lokasi" kolom="laporan" urut={urutLaporan} onUrut={ubahUrutLaporan} />
                        <KepalaUrut label="Pelapor" kolom="pelapor" urut={urutLaporan} onUrut={ubahUrutLaporan} />
                        <KepalaUrut label="Masuk" kolom="masuk" urut={urutLaporan} onUrut={ubahUrutLaporan} />
                        <KepalaUrut label="Status laporan" kolom="status" urut={urutLaporan} onUrut={ubahUrutLaporan} />
                        <KepalaUrut label="Aduan" kolom="aduan" urut={urutLaporan} onUrut={ubahUrutLaporan} />
                      </tr>
                    </thead>
                    <tbody>
                      {laporanTersaring.slice(mulai, mulai + perHalaman).map((l, i) => {
                        const st = tampilanStatusLaporan(l);
                        return (
                          <tr key={l.id} style={{ animationDelay: `${Math.min(i, 10) * 25}ms` }} {...(l.aduan ? klikBaris(hrefAduan(l.aduan.id, l.aduan.status)) : {})} className={cn(kelasBaris, l.aduan && "cursor-pointer")}>
                            <td className={cn(kelasSel, "tabular-nums text-fg-muted")}>{nomorLaporan(l)}</td>
                            <td className={cn(kelasSel, "whitespace-nowrap font-medium tabular-nums text-fg")}>{l.kode}</td>
                            <td className={cn(kelasSel, "py-2.5")}>
                              <Thumbnail url={l.fotoUrl} ukuran="kecil" />
                            </td>
                            <td className={kelasSel}>
                              <p className="font-medium text-fg">{l.kategoriNama ?? "Belum dikategorikan"}</p>
                              <p className="line-clamp-2 text-[12px] text-fg-muted">{l.alamat ?? "-"}</p>
                            </td>
                            <td className={cn(kelasSel, "whitespace-nowrap text-fg-muted-strong")}>Warga #{l.pelaporSamaran}</td>
                            <td className={cn(kelasSel, "text-fg-muted-strong")}>{FORMAT_WAKTU.format(new Date(l.dibuatPada))}</td>
                            <td className={kelasSel}>
                              <Badge tone={st.varian} className="whitespace-normal text-left">
                                {st.label}
                              </Badge>
                            </td>
                            <td className={cn(kelasSel, "whitespace-nowrap")}>
                              {l.aduan ? (
                                <Link href={hrefAduan(l.aduan.id, l.aduan.status)} className="font-semibold text-brand underline-offset-4 hover:underline">
                                  {l.aduan.kode}
                                </Link>
                              ) : (
                                <span className="text-fg-muted">-</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table></div>
                )}
              </div>
              <Pagination halaman={hal} totalHalaman={totalHalaman} mulai={mulai + 1} selesai={Math.min(mulai + perHalaman, jumlahBaris)} totalItem={jumlahBaris} onPindah={setHalaman} />
            </>
          )}
        </div>
      )}
    </div>
  );
}
