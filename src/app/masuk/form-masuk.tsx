"use client";

import * as React from "react";
import { useActionState } from "react";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { masuk, mulaiGoogleAksi } from "./actions";
import { Button } from "@/components/ui";
import { KartuAuth } from "@/components/auth/kerangka-auth";
import {
  Pemisah,
  PesanGalat,
  TombolGoogle,
  KotakCentang,
} from "@/components/auth/bagian-auth";
import { TeksDokumenLegal } from "@/components/auth/dokumen-legal";
import { cn } from "@/lib/cn";
import {
  INPUT_AUTH,
  LABEL,
  TAUTAN,
  TOMBOL_UTAMA,
} from "@/components/auth/gaya";

function Judul({ judul, sub }: { judul: string; sub: React.ReactNode }) {
  return (
    <div className="mb-6">
      <h1 className="text-[26px] font-bold tracking-tight text-fg">{judul}</h1>
      <p className="mt-1.5 text-[14.5px] leading-relaxed text-fg-muted-strong">
        {sub}
      </p>
    </div>
  );
}

const kelasTautan = TAUTAN;

/** Masuk untuk semua peran (warga, petugas, operator, admin): email + kata sandi; warga juga bisa lewat Google. */
export function FormMasuk({ galatAwal }: { galatAwal?: string }) {
  const [tampilSandi, setTampilSandi] = React.useState(false);
  // Email disimpan di state agar tidak ikut dikosongkan React setelah login gagal; kata sandi sengaja dikosongkan.
  const [email, setEmail] = React.useState("");
  const sandiRef = React.useRef<HTMLInputElement>(null);
  const [hasilEmail, kirimEmail, prosesEmail] = useActionState(masuk, null);
  const [prosesGoogle, mulaiTransisiGoogle] = React.useTransition();
  // Galat dari URL (?galat=, mis. kembali dari Google) tampil sampai pengguna mengirim form.
  const [galatUrl, setGalatUrl] = React.useState(galatAwal ?? null);
  const sibuk = prosesEmail;

  function masukGoogle() {
    if (prosesGoogle) return;
    mulaiTransisiGoogle(() => mulaiGoogleAksi());
  }

  // Login gagal: fokus langsung ke kata sandi supaya cukup ketik ulang.
  React.useEffect(() => {
    if (hasilEmail?.pesan) sandiRef.current?.focus();
  }, [hasilEmail]);

  const pesan = hasilEmail?.pesan ?? galatUrl;

  return (
    <div className="space-y-5">
      <KartuAuth>
        <>
          <Judul
            judul="Masuk"
            sub="Masuk dengan email dan kata sandi akun ADUHAI Anda."
          />
          <TombolGoogle label="Masuk dengan Google" onClick={masukGoogle} />
          <div className="my-5">
            <Pemisah teks="atau pakai email" />
          </div>
          <form action={kirimEmail} onSubmit={() => setGalatUrl(null)} className="space-y-4">
            <div>
              <label htmlFor="masuk-email" className={LABEL}>
                Email
              </label>
              <input
                id="masuk-email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className={INPUT_AUTH}
              />
            </div>
            <div>
              <label htmlFor="masuk-sandi" className={LABEL}>
                Kata sandi
              </label>
              <div className="relative">
                <input
                  ref={sandiRef}
                  id="masuk-sandi"
                  name="password"
                  type={tampilSandi ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  placeholder="Masukkan kata sandi"
                  className={cn(INPUT_AUTH, "pr-12")}
                />
                <button
                  type="button"
                  onClick={() => setTampilSandi((v) => !v)}
                  aria-label={
                    tampilSandi
                      ? "Sembunyikan kata sandi"
                      : "Tampilkan kata sandi"
                  }
                  className="absolute right-1 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-control text-fg-muted transition-colors hover:bg-subtle hover:text-fg"
                >
                  {tampilSandi ? (
                    <EyeOff
                      className="h-[18px] w-[18px]"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  ) : (
                    <Eye
                      className="h-[18px] w-[18px]"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  )}
                </button>
              </div>
              <div className="mt-2.5 flex items-center justify-between gap-3">
                <KotakCentang name="ingat" defaultChecked kelasTeks="select-none text-[14px] text-fg-muted-strong">
                  Ingat saya
                </KotakCentang>
                <Link href="/lupa-sandi" className={cn(kelasTautan, "text-[14px]")}>
                  Lupa kata sandi?
                </Link>
              </div>
            </div>
            {pesan && <PesanGalat pesan={pesan} />}
            <Button
              type="submit"
              className={TOMBOL_UTAMA}
              loading={prosesEmail}
              disabled={sibuk}
            >
              Masuk
            </Button>
          </form>
          <p className="mt-5 text-center text-[14px] text-fg-muted-strong">
            Belum punya akun?{" "}
            <Link href="/daftar" className={kelasTautan}>
              Daftar
            </Link>
          </p>
          <p className="mt-3 text-center text-[12.5px] leading-relaxed text-fg-muted">
            <TeksDokumenLegal
              awalan="Dengan masuk, Anda menyetujui "
              akhiran=" ADUHAI."
            />
          </p>
        </>
      </KartuAuth>
    </div>
  );
}
