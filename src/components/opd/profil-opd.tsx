"use client";

import * as React from "react";
import { FormKeluar } from "@/components/auth/form-keluar";
import { keluarSemuaOpdAksi, ubahKataSandiOpdAksi } from "@/app/opd/actions";
import { cn } from "@/lib/cn";
import {
  Badge,
  Button,
  FormField,
  Input,
  LencanaOpd,
  ModalKonfirmasi,
  ResponsiveDialog,
  useToast,
} from "@/components/ui";
import type { ProfilAdmin as DataProfil } from "@/server/dal/profil-admin";
import { HalamanOpd, KELAS_KARTU, KepalaHalaman } from "./halaman-opd";

const WAKTU = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});

function Baris({ label, children, aksi }: { label: string; children: React.ReactNode; aksi?: React.ReactNode }) {
  return (
    <div className="grid items-center gap-1 px-5 py-3.5 sm:grid-cols-[156px_1fr_auto] sm:gap-4">
      <dt className="text-[13px] text-fg-muted">{label}</dt>
      <dd className="text-[14px] font-medium text-fg">{children}</dd>
      {aksi && <div className="sm:justify-self-end">{aksi}</div>}
    </div>
  );
}

/** 12 Profil Operator OPD (Figma `Hi-fi / Operator / 12 Profil`). */
export function ProfilOpd({
  profil,
  opd,
  wilayah,
}: {
  profil: DataProfil;
  opd: { nama: string; singkatan: string };
  wilayah: string[];
}) {
  const [ubahSandi, setUbahSandi] = React.useState(false);
  const [keluarSemua, setKeluarSemua] = React.useState(false);
  const [memproses, mulai] = React.useTransition();

  const teksWilayah = wilayah.length > 0 ? `Kec. ${wilayah.join(", ")}` : "Seluruh Kota Semarang";

  return (
    <HalamanOpd>
      <KepalaHalaman judul="Profil" deskripsi="Data akun dan keamanan login Anda." />

      <section className={cn(KELAS_KARTU, "flex flex-wrap items-center justify-between gap-4 px-5 py-5")}>
        <div className="flex min-w-0 items-center gap-4">
          <LencanaOpd singkatan={opd.singkatan} ukuran="lg" className="h-16 w-16 shrink-0 rounded-full text-[17px]" />
          <div className="min-w-0">
            <h2 className="text-[20px] font-bold text-fg">{opd.nama}</h2>
            <p className="text-[13.5px] text-fg-muted-strong">Operator OPD · akun dinas, dibuat oleh Admin Kota</p>
          </div>
        </div>
        <Badge tone={profil.aktif ? "sukses" : "bahaya"}>{profil.aktif ? "Akun aktif" : "Akun nonaktif"}</Badge>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section className={KELAS_KARTU}>
          <header className="border-b border-border px-5 py-4">
            <h2 className="text-[16px] font-semibold text-fg">Informasi akun</h2>
            <p className="text-[13px] text-fg-muted">Hubungi admin bila nama atau instansi salah.</p>
          </header>
          <dl className="divide-y divide-border">
            <Baris label="Nama OPD">{opd.nama}</Baris>
            <Baris label="Kode OPD">{opd.singkatan}</Baris>
            <Baris label="Penanggung jawab">{profil.nama}</Baris>
            <Baris label="Email akun">
              <span className="break-all">{profil.email ?? "–"}</span>
            </Baris>
            <Baris label="Nomor HP">{profil.hp ?? "–"}</Baris>
            <Baris label="Wilayah kerja">{teksWilayah}</Baris>
          </dl>
        </section>

        <section className={KELAS_KARTU}>
          <header className="border-b border-border px-5 py-4">
            <h2 className="text-[16px] font-semibold text-fg">Keamanan login</h2>
          </header>
          <dl className="divide-y divide-border">
            <Baris
              label="Kata sandi"
              aksi={
                <Button variant="sekunder" size="sm" onClick={() => setUbahSandi(true)}>
                  Ubah kata sandi
                </Button>
              }
            >
              ••••••••
            </Baris>
            <Baris
              label="Sesi aktif"
              aksi={
                <button
                  type="button"
                  onClick={() => setKeluarSemua(true)}
                  className="inline-flex h-8 cursor-pointer items-center rounded-control border border-status-bahaya-fg/40 bg-card px-3 text-[13px] font-semibold text-status-bahaya-fg transition-[background-color,transform] duration-[var(--duration-cepat)] hover:bg-status-bahaya-bg active:scale-[0.97]"
                >
                  Keluar dari semua
                </button>
              }
            >
              Perangkat ini
            </Baris>
          </dl>
        </section>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <FormKeluar>
          <button
            type="submit"
            className="inline-flex h-10 cursor-pointer items-center rounded-control border border-status-bahaya-fg/40 bg-card px-4 text-[14px] font-semibold text-status-bahaya-fg transition-[background-color,transform] duration-[var(--duration-cepat)] hover:bg-status-bahaya-bg active:scale-[0.97]"
          >
            Keluar dari akun
          </button>
        </FormKeluar>
        <p className="text-[13px] text-fg-muted">
          Data OPD dikelola Admin Kota.{" "}
          {profil.terakhirMasuk ? `Terakhir masuk ${WAKTU.format(new Date(profil.terakhirMasuk))} WIB` : ""}
        </p>
      </div>

      <DialogUbahSandiOpd terbuka={ubahSandi} onTutup={() => setUbahSandi(false)} />

      <ModalKonfirmasi
        terbuka={keluarSemua}
        onTutup={() => setKeluarSemua(false)}
        catatanWajib={false}
        varian="bahaya"
        sedangMemproses={memproses}
        judul="Keluar dari semua perangkat?"
        konsekuensi="Semua sesi login akun operator ini akan dicabut, termasuk perangkat ini. Anda perlu masuk ulang."
        labelKonfirmasi="Keluar dari semua"
        onKonfirmasi={() => mulai(() => keluarSemuaOpdAksi())}
      />
    </HalamanOpd>
  );
}

