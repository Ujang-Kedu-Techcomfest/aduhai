"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2, Check, ChevronRight, Plus, Search, SearchX } from "lucide-react";
import { tambahOpd } from "@/app/admin/actions";
import { cn } from "@/lib/cn";
import { Button, EmptyState, FormField, Input, LencanaOpd, Pagination, ResponsiveDialog, Select, useToast } from "@/components/ui";
import type { OpdAdmin } from "@/server/dal/opd";
import {
  HalamanAdmin,
  KELAS_BARIS,
  KELAS_KARTU,
  KELAS_TOMBOL_UTAMA,
  KepalaHalaman,
  gayaBarisMasuk,
} from "./halaman-admin";

type KategoriOpsi = { kode: string; nama: string };
type Urut = { kolom: "nama" | "aduanAktif"; arah: "asc" | "desc" };

export function DaftarOpd({ opd, kategori }: { opd: OpdAdmin[]; kategori: KategoriOpsi[] }) {
  const [cari, setCari] = React.useState("");
  const [status, setStatus] = React.useState("aktif");
  const [per, setPer] = React.useState(10);
  const [hal, setHal] = React.useState(1);
  const [urut, setUrut] = React.useState<Urut>({ kolom: "nama", arah: "asc" });
  const [tambahTerbuka, setTambahTerbuka] = React.useState(false);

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
          <button type="button" onClick={() => setTambahTerbuka(true)} className={KELAS_TOMBOL_UTAMA}>
            <Plus className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
            Tambah OPD
          </button>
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
                    <th scope="col" className="px-4 py-3 font-semibold"><span className="sr-only">Aksi</span></th>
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
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/admin/opd/${o.id}`}
                          className="inline-flex h-9 items-center gap-1 rounded-control border border-border-control bg-card px-3.5 text-[13.5px] font-medium text-fg transition-[background-color,transform] duration-[var(--duration-cepat)] hover:bg-subtle active:scale-[0.97]"
                        >
                          Kelola
                          <ChevronRight className="h-4 w-4 -mr-1 transition-transform duration-[var(--duration-cepat)] group-hover:translate-x-0.5" strokeWidth={2} aria-hidden="true" />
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

      <DialogTambahOpd terbuka={tambahTerbuka} onTutup={() => setTambahTerbuka(false)} kategori={kategori} />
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

function DialogTambahOpd({ terbuka, onTutup, kategori }: { terbuka: boolean; onTutup: () => void; kategori: KategoriOpsi[] }) {
  const router = useRouter();
  const { tampilkanToast } = useToast();
  const [memproses, mulai] = React.useTransition();
  const [isian, setIsian] = React.useState({ nama: "", singkatan: "", opNama: "", opEmail: "", opPassword: "" });
  const [kode, setKode] = React.useState<string[]>([]);
  const [galat, setGalat] = React.useState<string | null>(null);

  const set = (k: keyof typeof isian) => (e: React.ChangeEvent<HTMLInputElement>) => setIsian((s) => ({ ...s, [k]: e.target.value }));
  function tutup() {
    setIsian({ nama: "", singkatan: "", opNama: "", opEmail: "", opPassword: "" });
    setKode([]);
    setGalat(null);
    onTutup();
  }
  function simpan(e: React.FormEvent) {
    e.preventDefault();
    setGalat(null);
    mulai(async () => {
      const h = await tambahOpd({
        nama: isian.nama,
        singkatan: isian.singkatan.toUpperCase(),
        kategoriKode: kode,
        operator: { nama: isian.opNama, email: isian.opEmail, password: isian.opPassword },
      });
      if (!h.ok) return setGalat(h.pesan);
      tampilkanToast({ jenis: "sukses", pesan: `${isian.nama} ditambahkan beserta akun operatornya.` });
      tutup();
      router.push(`/admin/opd/${h.opdId}`);
    });
  }

  return (
    <ResponsiveDialog
      terbuka={terbuka}
      onTutup={tutup}
      judul="Tambah OPD"
      deskripsi="OPD baru langsung aktif setelah akun operator pertamanya berhasil dibuat."
      ukuran="lg"
      footer={
        <>
          <Button variant="sekunder" onClick={tutup} disabled={memproses}>Batal</Button>
          <Button type="submit" form="form-tambah-opd" loading={memproses}>Simpan OPD</Button>
        </>
      }
    >
      <form id="form-tambah-opd" onSubmit={simpan} className="flex flex-col gap-5">
        <div className="grid gap-4 sm:grid-cols-[1fr_160px]">
          <FormField label="Nama OPD" htmlFor="opd-nama" required>
            <Input id="opd-nama" value={isian.nama} onChange={set("nama")} placeholder="Dinas Pekerjaan Umum" required minLength={3} maxLength={120} />
          </FormField>
          <FormField label="Singkatan" htmlFor="opd-singkatan" required>
            <Input id="opd-singkatan" value={isian.singkatan} onChange={set("singkatan")} placeholder="DPU" className="uppercase" required minLength={2} maxLength={20} />
          </FormField>
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-medium text-fg">Kategori aduan ditangani</span>
          <PilihKategori kategori={kategori} terpilih={kode} onUbah={setKode} />
        </div>
        <fieldset className="flex flex-col gap-4 rounded-card border border-border bg-subtle/50 p-4">
          <legend className="px-1 text-[13px] font-semibold text-fg">Akun operator pertama</legend>
          <FormField label="Nama operator" htmlFor="op-nama" required>
            <Input id="op-nama" value={isian.opNama} onChange={set("opNama")} required minLength={2} maxLength={80} />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Email" htmlFor="op-email" required>
              <Input id="op-email" type="email" value={isian.opEmail} onChange={set("opEmail")} autoComplete="off" required />
            </FormField>
            <FormField label="Password sementara" htmlFor="op-password" hint="Minimal 8 karakter, minta operator menggantinya." required>
              <Input id="op-password" type="password" value={isian.opPassword} onChange={set("opPassword")} autoComplete="new-password" required minLength={8} />
            </FormField>
          </div>
        </fieldset>
        {galat && (
          <p role="alert" className="rounded-control bg-status-bahaya-bg px-3 py-2 text-[13.5px] text-status-bahaya-fg animate-[aduhai-muncul_220ms_var(--ease-out)_both]">
            {galat}
          </p>
        )}
      </form>
    </ResponsiveDialog>
  );
}
