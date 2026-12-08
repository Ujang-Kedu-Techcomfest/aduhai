"use client";

import * as React from "react";
import { FormKeluar } from "@/components/auth/form-keluar";
import {
  keluarPerangkatLainPetugasAksi,
  keluarSemuaPetugasAksi,
  simpanPrefNotifPetugasAksi,
} from "@/app/petugas/actions";
import { useToast } from "@/components/ui";
import type { PrefNotifPetugas } from "@/server/dal/notifikasi-petugas";
import type { ProfilLengkapPetugas } from "@/server/dal/petugas-tampilan";
import { AppBarHp, formatTanggalJamWib, inisialPetugas } from "./halaman-petugas";
import { BarisTogglePref } from "./notifikasi-petugas";

export function ProfilPetugasClient({
  profil,
  prefAwal,
}: {
  profil: ProfilLengkapPetugas;
  prefAwal: PrefNotifPetugas;
}) {
  const { tampilkanToast } = useToast();
  const [pref, setPref] = React.useState<PrefNotifPetugas>(prefAwal);
  const [, startSimpan] = React.useTransition();
  const [sedangKeluarLain, startKeluarLain] = React.useTransition();

  function ubahPref(kunci: "hasilCek" | "batasWaktu", nilaiBaru: boolean) {
    const baru: PrefNotifPetugas = { ...pref, [kunci]: nilaiBaru };
    setPref(baru);
    startSimpan(async () => {
      const h = await simpanPrefNotifPetugasAksi(baru);
      if (!h.ok) {
        setPref(pref);
        tampilkanToast({ jenis: "gagal", pesan: h.pesan });
        return;
      }
      tampilkanToast({ jenis: "sukses", pesan: "Preferensi notifikasi diperbarui." });
    });
  }

  function keluarkanPerangkatLain() {
    startKeluarLain(async () => {
      const h = await keluarPerangkatLainPetugasAksi();
      if (!h.ok) {
        tampilkanToast({ jenis: "gagal", pesan: h.pesan });
        return;
      }
      tampilkanToast({ jenis: "sukses", pesan: "Semua sesi di perangkat lain telah dikeluarkan." });
    });
  }

  return (
    <div>
      {/* App Bar HP sesuai Figma M18 */}
      <AppBarHp judul="Profil & Notifikasi" kembaliHref="/petugas/lainnya" />

      {/* ═══════════════════ TAMPILAN HP (< lg, M18 Profil & Notifikasi) ═══════════════════ */}
      <div className="mx-auto max-w-xl space-y-5 px-4 pt-4 lg:hidden">
        <div className="flex items-center gap-3.5 rounded-card border border-border bg-card p-4 shadow-card">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] text-[18px] font-bold text-white">
            {inisialPetugas(profil.nama)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[17px] font-bold text-fg">{profil.nama}</p>
            <p className="truncate text-[13px] text-fg-muted">
              Petugas lapangan · {profil.opdSingkatan}
            </p>
            <p className="truncate text-[12.5px] text-fg-muted">
              Wilayah: {profil.kecamatanNama ?? "Seluruh cakupan OPD"}
            </p>
          </div>
        </div>

        <section>
          <h2 className="mb-2 text-[13px] font-bold text-fg-muted-strong">Kirim notifikasi saat</h2>
          <div className="divide-y divide-border rounded-card border border-border bg-card px-4 shadow-card">
            <BarisTogglePref judul="Tugas baru ditugaskan" aktif terkunci />
            <BarisTogglePref judul="Foto bukti diminta ulang" aktif terkunci />
            <BarisTogglePref
              judul="Batas waktu tinggal 1 hari"
              aktif={pref.batasWaktu}
              onUbah={(v) => ubahPref("batasWaktu", v)}
            />
            <BarisTogglePref
              judul="Hasil pemeriksaan bukti"
              aktif={pref.hasilCek}
              onUbah={(v) => ubahPref("hasilCek", v)}
            />
          </div>
        </section>

        <section>
          <h2 className="mb-2 text-[13px] font-bold text-fg-muted-strong">Saluran</h2>
          <div className="divide-y divide-border rounded-card border border-border bg-card px-4 shadow-card">
            <div className="py-3.5">
              <p className="text-[14px] font-semibold text-fg">Notifikasi di aplikasi web</p>
              <p className="mt-0.5 text-[12.5px] text-fg-muted">Aktif secara langsung (Realtime) di perangkat ini</p>
            </div>
            <div className="py-3.5">
              <p className="text-[14px] font-semibold text-fg">WhatsApp</p>
              <p className="mt-0.5 text-[12.5px] text-fg-muted">
                {profil.noHpSamar ?? "Belum terdaftar — hubungi Operator OPD"}
              </p>
            </div>
            <div className="py-3.5">
              <p className="text-[14px] font-semibold text-fg">Email dinas</p>
              <p className="mt-0.5 truncate text-[12.5px] text-fg-muted">{profil.email ?? "—"}</p>
            </div>
          </div>
        </section>

        <section>
          <h2 className="mb-2 text-[13px] font-bold text-fg-muted-strong">Masuk &amp; perangkat</h2>
          <div className="divide-y divide-border rounded-card border border-border bg-card px-4 shadow-card">
            <div className="py-3.5">
              <p className="text-[14px] font-semibold text-fg">Masuk dengan akun petugas</p>
              <p className="mt-0.5 text-[12.5px] text-fg-muted">
                {profil.noHpSamar
                  ? `Terdaftar pada nomor ${profil.noHpSamar}. Ganti nomor melalui Operator ${profil.opdSingkatan}.`
                  : `Dikelola oleh Operator ${profil.opdSingkatan}.`}
              </p>
            </div>
            <div className="py-3.5">
              <p className="text-[14px] font-semibold text-fg">Perangkat aktif</p>
              <p className="mt-0.5 text-[12.5px] text-fg-muted">
                Perangkat ini. Akun petugas bersifat pribadi dan tercatat di jejak audit.
              </p>
            </div>
            <div className="py-3.5">
              <button
                type="button"
                disabled={sedangKeluarLain}
                onClick={keluarkanPerangkatLain}
                className="w-full cursor-pointer text-left"
              >
                <p className="text-[14px] font-semibold text-brand">
                  {sedangKeluarLain ? "Mengeluarkan perangkat lain…" : "Keluar dari perangkat lain"}
                </p>
                <p className="mt-0.5 text-[12.5px] text-fg-muted">Gunakan bila HP lama hilang atau dipinjam.</p>
              </button>
            </div>
            <div className="py-3.5">
              <FormKeluar>
                <button type="submit" className="w-full cursor-pointer text-left">
                  <p className="text-[14px] font-semibold text-status-bahaya-fg">Keluar dari akun ini</p>
                  <p className="mt-0.5 text-[12.5px] text-fg-muted">
                    {profil.terakhirMasuk ? `Terakhir masuk ${formatTanggalJamWib(profil.terakhirMasuk)} WIB` : "Akhiri sesi pada perangkat ini"}
                  </p>
                </button>
              </FormKeluar>
            </div>
          </div>
        </section>
      </div>

      {/* ═══════════════════ TAMPILAN DESKTOP (>= lg, D09 Profil) ═══════════════════ */}
      <div className="hidden space-y-6 lg:block">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-fg">Profil</h1>
          <p className="mt-1 text-[14px] text-fg-muted">Data akun dan keamanan login Anda.</p>
        </div>

        {/* Kartu identitas atas sesuai D09 */}
        <div className="flex items-center justify-between gap-4 rounded-card border border-border bg-card p-6 shadow-card">
          <div className="flex items-center gap-4">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#1E40AF] to-[#0F2C59] text-[20px] font-bold text-white">
              {inisialPetugas(profil.nama)}
            </span>
            <div>
              <h2 className="text-[20px] font-bold text-fg">{profil.nama}</h2>
              <p className="mt-0.5 text-[13.5px] text-fg-muted">
                Petugas Lapangan · {profil.opdNama}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center rounded-full bg-status-sukses-bg px-3 py-1 text-[12.5px] font-semibold text-status-sukses-fg">
            {profil.aktif ? "Akun aktif" : "Nonaktif"}
          </span>
        </div>

        {/* 2 Kolom: Informasi akun + Keamanan login & Notifikasi */}
        <div className="grid grid-cols-2 items-start gap-6">
          <section className="rounded-card border border-border bg-card p-6 shadow-card">
            <h3 className="text-[16px] font-bold text-fg">Informasi akun</h3>
            <p className="mt-0.5 text-[12.5px] text-fg-muted">
              Hubungi operator dinas atau admin bila nama atau instansi salah.
            </p>

            <dl className="mt-4 divide-y divide-border text-[13.5px]">
              <div className="grid grid-cols-3 gap-3 py-3">
                <dt className="text-fg-muted">Nama lengkap</dt>
                <dd className="col-span-2 font-semibold text-fg">{profil.nama}</dd>
              </div>
              <div className="grid grid-cols-3 gap-3 py-3">
                <dt className="text-fg-muted">NIP</dt>
                <dd className="col-span-2 font-semibold text-fg tabular-nums">{profil.nip ?? "—"}</dd>
              </div>
              <div className="grid grid-cols-3 gap-3 py-3">
                <dt className="text-fg-muted">Nomor HP</dt>
                <dd className="col-span-2 font-semibold text-fg tabular-nums">
                  {profil.noHp ?? "Belum diisi"}
                </dd>
              </div>
              <div className="grid grid-cols-3 gap-3 py-3">
                <dt className="text-fg-muted">Email</dt>
                <dd className="col-span-2 truncate font-semibold text-fg">{profil.email ?? "—"}</dd>
              </div>
              <div className="grid grid-cols-3 gap-3 py-3">
                <dt className="text-fg-muted">Wilayah kerja</dt>
                <dd className="col-span-2 font-semibold text-fg">
                  {profil.kecamatanNama ? `Kec. ${profil.kecamatanNama}` : "Seluruh wilayah OPD"}
                </dd>
              </div>
              <div className="grid grid-cols-3 gap-3 py-3">
                <dt className="text-fg-muted">Akun dibuat oleh</dt>
                <dd className="col-span-2 font-semibold text-fg">Operator {profil.opdSingkatan}</dd>
              </div>
            </dl>
          </section>

          <div className="space-y-6">
            <section className="rounded-card border border-border bg-card p-6 shadow-card">
              <h3 className="text-[16px] font-bold text-fg">Keamanan login</h3>

              <dl className="mt-3 divide-y divide-border text-[13.5px]">
                <div className="grid grid-cols-3 gap-3 py-3">
                  <dt className="text-fg-muted">Cara masuk</dt>
                  <dd className="col-span-2 font-semibold text-fg">Akun resmi dinas (OTP / kredensial dinas)</dd>
                </div>
                <div className="grid grid-cols-3 gap-3 py-3">
                  <dt className="text-fg-muted">Ganti nomor HP</dt>
                  <dd className="col-span-2 font-semibold text-fg">
                    Minta ke Operator {profil.opdSingkatan}; masuk ulang setelah diperbarui
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <dt className="text-fg-muted">Sesi aktif</dt>
                    <dd className="mt-0.5 font-semibold text-fg">HP lapangan dan peramban desktop</dd>
                  </div>
                  <form action={keluarSemuaPetugasAksi}>
                    <button
                      type="submit"
                      className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center rounded-control border border-[#FECACA] bg-card px-3.5 text-[12.5px] font-semibold text-status-bahaya-fg transition-colors hover:bg-status-bahaya-bg"
                    >
                      Keluar dari semua
                    </button>
                  </form>
                </div>
              </dl>
            </section>

            <section className="rounded-card border border-border bg-card p-6 shadow-card">
              <h3 className="text-[16px] font-bold text-fg">Preferensi notifikasi</h3>
              <div className="mt-2 divide-y divide-border">
                <BarisTogglePref judul="Tugas baru ditugaskan" aktif terkunci />
                <BarisTogglePref judul="Permintaan foto ulang dari admin" aktif terkunci />
                <BarisTogglePref
                  judul="Hasil pemeriksaan bukti"
                  aktif={pref.hasilCek}
                  onUbah={(v) => ubahPref("hasilCek", v)}
                />
                <BarisTogglePref
                  judul="Pengingat batas waktu"
                  aktif={pref.batasWaktu}
                  onUbah={(v) => ubahPref("batasWaktu", v)}
                />
              </div>
            </section>
          </div>
        </div>

        {/* Baris keluar bawah sesuai D09 */}
        <div className="flex items-center gap-4">
          <FormKeluar>
            <button
              type="submit"
              className="inline-flex h-10 cursor-pointer items-center justify-center rounded-control border border-[#FECACA] bg-status-bahaya-bg/45 px-4 text-[13.5px] font-semibold text-status-bahaya-fg transition-colors hover:bg-status-bahaya-bg"
            >
              Keluar dari akun
            </button>
          </FormKeluar>
          {profil.terakhirMasuk && (
            <span className="text-[12.5px] text-fg-muted">
              Terakhir masuk {formatTanggalJamWib(profil.terakhirMasuk)} WIB
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
