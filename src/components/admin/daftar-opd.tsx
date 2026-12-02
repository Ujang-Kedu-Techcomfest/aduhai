"use client";

import * as React from "react";
import Link from "next/link";
import { Building2, Check, Plus, Search, SearchX, Users } from "lucide-react";
import { cn } from "@/lib/cn";
import { EmptyState, LencanaOpd, Pagination, Select } from "@/components/ui";
import type { OpdAdmin } from "@/server/dal/opd";
import {
  HalamanAdmin,
  KELAS_BARIS,
  KELAS_KARTU,
  KELAS_TOMBOL_SEKUNDER,
  KELAS_TOMBOL_UTAMA,
  KepalaHalaman,
  gayaBarisMasuk,
} from "./halaman-admin";

type KategoriOpsi = { kode: string; nama: string };
type Urut = { kolom: "nama" | "aduanAktif"; arah: "asc" | "desc" };

export function DaftarOpd({ opd }: { opd: OpdAdmin[] }) {
  const [cari, setCari] = React.useState("");
  const [status, setStatus] = React.useState("aktif");
  const [per, setPer] = React.useState(10);
  const [hal, setHal] = React.useState(1);
  const [urut, setUrut] = React.useState<Urut>({ kolom: "nama", arah: "asc" });

  const tampil = React.useMemo(() => {
    const q = cari.trim().toLowerCase();
    const hasil = opd.filter(
      (o) =>
        (status === "semua" || (status === "aktif") === o.aktif) &&
        (!q || o.nama.toLowerCase().includes(q) || o.singkatan.toLowerCase().includes(q)),
    );
    const k = urut.arah === "asc" ? 1 : -1;
    return hasil.sort((a, b) =>
      urut.kolom === "nama" ? k * a.nama.localeCompare(b.nama, "id") : k * (a.aduanAktif - b.aduanAktif) || a.nama.localeCompare(b.nama, "id"),
    );
  }, [opd, cari, status, urut]);

  const totalHal = Math.max(1, Math.ceil(tampil.length / per));
  const halAman = Math.min(hal, totalHal);
  const mulai = (halAman - 1) * per;
  const ubah = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setHal(1);
  };
  const ubahUrut = (kolom: Urut["kolom"]) =>
    setUrut((u) => (u.kolom === kolom ? { kolom, arah: u.arah === "asc" ? "desc" : "asc" } : { kolom, arah: kolom === "nama" ? "asc" : "desc" }));

  return (
    <HalamanAdmin>
      <KepalaHalaman
        judul="OPD & Petugas"
        deskripsi="Kelola OPD dan akun operatornya, serta pantau petugas lapangan tiap dinas."
        aksi={
          <>
          <Link href="/admin/opd/petugas" className={KELAS_TOMBOL_SEKUNDER}>
            <Users className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            Petugas Lapangan
          </Link>
          <Link href="/admin/opd/tambah" className={KELAS_TOMBOL_UTAMA}>
            <Plus className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
            Tambah OPD
          </Link>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted" strokeWidth={2} aria-hidden="true" />
          <input
            type="search"
            value={cari}
            onChange={(e) => ubah(setCari)(e.target.value)}
            placeholder="Cari OPD…"
            aria-label="Cari OPD"
            className="h-10 w-full rounded-control border border-border-control bg-card pl-9 pr-3 text-[14px] text-fg placeholder:text-fg-muted transition-colors hover:border-fg-muted focus:border-brand focus:shadow-[inset_0_0_0_0.5px_var(--color-brand)] focus:outline-none"
          />
        </div>
        <div className="w-40">
          <Select
            value={status}
            onValueChange={ubah(setStatus)}
            options={[
              { value: "aktif", label: "Status: Aktif" },
              { value: "nonaktif", label: "Status: Nonaktif" },
              { value: "semua", label: "Status: Semua" },
            ]}
          />
        </div>
        <label className="ml-auto flex items-center gap-2 text-[13px] text-fg-muted">
          Tampilkan
          <div className="w-20">
            <Select value={String(per)} onValueChange={(v) => ubah(setPer)(Number(v))} options={["10", "25", "50"].map((v) => ({ value: v, label: v }))} />
          </div>
          baris
        </label>
      </div>

      <section aria-label="Daftar OPD" className={KELAS_KARTU}>
        {tampil.length === 0 ? (
          <EmptyState
            ikon={opd.length === 0 ? <Building2 className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" /> : <SearchX className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />}
            judul={opd.length === 0 ? "Belum ada OPD" : "Tidak ada OPD yang cocok"}
            deskripsi={opd.length === 0 ? "Tambahkan OPD pertama beserta akun operatornya." : "Coba kata kunci lain atau ubah filter status."}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[880px] text-left text-[14px]">
                <thead className="border-b border-border bg-subtle/60 text-[12.5px] text-fg-muted-strong">
                  <tr>
                    <KepalaUrut aktif={urut.kolom === "nama"} arah={urut.arah} onKlik={() => ubahUrut("nama")}>OPD</KepalaUrut>
                    <th scope="col" className="px-4 py-3 font-semibold">Kategori ditangani</th>
                    <th scope="col" className="px-4 py-3 font-semibold whitespace-nowrap">Operator / Petugas</th>
                    <KepalaUrut aktif={urut.kolom === "aduanAktif"} arah={urut.arah} onKlik={() => ubahUrut("aduanAktif")}>Aduan aktif</KepalaUrut>
                    <th scope="col" className="px-4 py-3 font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {tampil.slice(mulai, mulai + per).map((o, i) => (
                    <tr key={o.id} className={cn("group", KELAS_BARIS, !o.aktif && "text-fg-muted")} style={gayaBarisMasuk(i)}>
                      <td className="px-4 py-3">
                        <Link href={`/admin/opd/${o.id}`} className="flex items-center gap-3">
                          <LencanaOpd singkatan={o.singkatan} className={cn("transition-transform duration-[var(--duration-cepat)] group-hover:scale-105", !o.aktif && "grayscale")} />
                          <span className="min-w-0">
                            <span className="block font-medium text-fg">{o.nama}</span>
                            <span className="block text-[12.5px] text-fg-muted">
                              {o.singkatan}
                              {!o.aktif && " · Nonaktif"}
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td className="max-w-[320px] px-4 py-3 text-fg-muted-strong">
                        <span className="line-clamp-2">{o.kategori.map((k) => k.nama).join(", ") || "–"}</span>
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        {o.jumlahOperator} / {o.jumlahPetugas}
                      </td>
                      <td className="px-4 py-3 tabular-nums">{o.aduanAktif}</td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/admin/opd/${o.id}`}
                          className="inline-flex h-9 items-center gap-1 rounded-control border border-border-control bg-card px-3.5 text-[13.5px] font-medium text-fg transition-[background-color,transform] duration-[var(--duration-cepat)] hover:bg-subtle active:scale-[0.97]"
                        >
                          Kelola
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination halaman={halAman} totalHalaman={totalHal} mulai={mulai + 1} selesai={Math.min(mulai + per, tampil.length)} totalItem={tampil.length} onPindah={setHal} />
          </>
        )}
      </section>

    </HalamanAdmin>
  );
}

function KepalaUrut({ aktif, arah, onKlik, children }: { aktif: boolean; arah: "asc" | "desc"; onKlik: () => void; children: React.ReactNode }) {
  return (
    <th scope="col" className="px-4 py-3 font-semibold whitespace-nowrap" aria-sort={aktif ? (arah === "asc" ? "ascending" : "descending") : "none"}>
      <button type="button" onClick={onKlik} className={cn("inline-flex cursor-pointer items-center gap-1 hover:text-fg", aktif && "text-fg")}>
        {children}
        <span aria-hidden="true" className={cn("text-[11px]", aktif ? "text-brand" : "text-fg-muted")}>
          {aktif ? (arah === "asc" ? "↑" : "↓") : "↕"}
        </span>
      </button>
    </th>
  );
}

/** Pilihan kategori berbentuk chip yang bisa dipilih banyak, dengan centang beranimasi. */
export function PilihKategori({
  kategori,
  terpilih,
  onUbah,
}: {
  kategori: KategoriOpsi[];
  terpilih: string[];
  onUbah: (kode: string[]) => void;
}) {
  return (
    <div role="group" className="flex flex-wrap gap-2">
      {kategori.map((k) => {
        const aktif = terpilih.includes(k.kode);
        return (
          <button
            key={k.kode}
            type="button"
            aria-pressed={aktif}
            onClick={() => onUbah(aktif ? terpilih.filter((x) => x !== k.kode) : [...terpilih, k.kode])}
            className={cn(
              "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-[background-color,border-color,color,transform] duration-[var(--duration-cepat)] active:scale-[0.96]",
              aktif ? "border-selection-border bg-selection-bg text-brand" : "border-border-control bg-card text-fg-muted-strong hover:bg-subtle",
            )}
          >
            <Check
              className={cn("h-3.5 w-3.5 transition-[width,opacity] duration-[var(--duration-cepat)]", aktif ? "w-3.5 opacity-100" : "w-0 opacity-0")}
              strokeWidth={2.5}
              aria-hidden="true"
            />
            {k.nama}
          </button>
        );
      })}
    </div>
  );
}
