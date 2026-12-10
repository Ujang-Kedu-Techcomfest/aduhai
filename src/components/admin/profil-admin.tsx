"use client";

import * as React from "react";
import { FormKeluar } from "@/components/auth/form-keluar";
import { keluarSemuaAksi, ubahKataSandiAksi } from "@/app/admin/actions";
import { cn } from "@/lib/cn";
import { AvatarInisial, Badge, Button, FormField, Input, ModalKonfirmasi, ResponsiveDialog, useToast } from "@/components/ui";
import type { ProfilAdmin as DataProfil } from "@/server/dal/profil-admin";
import { HalamanAdmin, KELAS_KARTU, KepalaHalaman } from "./halaman-admin";

const WAKTU = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

function Baris({ label, children, aksi }: { label: string; children: React.ReactNode; aksi?: React.ReactNode }) {
  return (
    <div className="grid items-center gap-1 px-5 py-3.5 sm:grid-cols-[150px_1fr_auto] sm:gap-4">
      <dt className="text-[13px] text-fg-muted">{label}</dt>
      <dd className="text-[14px] font-medium text-fg">{children}</dd>
      {aksi && <div className="sm:justify-self-end">{aksi}</div>}
    </div>
  );
}

/** 14 Profil: data akun sendiri dan keamanan login. */
export function ProfilAdmin({ profil }: { profil: DataProfil }) {
  const [ubahSandi, setUbahSandi] = React.useState(false);
  const [keluarSemua, setKeluarSemua] = React.useState(false);
  const [memproses, mulai] = React.useTransition();

  return (
    <HalamanAdmin>
      <KepalaHalaman judul="Profil" deskripsi="Data akun dan keamanan login Anda." />

      <section className={cn(KELAS_KARTU, "flex flex-wrap items-center justify-between gap-4 px-5 py-5")}>
        <div className="flex min-w-0 items-center gap-4">
          <AvatarInisial nama={profil.nama} ukuran="lg" className="h-16 w-16 shrink-0 text-[20px]" />
          <div className="min-w-0">
            <h2 className="text-[20px] font-bold text-fg">{profil.nama}</h2>
            <p className="text-[13.5px] text-fg-muted-strong">{[profil.peran, profil.instansi].filter(Boolean).join(" · ")}</p>
          </div>
        </div>
        <Badge tone={profil.aktif ? "sukses" : "bahaya"}>{profil.aktif ? "Akun aktif" : "Akun nonaktif"}</Badge>
      </section>

      <div className="grid grid-cols-1 items-start gap-6 [&>*]:min-w-0 lg:grid-cols-2">
        <section className={KELAS_KARTU}>
          <header className="border-b border-border px-5 py-4">
            <h2 className="text-[16px] font-semibold text-fg">Informasi akun</h2>
            <p className="text-[13px] text-fg-muted">Hubungi pengelola sistem bila nama atau instansi salah.</p>
          </header>
          <dl className="divide-y divide-border">
            <Baris label="Nama lengkap">{profil.nama}</Baris>
            <Baris label="Peran">{profil.peran}</Baris>
            <Baris label="Instansi">{profil.instansi ?? "–"}</Baris>
            <Baris label="Email">
              <span className="break-all">{profil.email ?? "–"}</span>
            </Baris>
            <Baris label="Nomor HP">{profil.hp ?? "–"}</Baris>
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
          {profil.terakhirMasuk ? `Terakhir masuk ${WAKTU.format(new Date(profil.terakhirMasuk))} WIB` : "Belum ada catatan masuk"}
        </p>
      </div>

      <DialogUbahSandi terbuka={ubahSandi} onTutup={() => setUbahSandi(false)} />

      <ModalKonfirmasi
        terbuka={keluarSemua}
        onTutup={() => setKeluarSemua(false)}
        catatanWajib={false}
        varian="bahaya"
        sedangMemproses={memproses}
        judul="Keluar dari semua perangkat?"
        konsekuensi="Semua sesi login akun ini dicabut, termasuk perangkat ini. Anda perlu masuk ulang."
        labelKonfirmasi="Keluar dari semua"
        onKonfirmasi={() => mulai(() => keluarSemuaAksi())}
      />
    </HalamanAdmin>
  );
}

function DialogUbahSandi({ terbuka, onTutup }: { terbuka: boolean; onTutup: () => void }) {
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
      const h = await ubahKataSandiAksi({ lama, baru });
      if (!h.ok) return setGalat(h.pesan);
      tampilkanToast({ jenis: "sukses", pesan: "Kata sandi diubah." });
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
          <Button type="submit" form="form-ubah-sandi" loading={memproses} disabled={!lama || baru.length < 8 || !ulang}>
            Simpan
          </Button>
        </>
      }
    >
      <form id="form-ubah-sandi" onSubmit={simpan} className="flex flex-col gap-4">
        <FormField label="Kata sandi saat ini" htmlFor="sandi-lama" required>
          <Input id="sandi-lama" type="password" autoComplete="current-password" value={lama} onChange={(e) => setLama(e.target.value)} />
        </FormField>
        <FormField label="Kata sandi baru" htmlFor="sandi-baru" required hint="Minimal 8 karakter.">
          <Input id="sandi-baru" type="password" autoComplete="new-password" value={baru} onChange={(e) => setBaru(e.target.value)} />
        </FormField>
        <FormField label="Ulangi kata sandi baru" htmlFor="sandi-ulang" required>
          <Input id="sandi-ulang" type="password" autoComplete="new-password" value={ulang} onChange={(e) => setUlang(e.target.value)} />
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