function DialogUbahSandiOpd({ terbuka, onTutup }: { terbuka: boolean; onTutup: () => void }) {
  const { tampilkanToast } = useToast();
  const [memproses, mulai] = React.useTransition();
  const [lama, setLama] = React.useState("");
  const [baru, setBaru] = React.useState("");
  const [ulang, setUlang] = React.useState("");
  const [galat, setGalat] = React.useState<string | null>(null);

  const tutup = () => {
    setLama("");
    setBaru("");
    setUlang("");
    setGalat(null);
    onTutup();
  };

  function simpan(e: React.FormEvent) {
    e.preventDefault();
    if (baru !== ulang) return setGalat("Ulangi kata sandi baru dengan sama persis.");
    mulai(async () => {
      const h = await ubahKataSandiOpdAksi({ lama, baru });
      if (!h.ok) return setGalat(h.pesan);
      tampilkanToast({ jenis: "sukses", pesan: "Kata sandi berhasil diubah." });
      tutup();
    });
  }

  return (
    <ResponsiveDialog
      terbuka={terbuka}
      onTutup={tutup}
      judul="Ubah kata sandi"
      deskripsi="Gunakan minimal 8 karakter yang tidak dipakai di akun lain."
      ukuran="sm"
      footer={
        <>
          <Button variant="sekunder" onClick={tutup} disabled={memproses}>
            Batal
          </Button>
          <Button type="submit" form="form-ubah-sandi-opd" loading={memproses} disabled={!lama || baru.length < 8 || !ulang}>
            Simpan
          </Button>
        </>
      }
    >
      <form id="form-ubah-sandi-opd" onSubmit={simpan} className="flex flex-col gap-4">
        <FormField label="Kata sandi saat ini" htmlFor="opd-sandi-lama" required>
          <Input id="opd-sandi-lama" type="password" autoComplete="current-password" value={lama} onChange={(e) => setLama(e.target.value)} />
        </FormField>
        <FormField label="Kata sandi baru" htmlFor="opd-sandi-baru" required hint="Minimal 8 karakter.">
          <Input id="opd-sandi-baru" type="password" autoComplete="new-password" value={baru} onChange={(e) => setBaru(e.target.value)} />
        </FormField>
        <FormField label="Ulangi kata sandi baru" htmlFor="opd-sandi-ulang" required>
          <Input id="opd-sandi-ulang" type="password" autoComplete="new-password" value={ulang} onChange={(e) => setUlang(e.target.value)} />
        </FormField>
        {galat && (
          <p role="alert" className="rounded-control bg-status-bahaya-bg px-3 py-2 text-[13.5px] text-status-bahaya-fg">
            {galat}
          </p>
        )}
      </form>
    </ResponsiveDialog>
  );
}
