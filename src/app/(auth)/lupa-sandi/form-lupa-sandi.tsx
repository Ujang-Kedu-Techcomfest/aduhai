"use client";

import { IkonTukar } from "@/components/gerak/ikon-tukar";
import * as React from "react";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui";
import { KartuAuth } from "@/components/auth/kerangka-auth";
import { GantiLayar } from "@/components/auth/ganti-layar";
import { InputOtp, useHitungMundur } from "@/components/auth/input-otp";
import { PesanGalat } from "@/components/auth/bagian-auth";
import { INPUT_AUTH, KETERANGAN, LABEL, TAUTAN, TOMBOL_UTAMA } from "@/components/auth/gaya";
import { cn } from "@/lib/cn";
import { batalPemulihanAksi, kirimKodeAturUlangAksi, simpanSandiBaruAksi, verifikasiKodeAturUlangAksi } from "./actions";

function Judul({ judul, sub }: { judul: string; sub: React.ReactNode }) {
  return (
    <div className="mb-6">
      <h1 className="text-[26px] font-bold tracking-tight text-fg">{judul}</h1>
      <p className="mt-1.5 text-[14.5px] leading-relaxed text-fg-muted-strong">{sub}</p>
    </div>
  );
}

/** Atur ulang kata sandi: email → verifikasi kode 6 digit → kata sandi baru (hanya setelah kode benar). Semua peran. */
export function FormLupaSandi() {
  const [layar, setLayar] = React.useState<"email" | "kode" | "sandi">("email");
  const [arah, setArah] = React.useState<1 | -1>(1);
  const [email, setEmail] = React.useState("");
  const [kode, setKode] = React.useState("");
  const [sandi, setSandi] = React.useState("");
  const [ulang, setUlang] = React.useState("");
  const [tampil, setTampil] = React.useState(false);
  const [galat, setGalat] = React.useState<string | null>(null);
  const [proses, mulai] = React.useTransition();
  const mundur = useHitungMundur(60);

  function kirim(e?: React.FormEvent) {
    e?.preventDefault();
    setGalat(null);
    mulai(async () => {
      const h = await kirimKodeAturUlangAksi(email);
      if (!h.ok) return setGalat(h.pesan);
      mundur.ulang();
      setKode("");
      setArah(1);
      setLayar("kode");
    });
  }

  function verifikasi(e?: React.FormEvent) {
    e?.preventDefault();
    setGalat(null);
    mulai(async () => {
      const h = await verifikasiKodeAturUlangAksi(email, kode);
      if (!h.ok) return setGalat(h.pesan);
      setSandi("");
      setUlang("");
      setArah(1);
      setLayar("sandi");
    });
  }

  function simpan(e: React.FormEvent) {
    e.preventDefault();
    setGalat(null);
    mulai(async () => {
      const h = await simpanSandiBaruAksi(sandi, ulang);
      if (h && !h.ok) {
        setGalat(h.pesan);
        // Sesi pemulihan habis: kembali minta kode.
        if (h.pesan.startsWith("Sesi pemulihan")) {
          setArah(-1);
          setLayar("kode");
          setKode("");
        }
      }
    });
  }

  function gantiEmail() {
    setGalat(null);
    setArah(-1);
    setLayar("email");
    void batalPemulihanAksi();
  }

  return (
    <KartuAuth>
      <GantiLayar kunci={layar} arah={arah}>
        {layar === "email" ? (
          <form onSubmit={kirim} noValidate className="space-y-4">
            <Judul judul="Lupa kata sandi" sub="Masukkan email akun Anda. Kami kirim kode 6 digit untuk membuat kata sandi baru." />
            <div>
              <label htmlFor="lupa-email" className={LABEL}>
                Email
              </label>
              <input
                id="lupa-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className={INPUT_AUTH}
              />
            </div>
            {galat && <PesanGalat pesan={galat} />}
            <Button type="submit" className={TOMBOL_UTAMA} loading={proses}>
              Kirim kode
            </Button>
            <p className="pt-1 text-center text-[14px] text-fg-muted-strong">
              Ingat kata sandi?{" "}
              <Link href="/masuk" className={TAUTAN}>
                Masuk
              </Link>
            </p>
          </form>
        ) : layar === "kode" ? (
          <form onSubmit={verifikasi} noValidate className="space-y-4">
            <Judul
              judul="Masukkan kode verifikasi"
              sub={
                <>
                  Jika <span className="font-semibold text-fg">{email.trim().toLowerCase()}</span> terdaftar, kode 6 digit sudah dikirim ke
                  email tersebut. Periksa juga folder Spam.
                </>
              }
            />
            <div>
              <p id="label-kode-lupa" className={LABEL}>
                Kode dari email
              </p>
              <InputOtp value={kode} onChange={setKode} idAwal="lupa-kode" labelledBy="label-kode-lupa" invalid={!!galat} />
              <p className="mt-2 text-[13.5px] text-fg-muted">
                Belum menerima kode?{" "}
                {mundur.sisa > 0 ? (
                  <span className="tabular-nums">Kirim ulang dalam {mundur.teks}</span>
                ) : (
                  <button type="button" onClick={() => kirim()} className={TAUTAN}>
                    Kirim ulang
                  </button>
                )}
              </p>
            </div>
            {galat && <PesanGalat pesan={galat} />}
            <Button type="submit" className={TOMBOL_UTAMA} loading={proses} disabled={kode.replace(/\D/g, "").length !== 6}>
              Verifikasi kode
            </Button>
            <div className="flex justify-end">
              <button type="button" onClick={gantiEmail} className={cn(TAUTAN, "min-h-11 text-[14px] text-fg")}>
                Ganti email
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={simpan} noValidate className="space-y-4">
            <Judul
              judul="Buat kata sandi baru"
              sub={
                <>
                  Kode terverifikasi untuk <span className="font-semibold text-fg">{email.trim().toLowerCase()}</span>. Buat kata sandi baru untuk
                  akun Anda.
                </>
              }
            />
            <div>
              <label htmlFor="lupa-sandi" className={LABEL}>
                Kata sandi baru
              </label>
              <div className="relative">
                <input
                  id="lupa-sandi"
                  type={tampil ? "text" : "password"}
                  autoComplete="new-password"
                  value={sandi}
                  onChange={(e) => setSandi(e.target.value)}
                  aria-describedby="lupa-sandi-ket"
                  className={cn(INPUT_AUTH, "pr-12")}
                />
                <button
                  type="button"
                  onClick={() => setTampil((v) => !v)}
                  aria-label={tampil ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                  className="absolute right-1 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-control text-fg-muted transition-colors hover:bg-subtle hover:text-fg"
                >
                  <IkonTukar aktif={tampil} ikonDiam={Eye} ikonAktif={EyeOff} className="h-[18px] w-[18px]" />
                </button>
              </div>
              <p id="lupa-sandi-ket" className={KETERANGAN}>
                Minimal 8 karakter, huruf dan angka.
              </p>
            </div>
            <div>
              <label htmlFor="lupa-ulang" className={LABEL}>
                Ulangi kata sandi baru
              </label>
              <input
                id="lupa-ulang"
                type={tampil ? "text" : "password"}
                autoComplete="new-password"
                value={ulang}
                onChange={(e) => setUlang(e.target.value)}
                className={INPUT_AUTH}
              />
            </div>
            {galat && <PesanGalat pesan={galat} />}
            <Button type="submit" className={TOMBOL_UTAMA} loading={proses}>
              Simpan &amp; masuk
            </Button>
            <div className="flex justify-end">
              <button type="button" onClick={gantiEmail} className={cn(TAUTAN, "min-h-11 text-[14px] text-fg")}>
                Batal
              </button>
            </div>
          </form>
        )}
      </GantiLayar>
    </KartuAuth>
  );
}
