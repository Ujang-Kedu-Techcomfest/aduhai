"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Info } from "lucide-react";
import { tambahOpd } from "@/app/admin/actions";
import { cn } from "@/lib/cn";
import { Button, FormField, Input, useToast } from "@/components/ui";
import { IsianKantorOpd, KANTOR_KOSONG, keKantorAksi, type IsianKantor } from "./isian-kantor-opd";
import { PilihKategori } from "./daftar-opd";
import { HalamanAdmin, KELAS_KARTU, KepalaHalaman } from "./halaman-admin";

type KategoriOpsi = { kode: string; nama: string };

const KOSONG = { nama: "", singkatan: "", opNama: "", opEmail: "", opPassword: "" };

const KATA_SAMBUNG = new Set(["dan", "&", "serta", "atau", "kota", "kabupaten", "kab.", "semarang"]);

/** Usulan singkatan dari nama OPD: huruf depan tiap kata (tanpa kata sambung), mis. "Dinas Lingkungan Hidup" → "DLH". */
export function usulanSingkatan(nama: string): string {
  const kata = nama
    .split(/[\s\-/]+/)
    .map((k) => k.trim())
    .filter((k) => k && !KATA_SAMBUNG.has(k.toLowerCase()));
  if (kata.length === 0) return "";
  // Satu kata saja (mis. "Bappeda"): pakai kata itu, maks 20 huruf.
  if (kata.length === 1) return kata[0].replace(/[^\p{L}\p{N}]/gu, "").slice(0, 20).toUpperCase();
  return kata
    .map((k) => k.replace(/[^\p{L}\p{N}]/gu, "").charAt(0))
    .join("")
    .slice(0, 20)
    .toUpperCase();
}

/** 08a Tambah OPD: OPD baru + satu akun operator pertamanya. */
export function TambahOpd({ kategori }: { kategori: KategoriOpsi[] }) {
  const router = useRouter();
  const { tampilkanToast } = useToast();
  const [memproses, mulai] = React.useTransition();
  const [isian, setIsian] = React.useState(KOSONG);
  const [kode, setKode] = React.useState<string[]>([]);
  const [kantor, setKantor] = React.useState<IsianKantor>(KANTOR_KOSONG);
  const [galat, setGalat] = React.useState<string | null>(null);

  const set = (k: keyof typeof KOSONG) => (e: React.ChangeEvent<HTMLInputElement>) => setIsian((s) => ({ ...s, [k]: e.target.value }));
  /** Singkatan mengikuti nama sampai admin mengeditnya sendiri. */
  const [singkatanManual, setSingkatanManual] = React.useState(false);
  const ubahNama = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nama = e.target.value;
    setIsian((s) => ({ ...s, nama, singkatan: singkatanManual ? s.singkatan : usulanSingkatan(nama) }));
  };
  const ubahSingkatan = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value;
    // Dikosongkan lagi = kembali otomatis.
    setSingkatanManual(v.trim() !== "");
    setIsian((s) => ({ ...s, singkatan: v.trim() === "" ? usulanSingkatan(s.nama) : v }));
  };

  function simpan(e: React.FormEvent) {
    e.preventDefault();
    setGalat(null);
    mulai(async () => {
      const h = await tambahOpd({
        nama: isian.nama,
        singkatan: isian.singkatan.toUpperCase(),
        kategoriKode: kode,
        operator: { nama: isian.opNama, email: isian.opEmail, password: isian.opPassword },
        kantor: keKantorAksi(kantor),
      });
      if (!h.ok) {
        setGalat(h.pesan);
        return;
      }
      tampilkanToast({ jenis: "sukses", pesan: `${isian.nama} ditambahkan beserta akun operatornya.` });
      router.push(`/admin/opd/${h.opdId}`);
    });
  }

  return (
    <HalamanAdmin>
      <KepalaHalaman
        kembali={{ href: "/admin/opd", label: "OPD & Petugas" }}
        judul="Tambah OPD"
        deskripsi="OPD baru langsung mendapat satu akun dinas."
      />

      <form id="form-tambah-opd" onSubmit={simpan} className={cn(KELAS_KARTU, "flex flex-col gap-5 px-5 py-5")}>
        <h2 className="text-[14px] font-semibold text-brand">OPD</h2>
        <div className="-mt-2 grid gap-4 sm:grid-cols-[1fr_140px]">
          <FormField label="Nama OPD" htmlFor="opd-nama" required>
            <Input id="opd-nama" value={isian.nama} onChange={ubahNama} placeholder="Contoh: Dinas Lingkungan Hidup" required minLength={3} maxLength={120} />
          </FormField>
          <FormField label="Singkatan" htmlFor="opd-singkatan" required hint={singkatanManual ? undefined : "Otomatis dari nama, bisa diubah"}>
            <Input id="opd-singkatan" value={isian.singkatan} onChange={ubahSingkatan} placeholder="DLH" className="uppercase" required minLength={2} maxLength={20} />
          </FormField>
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-medium text-fg">Kategori aduan ditangani</span>
          <PilihKategori kategori={kategori} terpilih={kode} onUbah={setKode} />
        </div>

        <h2 className="border-t border-border pt-5 text-[14px] font-semibold text-brand">Operator</h2>
        <div className="-mt-2 flex flex-col gap-4">
          <FormField label="Nama operator" htmlFor="op-nama" required>
            <Input id="op-nama" value={isian.opNama} onChange={set("opNama")} placeholder="Operator DLH" required minLength={2} maxLength={80} />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Email dinas" htmlFor="op-email" hint="Satu akun per OPD; operator memakai web di komputer kantor." required>
              <Input id="op-email" type="email" value={isian.opEmail} onChange={set("opEmail")} placeholder="nama@semarangkota.go.id" autoComplete="off" required />
            </FormField>
            <FormField label="Password sementara" htmlFor="op-password" hint="Minimal 8 karakter, minta operator menggantinya." required>
              <Input id="op-password" type="password" value={isian.opPassword} onChange={set("opPassword")} autoComplete="new-password" required minLength={8} />
            </FormField>
          </div>
          <p className="flex gap-2 rounded-control bg-status-info-bg px-3 py-2.5 text-[13px] text-status-info-fg">
            <Info className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            Setelah disimpan, operator langsung bisa masuk dengan email dan password sementara ini.
          </p>
        </div>

        <div className="border-t border-border pt-5">
          <IsianKantorOpd nilai={kantor} onUbah={setKantor} />
        </div>

        {galat && (
          <p role="alert" className="rounded-control bg-status-bahaya-bg px-3 py-2 text-[13.5px] text-status-bahaya-fg animate-[aduhai-muncul_220ms_var(--ease-out)_both]">
            {galat}
          </p>
        )}
      </form>

      <div className={cn(KELAS_KARTU, "flex flex-wrap items-center justify-between gap-3 px-5 py-3.5")}>
        <p className="text-[13px] text-fg-muted-strong">OPD dan akun operatornya bisa dinonaktifkan kapan saja dari halaman Detail OPD.</p>
        <span className="flex gap-2">
          <Button variant="sekunder" onClick={() => router.push("/admin/opd")} disabled={memproses}>
            Batal
          </Button>
          <Button type="submit" form="form-tambah-opd" loading={memproses}>
            Simpan OPD
          </Button>
        </span>
      </div>
    </HalamanAdmin>
  );
}
