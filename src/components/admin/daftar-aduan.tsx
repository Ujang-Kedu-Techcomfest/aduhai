"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronRight, Download, Search, SearchX } from "lucide-react";
import type { AduanRingkas } from "@/server/dal/aduan";
import { STATUS_ADUAN, type StatusAduan } from "@/domain/status";
import { tingkatPrioritas, type TingkatPrioritas } from "@/domain/prioritas";
import { getTampilanStatus } from "@/lib/status-tampilan";
import { EmptyState, Pagination, PrioritasBadge, Select, StatusBadge } from "@/components/ui";
import { cn } from "@/lib/cn";

type OpdRingkas = { id: string; nama: string; singkatan: string };
type Kolom = "kode" | "kategori" | "opd" | "status" | "skor" | "umur";

const FORMAT_TANGGAL = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });
const LABEL_PRIORITAS: Record<TingkatPrioritas, string> = { kritis: "Kritis", tinggi: "Tinggi", sedang: "Sedang", rendah: "Rendah" };

function umurHari(d: Date | string, sekarang: number) {
  return Math.max(0, Math.floor((sekarang - new Date(d).getTime()) / 86_400_000));
}

/** Kolom bisa diurutkan: klik untuk naik/turun, ikon menunjukkan arah aktif. */
function KepalaUrut({
  label,
  kolom,
  aktif,
  arah,
  onUrut,
  className,
}: {
  label: string;
  kolom: Kolom;
  aktif: Kolom;
  arah: "naik" | "turun";
  onUrut: (k: Kolom) => void;
  className?: string;
}) {
  const ini = aktif === kolom;
  const Ikon = !ini ? ArrowUpDown : arah === "naik" ? ArrowUp : ArrowDown;
  return (
    <th scope="col" aria-sort={ini ? (arah === "naik" ? "ascending" : "descending") : "none"} className={cn("px-4 py-3 text-left font-semibold", className)}>
      <button
        type="button"
        onClick={() => onUrut(kolom)}
        className={cn("group inline-flex cursor-pointer items-center gap-1.5 transition-colors hover:text-fg", ini ? "text-fg" : "text-fg-muted-strong")}
      >
        {label}
        <Ikon className={cn("h-3.5 w-3.5 transition-transform", ini ? "text-brand" : "text-fg-muted group-hover:text-fg")} strokeWidth={2} aria-hidden="true" />
      </button>
    </th>
  );
}

