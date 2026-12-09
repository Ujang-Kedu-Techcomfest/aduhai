"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { aturAktifOpdAksi, ubahOpdAksi } from "@/app/admin/actions";
import { cn } from "@/lib/cn";
import { Button, FormField, Input, LencanaOpd, ModalKonfirmasi, useToast } from "@/components/ui";
import type { DetailOpd } from "@/server/dal/admin-kelola";
import { IsianKantorOpd, keKantorAksi, type IsianKantor } from "./isian-kantor-opd";
import { PilihKategori } from "./daftar-opd";
import { HalamanAdmin, KELAS_KARTU, KepalaHalaman } from "./halaman-admin";

type KategoriOpsi = { kode: string; nama: string };

/** 09a Edit Data OPD: nama, singkatan, kategori, dan zona (non)aktifkan OPD. */
export function EditOpd({ opd, kategori }: { opd: DetailOpd; kategori: KategoriOpsi[] }) {
  const router = useRouter();
  const { tampilkanToast } = useToast();
  const [memproses, mulai] = React.useTransition();
  const [nama, setNama] = React.useState(opd.nama);
  const [singkatan, setSingkatan] = React.useState(opd.singkatan);
  const [kode, setKode] = React.useState(opd.kategori.map((k) => k.kode));
  const kantorAwal: IsianKantor = { lat: opd.kantor?.lat ?? null, lng: opd.kantor?.lng ?? null, alamat: opd.kantor?.alamat ?? "" };
  const [kantor, setKantor] = React.useState<IsianKantor>(kantorAwal);
  const kantorBerubah = kantor.lat !== kantorAwal.lat || kantor.lng !== kantorAwal.lng || kantor.alamat.trim() !== kantorAwal.alamat;
  const [galat, setGalat] = React.useState<string | null>(null);
  const [konfirmasi, setKonfirmasi] = React.useState(false);
  const kembali = `/admin/opd/${opd.id}`;

  const awal = opd.kategori.map((k) => k.kode).sort().join();
  const berubah = nama !== opd.nama || singkatan.toUpperCase() !== opd.singkatan || [...kode].sort().join() !== awal || kantorBerubah;

  function simpan(e: React.FormEvent) {
    e.preventDefault();
    setGalat(null);
    mulai(async () => {
      const h = await ubahOpdAksi({
        opdId: opd.id,
        nama,
        singkatan: singkatan.toUpperCase(),
        kategoriKode: kode,
        ...(kantorBerubah ? { kantor: keKantorAksi(kantor) } : {}),
      });
      if (!h.ok) {
        setGalat(h.pesan);
        return;
      }
      tampilkanToast({ jenis: "sukses", pesan: "Data OPD disimpan." });
      router.push(kembali);
      router.refresh();
    });
  }

  const ubahAktif = () =>
    mulai(async () => {
      const h = await aturAktifOpdAksi({ opdId: opd.id, aktif: !opd.aktif });
      if (!h.ok) {
        tampilkanToast({ jenis: "gagal", pesan: h.pesan });
        return;
      }
      tampilkanToast({ jenis: "sukses", pesan: `${opd.singkatan} ${opd.aktif ? "dinonaktifkan" : "diaktifkan"}.` });
      setKonfirmasi(false);
      router.refresh();
    });

  return (
    <HalamanAdmin>
      <KepalaHalaman kembali={{ href: kembali, label: "Detail OPD" }} judul="Edit Data OPD" deskripsi={`${opd.nama} (${opd.singkatan})`} />

      <form id="form-edit-opd" onSubmit={simpan} className={cn(KELAS_KARTU, "flex flex-col gap-5 px-5 py-5")}>
        <h2 className="text-[14px] font-semibold text-brand">OPD</h2>
        <div className="-mt-2 grid gap-4 sm:grid-cols-[1fr_140px]">
          <FormField label="Nama OPD" htmlFor="edit-nama" required>
            <div className="relative">
              <LencanaOpd singkatan={singkatan.toUpperCase() || opd.singkatan} ukuran="sm" className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2" />
              <Input id="edit-nama" value={nama} onChange={(e) => setNama(e.target.value)} className="pl-12" required minLength={3} maxLength={120} />
            </div>
          </FormField>
          <FormField label="Singkatan" htmlFor="edit-singkatan" required>
            <Input id="edit-singkatan" value={singkatan} onChange={(e) => setSingkatan(e.target.value)} className="uppercase" required minLength={2} maxLength={20} />
          </FormField>
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-medium text-fg">Kategori aduan ditangani</span>
          <PilihKategori kategori={kategori} terpilih={kode} onUbah={setKode} />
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

      <section
        className={cn(
          "flex flex-wrap items-center justify-between gap-3 rounded-card border px-5 py-4",
          opd.aktif ? "border-status-bahaya-fg/30 bg-status-bahaya-bg/40" : "border-status-sukses-fg/30 bg-status-sukses-bg/40",
        )}
      >
        <div>
          <h2 className={cn("text-[14px] font-semibold", opd.aktif ? "text-status-bahaya-fg" : "text-status-sukses-fg")}>
            {opd.aktif ? "Nonaktifkan OPD" : "Aktifkan kembali OPD"}
          </h2>
          <p className={cn("text-[13px]", opd.aktif ? "text-status-bahaya-fg/90" : "text-status-sukses-fg/90")}>
            {opd.aktif
              ? "Aduan aktif wajib dialihkan ke OPD lain dulu. OPD tidak lagi muncul di pilihan disposisi; riwayat tetap tersimpan."
              : "OPD kembali muncul di pilihan disposisi."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setKonfirmasi(true)}
          className={cn(
            "inline-flex h-10 cursor-pointer items-center rounded-control border bg-card px-4 text-[14px] font-semibold transition-[background-color,transform] duration-[var(--duration-cepat)] active:scale-[0.97]",
            opd.aktif ? "border-status-bahaya-fg/40 text-status-bahaya-fg hover:bg-status-bahaya-bg" : "border-status-sukses-fg/40 text-status-sukses-fg hover:bg-status-sukses-bg",
          )}
        >
          {opd.aktif ? "Nonaktifkan OPD" : "Aktifkan OPD"}
        </button>
      </section>

      <div className={cn(KELAS_KARTU, "flex flex-wrap items-center justify-between gap-3 px-5 py-3.5")}>
        <p className="text-[13px] text-fg-muted-strong">Perubahan berlaku segera untuk disposisi aduan berikutnya.</p>
        <span className="flex gap-2">
          <Button variant="sekunder" onClick={() => router.push(kembali)} disabled={memproses}>
            Batal
          </Button>
          <Button type="submit" form="form-edit-opd" loading={memproses && !konfirmasi} disabled={!berubah}>
            Simpan Perubahan
          </Button>
        </span>
      </div>

      <ModalKonfirmasi
        terbuka={konfirmasi}
        onTutup={() => setKonfirmasi(false)}
        catatanWajib={false}
        varian={opd.aktif ? "bahaya" : "utama"}
        sedangMemproses={memproses}
        judul={`${opd.aktif ? "Nonaktifkan" : "Aktifkan"} ${opd.nama}?`}
        konsekuensi={
          opd.aktif
            ? "OPD tidak lagi muncul di pilihan disposisi. Ditolak bila masih ada aduan aktif. Akun operator dan petugas tidak ikut dinonaktifkan."
            : "OPD kembali muncul di pilihan disposisi."
        }
        labelKonfirmasi={opd.aktif ? "Nonaktifkan" : "Aktifkan"}
        onKonfirmasi={ubahAktif}
      />
    </HalamanAdmin>
  );
}
