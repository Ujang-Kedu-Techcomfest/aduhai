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
  KELAS_KEPALA_TABEL,
  KELAS_TABEL,
  KELAS_TD,
  KepalaKolom,
  KepalaUrut,
  useUrutan,
  KELAS_KARTU,
  KELAS_TOMBOL_SEKUNDER,
  KELAS_TOMBOL_UTAMA,
  KepalaHalaman,
  gayaBarisMasuk, KELAS_WADAH_TABEL } from "./halaman-admin";
import { useKlikBaris } from "./klik-baris";

type KategoriOpsi = { kode: string; nama: string };

export function DaftarOpd({ opd }: { opd: OpdAdmin[] }) {
  const klikBaris = useKlikBaris();
  const [cari, setCari] = React.useState("");
  const [status, setStatus] = React.useState("aktif");
  const [per, setPer] = React.useState(10);
  const [hal, setHal] = React.useState(1);

  const tersaring = React.useMemo(() => {
    const q = cari.trim().toLowerCase();
    return opd.filter(
      (o) =>
        (status === "semua" || (status === "aktif") === o.aktif) &&
        (!q || o.nama.toLowerCase().includes(q) || o.singkatan.toLowerCase().includes(q)),
    );
  }, [opd, cari, status]);
  const { urut, ubah: ubahUrut, terurut: tampil, nomor } = useUrutan(
    tersaring,
    { kolom: "nama", arah: "naik" },
    { nama: (o) => o.nama, kategori: (o) => o.kategori.length, akun: (o) => o.jumlahOperator + o.jumlahPetugas, aduanAktif: (o) => o.aduanAktif },
    ["kategori", "akun", "aduanAktif"],
    opd,
  );

  const totalHal = Math.max(1, Math.ceil(tampil.length / per));
  const halAman = Math.min(hal, totalHal);
  const mulai = (halAman - 1) * per;
  const ubah = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setHal(1);
  };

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
            className="h-10 w-full rounded-control border border-border bg-card pl-9 pr-3 text-[14px] text-fg placeholder:text-fg-muted transition-colors hover:border-border-control focus:border-brand focus:shadow-[inset_0_0_0_0.5px_var(--color-brand)] focus:outline-none"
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
            <div className={KELAS_WADAH_TABEL}><table className={KELAS_TABEL}>
              <thead className={KELAS_KEPALA_TABEL}>
                <tr>
                  <KepalaUrut label="No." kolom="no" urut={urut} onUrut={ubahUrut} className="w-16" />
                  <KepalaUrut label="OPD" kolom="nama" urut={urut} onUrut={ubahUrut} />
                  <KepalaUrut label="Kategori ditangani" kolom="kategori" urut={urut} onUrut={ubahUrut} />
                  <KepalaUrut label="Operator / Petugas" kolom="akun" urut={urut} onUrut={ubahUrut} />
                  <KepalaUrut label="Aduan aktif" kolom="aduanAktif" urut={urut} onUrut={ubahUrut} />
                  <KepalaKolom className="w-24">Aksi</KepalaKolom>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {tampil.slice(mulai, mulai + per).map((o, i) => (
                  <tr key={o.id} {...klikBaris(`/admin/opd/${o.id}`)} className={cn("group cursor-pointer", KELAS_BARIS, !o.aktif && "text-fg-muted")} style={gayaBarisMasuk(i)}>
                    <td className={cn(KELAS_TD, "tabular-nums text-fg-muted")}>{nomor(o)}</td>
                    <td className={KELAS_TD}>
                      <Link href={`/admin/opd/${o.id}`} className="flex items-center gap-3">
                        <LencanaOpd singkatan={o.singkatan} className={cn("shrink-0 transition-transform duration-[var(--duration-cepat)] group-hover:scale-105", !o.aktif && "grayscale")} />
                        <span className="min-w-0">
                          <span className="block font-medium text-fg">{o.nama}</span>
                          <span className="block text-[12px] text-fg-muted">
                            {o.singkatan}
                            {!o.aktif && " · Nonaktif"}
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td className={cn(KELAS_TD, "text-fg-muted-strong")}>
                      <span className="line-clamp-2">{o.kategori.map((k) => k.nama).join(", ") || "–"}</span>
                    </td>
                    <td className={cn(KELAS_TD, "tabular-nums")}>
                      {o.jumlahOperator} / {o.jumlahPetugas}
                    </td>
                    <td className={cn(KELAS_TD, "tabular-nums")}>{o.aduanAktif}</td>
                    <td className={KELAS_TD}>
                      <Link
                        href={`/admin/opd/${o.id}`}
                        className="inline-flex h-8 items-center rounded-control border border-border bg-card px-3 text-[13px] font-medium text-fg transition-[background-color,transform] duration-[var(--duration-cepat)] hover:bg-subtle active:scale-[0.97]"
                      >
                        Kelola
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></div>
            <Pagination halaman={halAman} totalHalaman={totalHal} mulai={mulai + 1} selesai={Math.min(mulai + per, tampil.length)} totalItem={tampil.length} onPindah={setHal} />
          </>
        )}
      </section>

    </HalamanAdmin>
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
              aktif ? "border-selection-border bg-selection-bg text-brand" : "border-border bg-card text-fg-muted-strong hover:bg-subtle",
            )}
          >
            <Check
              className={cn(
                "h-3.5 shrink-0 transition-[width,opacity,margin] duration-[var(--duration-cepat)]",
                aktif ? "w-3.5 opacity-100" : "-mr-1.5 w-0 opacity-0",
              )}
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