export function DaftarAduan({ aduan, opd }: { aduan: AduanRingkas[]; opd: OpdRingkas[] }) {
  const [sekarang] = React.useState(() => Date.now());
  const [cari, setCari] = React.useState("");
  const [status, setStatus] = React.useState("");
  const [opdId, setOpdId] = React.useState("");
  const [kategori, setKategori] = React.useState("");
  const [prioritas, setPrioritas] = React.useState("");
  const [urut, setUrut] = React.useState<{ kolom: Kolom; arah: "naik" | "turun" }>({ kolom: "skor", arah: "turun" });
  const [perHalaman, setPerHalaman] = React.useState(10);
  const [halaman, setHalaman] = React.useState(1);

  const namaOpd = React.useMemo(() => new Map(opd.map((o) => [o.id, o.singkatan])), [opd]);
  const kategoriAda = React.useMemo(() => [...new Set(aduan.map((a) => a.kategoriNama))].sort(), [aduan]);

  const q = cari.trim().toLowerCase();
  const tersaring = aduan
    .filter((a) => !status || a.status === status)
    .filter((a) => !opdId || (opdId === "belum" ? !a.opdId : a.opdId === opdId))
    .filter((a) => !kategori || a.kategoriNama === kategori)
    .filter((a) => !prioritas || tingkatPrioritas(a.skorPrioritas) === prioritas)
    .filter((a) => !q || a.kode.toLowerCase().includes(q) || a.kategoriNama.toLowerCase().includes(q) || a.alamat?.toLowerCase().includes(q));

  const kunci: Record<Kolom, (a: AduanRingkas) => string | number> = {
    kode: (a) => a.kode,
    kategori: (a) => a.kategoriNama,
    opd: (a) => (a.opdId ? (namaOpd.get(a.opdId) ?? "") : "~"),
    status: (a) => getTampilanStatus(a.status).label,
    skor: (a) => a.skorPrioritas,
    umur: (a) => -new Date(a.dibuatPada).getTime(),
  };
  const urutan = [...tersaring].sort((x, y) => {
    const a = kunci[urut.kolom](x);
    const b = kunci[urut.kolom](y);
    const hasil = typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b), "id");
    return urut.arah === "naik" ? hasil : -hasil;
  });

  const totalHalaman = Math.max(1, Math.ceil(urutan.length / perHalaman));
  const hal = Math.min(halaman, totalHalaman);
  const mulai = (hal - 1) * perHalaman;
  const tampil = urutan.slice(mulai, mulai + perHalaman);

  // Kembali ke halaman 1 setiap saringan berubah.
  const ubah = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setHalaman(1);
  };

  function urutkan(k: Kolom) {
    setUrut((u) => (u.kolom === k ? { kolom: k, arah: u.arah === "naik" ? "turun" : "naik" } : { kolom: k, arah: k === "skor" ? "turun" : "naik" }));
  }

  function unduhCsv() {
    const sel = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const baris = [
      ["No. aduan", "Kategori", "Alamat", "OPD", "Status", "Skor prioritas", "Tingkat", "Masuk"],
      ...urutan.map((a) => [
        a.kode,
        a.kategoriNama,
        a.alamat ?? "",
        a.opdId ? (namaOpd.get(a.opdId) ?? "") : "",
        getTampilanStatus(a.status).label,
        a.skorPrioritas,
        LABEL_PRIORITAS[tingkatPrioritas(a.skorPrioritas)],
        FORMAT_TANGGAL.format(new Date(a.dibuatPada)),
      ]),
    ];
    const blob = new Blob(["﻿" + baris.map((b) => b.map(sel).join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const el = document.createElement("a");
    el.href = url;
    el.download = `daftar-aduan-${new Date().toISOString().slice(0, 10)}.csv`;
    el.click();
    URL.revokeObjectURL(url);
  }

  const kelasFilter = "!w-[180px] [&>button]:h-10";
  const adaSaringan = !!(status || opdId || kategori || prioritas || q);

  return (
    <div className="flex flex-col gap-6 [&>*]:animate-[aduhai-muncul_420ms_var(--ease-out)_both] [&>*:nth-child(2)]:[animation-delay:60ms] [&>*:nth-child(3)]:[animation-delay:120ms]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold leading-tight tracking-tight text-fg">Daftar Aduan</h1>
          <p className="mt-1.5 text-[15px] text-fg-muted-strong">Semua aduan beserta status penanganannya.</p>
        </div>
        <button
          type="button"
          onClick={unduhCsv}
          disabled={urutan.length === 0}
          className="group inline-flex h-10 cursor-pointer items-center gap-2 rounded-control border border-border-control bg-card px-4 text-[14px] font-semibold text-fg transition-[background-color,border-color,transform] hover:border-brand hover:bg-brand-soft hover:text-brand active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Download className="h-4 w-4 transition-transform group-hover:translate-y-0.5" strokeWidth={2} aria-hidden="true" />
          Unduh CSV
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <label className="relative min-w-[240px] flex-1 lg:max-w-[320px]">
          <span className="sr-only">Cari aduan</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted" strokeWidth={2} aria-hidden="true" />
          <input
            value={cari}
            onChange={(e) => ubah(setCari)(e.target.value)}
            placeholder="Cari nomor aduan atau alamat…"
            className="h-10 w-full rounded-control border border-border-control bg-card pl-9 pr-3 text-[14px] text-fg placeholder:text-fg-muted transition-colors hover:border-fg-muted focus:border-brand focus:shadow-[inset_0_0_0_0.5px_var(--color-brand)] focus:outline-none"
          />
        </label>
        <Select
          className={kelasFilter}
          value={status}
          placeholder="Status: Semua"
          onValueChange={ubah(setStatus)}
          options={[{ value: "", label: "Status: Semua" }, ...STATUS_ADUAN.map((s) => ({ value: s, label: getTampilanStatus(s as StatusAduan).label }))]}
        />
        <Select
          className={kelasFilter}
          value={opdId}
          placeholder="OPD: Semua"
          onValueChange={ubah(setOpdId)}
          options={[{ value: "", label: "OPD: Semua" }, { value: "belum", label: "Belum didisposisikan" }, ...opd.map((o) => ({ value: o.id, label: o.nama }))]}
        />
        <Select
          className={kelasFilter}
          value={kategori}
          placeholder="Kategori: Semua"
          cari
          onValueChange={ubah(setKategori)}
          options={[{ value: "", label: "Kategori: Semua" }, ...kategoriAda.map((k) => ({ value: k, label: k }))]}
        />
        <Select
          className={kelasFilter}
          value={prioritas}
          placeholder="Prioritas: Semua"
          onValueChange={ubah(setPrioritas)}
          options={[{ value: "", label: "Prioritas: Semua" }, ...(["kritis", "tinggi", "sedang", "rendah"] as const).map((p) => ({ value: p, label: LABEL_PRIORITAS[p] }))]}
        />
        {adaSaringan && (
          <button
            type="button"
            onClick={() => {
              setCari("");
              setStatus("");
              setOpdId("");
              setKategori("");
              setPrioritas("");
              setHalaman(1);
            }}
            className="h-10 cursor-pointer rounded-control px-3 text-[14px] font-semibold text-brand transition-colors hover:bg-brand-soft"
          >
            Hapus saringan
          </button>
        )}
        <div className="ml-auto flex items-center gap-2 text-[14px] text-fg-muted-strong">
          Tampilkan
          <Select
            className="w-[80px] [&>button]:h-10"
            value={String(perHalaman)}
            onValueChange={(v) => {
              setPerHalaman(Number(v));
              setHalaman(1);
            }}
            options={[10, 20, 50].map((n) => ({ value: String(n), label: String(n) }))}
          />
          baris
        </div>
      </div>

      <div className="overflow-hidden rounded-large border border-border bg-card shadow-card">
        {tampil.length === 0 ? (
          <EmptyState
            className="m-4 border-0"
            ikon={<SearchX className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />}
            judul={aduan.length === 0 ? "Belum ada aduan" : "Tidak ada aduan yang cocok"}
            deskripsi={aduan.length === 0 ? "Aduan dari warga akan tampil di sini." : "Ubah kata kunci atau saringan."}
          />
        ) : (
          <>
            {/* Tabel (>= md) */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[860px] border-collapse text-[14px]">
                <thead className="border-b border-border bg-page text-[13px]">
                  <tr>
                    <KepalaUrut label="No. aduan" kolom="kode" aktif={urut.kolom} arah={urut.arah} onUrut={urutkan} />
                    <KepalaUrut label="Aduan & lokasi" kolom="kategori" aktif={urut.kolom} arah={urut.arah} onUrut={urutkan} />
                    <KepalaUrut label="OPD" kolom="opd" aktif={urut.kolom} arah={urut.arah} onUrut={urutkan} />
                    <KepalaUrut label="Status" kolom="status" aktif={urut.kolom} arah={urut.arah} onUrut={urutkan} />
                    <KepalaUrut label="Skor prioritas" kolom="skor" aktif={urut.kolom} arah={urut.arah} onUrut={urutkan} />
                    <KepalaUrut label="Umur" kolom="umur" aktif={urut.kolom} arah={urut.arah} onUrut={urutkan} />
                    <th scope="col" className="w-10 px-2" aria-label="Aksi" />
                  </tr>
                </thead>
                <tbody>
                  {tampil.map((a, i) => {
                    const bisaDibuka = a.status === "menunggu_verifikasi";
                    return (
                      <tr
                        key={a.id}
                        style={{ animationDelay: `${Math.min(i, 10) * 25}ms` }}
                        className="group border-b border-border transition-colors duration-[var(--duration-cepat)] last:border-b-0 hover:bg-selection-bg/60 animate-[aduhai-muncul_320ms_var(--ease-out)_both]"
                      >
                        <td className="whitespace-nowrap px-4 py-3.5 font-medium tabular-nums text-fg">{a.kode}</td>
                        <td className="px-4 py-3.5">
                          <p className="font-medium text-fg">{a.kategoriNama}</p>
                          <p className="max-w-[320px] truncate text-[13px] text-fg-muted">{a.alamat ?? "-"}</p>
                        </td>
                        <td className="px-4 py-3.5 text-fg-muted-strong">{a.opdId ? (namaOpd.get(a.opdId) ?? "-") : "-"}</td>
                        <td className="px-4 py-3.5">
                          <StatusBadge status={a.status} />
                        </td>
                        <td className="px-4 py-3.5">
                          <PrioritasBadge skor={a.skorPrioritas} />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-fg-muted-strong">{umurHari(a.dibuatPada, sekarang)} hari</td>
                        <td className="px-2 py-3.5">
                          {bisaDibuka && (
                            <Link
                              href={`/admin/laporan-masuk?id=${a.id}`}
                              aria-label={`Verifikasi ${a.kode}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-control text-fg-muted transition-[background-color,color,transform] hover:bg-brand-soft hover:text-brand group-hover:translate-x-0.5"
                            >
                              <ChevronRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                            </Link>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Kartu (< md) */}
            <ul className="divide-y divide-border md:hidden">
              {tampil.map((a) => (
                <li key={a.id} className="flex flex-col gap-2 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-semibold tabular-nums text-fg-muted-strong">{a.kode}</span>
                    <StatusBadge status={a.status} />
                  </div>
                  <p className="text-[15px] font-semibold text-fg">{a.kategoriNama}</p>
                  <p className="text-[13px] text-fg-muted">{a.alamat ?? "-"}</p>
                  <div className="flex items-center justify-between gap-2 text-[13px] text-fg-muted-strong">
                    <PrioritasBadge skor={a.skorPrioritas} />
                    <span>
                      {a.opdId ? (namaOpd.get(a.opdId) ?? "-") : "Belum didisposisikan"} · {umurHari(a.dibuatPada, sekarang)} hari
                    </span>
                  </div>
                </li>
              ))}
            </ul>

            <Pagination
              halaman={hal}
              totalHalaman={totalHalaman}
              mulai={mulai + 1}
              selesai={Math.min(mulai + perHalaman, urutan.length)}
              totalItem={urutan.length}
              onPindah={setHalaman}
            />
          </>
        )}
      </div>
    </div>
  );
}
