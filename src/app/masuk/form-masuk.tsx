"use client";

import * as React from "react";
import { startTransition, useActionState } from "react";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { masuk, masukCepat } from "./actions";
import type { Role } from "@/lib/role";
import { normalisasiHp } from "@/domain/data-warga";
import { Button } from "@/components/ui";
import { KartuAuth } from "@/components/auth/kerangka-auth";
import { GantiLayar } from "@/components/auth/ganti-layar";
import { InputHp } from "@/components/auth/input-hp";
import { InputOtp, useHitungMundur } from "@/components/auth/input-otp";
import { CatatanKeamanan, KotakCentang, LogoWhatsApp, Pemisah, PesanGalat, TombolGoogle } from "@/components/auth/bagian-auth";
import { TeksDokumenLegal } from "@/components/auth/dokumen-legal";
import { cn } from "@/lib/cn";
import { INPUT_AUTH, LABEL, KETERANGAN, TAUTAN, TOMBOL_GARIS, TOMBOL_UTAMA } from "@/components/auth/gaya";

type Layar = "hp" | "otp" | "email";

/** "812-3456-7890" → "+62 812-••••-7890" untuk ditampilkan di layar OTP. */
function samarkanHp(hp: string) {
  const d = hp.replace(/\D/g, "");
  return `+62 ${d.slice(0, 3)}-••••-${d.slice(-4)}`;
}

function Judul({ judul, sub }: { judul: string; sub: React.ReactNode }) {
  return (
    <div className="mb-6">
      <h1 className="text-[26px] font-bold tracking-tight text-fg">{judul}</h1>
      <p className="mt-1.5 text-[14.5px] leading-relaxed text-fg-muted-strong">{sub}</p>
    </div>
  );
}

const kelasTautan = TAUTAN;

export function FormMasuk({ demo }: { demo: boolean }) {
  const [layar, setLayar] = React.useState<Layar>("hp");
  const [arah, setArah] = React.useState<1 | -1>(1);
  const [hp, setHp] = React.useState("");
  const [otp, setOtp] = React.useState("");
  const [galat, setGalat] = React.useState<string | null>(null);
  const [getar, setGetar] = React.useState(0);
  const [tampilSandi, setTampilSandi] = React.useState(false);
  // Email disimpan di state agar tidak ikut dikosongkan React setelah login gagal; kata sandi sengaja dikosongkan.
  const [email, setEmail] = React.useState("");
  const sandiRef = React.useRef<HTMLInputElement>(null);
  const mundur = useHitungMundur(45);

  const [hasilEmail, kirimEmail, prosesEmail] = useActionState(masuk, null);
  const [hasilCepat, kirimCepat, prosesCepat] = useActionState(
    (_s: Awaited<ReturnType<typeof masukCepat>>, role: Role) => masukCepat(role),
    null,
  );
  const sibuk = prosesEmail || prosesCepat;

  // Login email gagal: fokus langsung ke kata sandi supaya cukup ketik ulang.
  React.useEffect(() => {
    if (hasilEmail?.pesan) sandiRef.current?.focus();
  }, [hasilEmail]);

  function pindah(ke: Layar, a: 1 | -1 = 1) {
    setGalat(null);
    setArah(a);
    setLayar(ke);
  }

  function gagal(pesan: string) {
    setGalat(pesan);
    setGetar((g) => g + 1);
  }

  function kirimKode(e: React.FormEvent) {
    e.preventDefault();
    if (!normalisasiHp(hp)) return gagal("Nomor HP tidak valid. Contoh: 812-3456-7890.");
    // TODO(hamim): kirim OTP SMS ke nomor ini (Supabase phone OTP).
    setOtp("");
    mundur.ulang();
    pindah("otp");
  }

  function masukOtp(e: React.FormEvent) {
    e.preventDefault();
    if (otp.length < 6) return gagal("Masukkan 6 digit kode OTP.");
    // TODO(hamim): verifikasi OTP. Sementara: mode demo masuk sebagai akun demo warga.
    if (demo) startTransition(() => kirimCepat("warga"));
    else gagal("Kode OTP tidak dapat diverifikasi. Coba lagi atau masuk dengan email.");
  }

  const pesan = galat ?? hasilEmail?.pesan ?? hasilCepat?.pesan ?? null;

  return (
    <div className="space-y-5">
      <KartuAuth>
        <GantiLayar kunci={layar} arah={arah}>
          {layar === "hp" && (
            <>
              <Judul judul="Masuk" sub="Masukkan nomor HP yang terdaftar. Kami kirim kode OTP untuk masuk." />
              {/* TODO(hamim): Supabase signInWithOAuth({ provider: "google" }). */}
              <TombolGoogle label="Masuk dengan Google" onClick={() => {}} />
              <div className="my-5">
                <Pemisah teks="atau pakai nomor HP" />
              </div>
              <form onSubmit={kirimKode} noValidate className="space-y-4">
                <div>
                  <label htmlFor="masuk-hp" className={LABEL}>
                    Nomor HP
                  </label>
                  <div key={getar} className={cn(galat && "animate-shake")}>
                    <InputHp id="masuk-hp" value={hp} onChange={setHp} invalid={!!galat} describedBy="masuk-hp-ket" />
                  </div>
                  <p id="masuk-hp-ket" className={KETERANGAN}>
                    Gunakan nomor yang dipakai saat mendaftar.
                  </p>
                </div>
                {pesan && <PesanGalat pesan={pesan} />}
                <Button type="submit" className={TOMBOL_UTAMA} disabled={sibuk}>
                  Kirim kode OTP
                </Button>
              </form>
              <p className="mt-5 text-center text-[14px] text-fg-muted-strong">
                Admin atau dinas?{" "}
                <button type="button" onClick={() => pindah("email")} className={kelasTautan}>
                  Masuk dengan email
                </button>
              </p>
              <div className="my-5">
                <Pemisah teks="Belum punya akun?" />
              </div>
              <Link
                href="/daftar"
                className={TOMBOL_GARIS}
              >
                Daftar sebagai warga
              </Link>
              <p className="mt-5 text-center text-[12.5px] leading-relaxed text-fg-muted">
                <TeksDokumenLegal
                  awalan="Dengan masuk, Anda menyetujui "
                  akhiran=" ADUHAI."
                />
              </p>
            </>
          )}

          {layar === "otp" && (
            <form onSubmit={masukOtp} noValidate>
              <Judul
                judul="Masukkan kode OTP"
                sub={
                  <>
                    Kode 6 digit sudah dikirim lewat SMS ke nomor{" "}
                    <span className="whitespace-nowrap font-semibold text-fg">
                      {samarkanHp(hp)}
                    </span>
                    .
                  </>
                }
              />
              <p id="label-otp" className="sr-only">
                Kode OTP
              </p>
              <div key={getar}>
                <InputOtp value={otp} onChange={setOtp} invalid={!!galat} idAwal="masuk-otp" labelledBy="label-otp" />
              </div>
              <p className="mt-3.5 text-[13.5px] text-fg-muted">
                Belum menerima kode?{" "}
                {mundur.sisa > 0 ? (
                  <span className="tabular-nums">Kirim ulang dalam {mundur.teks}</span>
                ) : (
                  <button type="button" onClick={mundur.ulang} className={kelasTautan}>
                    Kirim ulang
                  </button>
                )}
              </p>
              <div className="mt-5">
                <KotakCentang>
                  Ingat perangkat ini selama 30 hari
                  <span className="block text-[12.5px] text-fg-muted">Jangan centang di HP atau komputer milik orang lain.</span>
                </KotakCentang>
              </div>
              {pesan && (
                <div className="mt-4">
                  <PesanGalat pesan={pesan} />
                </div>
              )}
              <Button type="submit" className={cn(TOMBOL_UTAMA, "mt-5")} loading={prosesCepat}>
                Masuk
              </Button>
              <div className="mt-3 flex items-center justify-between text-[14px]">
                {/* TODO(hamim): kirim OTP lewat WhatsApp. */}
                <button
                  type="button"
                  onClick={mundur.ulang}
                  className="inline-flex min-h-11 cursor-pointer items-center gap-2 font-semibold text-[#15803D] transition-transform duration-[var(--duration-cepat)] hover:underline active:scale-[0.97]"
                >
                  <LogoWhatsApp />
                  Kirim lewat WhatsApp
                </button>
                <button type="button" onClick={() => pindah("hp", -1)} className={cn(kelasTautan, "min-h-11 text-fg")}>
                  Ganti nomor
                </button>
              </div>
              <div className="mt-3">
                <CatatanKeamanan />
              </div>
            </form>
          )}

          {layar === "email" && (
            <>
              <Judul
                judul="Masuk admin & dinas"
                sub="Gunakan email akun dinas. Setelah kata sandi, kami kirim kode OTP ke HP akun."
              />
              <form action={kirimEmail} className="space-y-4">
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
                    placeholder="nama@semarangkota.go.id"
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
                      aria-label={tampilSandi ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                      className="absolute right-1 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-control text-fg-muted transition-colors hover:bg-subtle hover:text-fg"
                    >
                      {tampilSandi ? (
                        <EyeOff className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
                      ) : (
                        <Eye className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {/* TODO(hamim): alur lupa kata sandi (reset lewat email). */}
                  <button type="button" className={cn(kelasTautan, "mt-2 text-[14px]")}>
                    Lupa kata sandi?
                  </button>
                </div>
                {pesan && <PesanGalat pesan={pesan} />}
                <Button type="submit" className={TOMBOL_UTAMA} loading={prosesEmail} disabled={sibuk}>
                  Lanjut
                </Button>
              </form>
              <p className="mt-5 text-center text-[14px] text-fg-muted-strong">
                Warga atau petugas lapangan?{" "}
                <button type="button" onClick={() => pindah("hp", -1)} className={kelasTautan}>
                  Masuk dengan nomor HP
                </button>
              </p>
              <p className="mt-4 text-center text-[12.5px] leading-relaxed text-fg-muted">
                Akun admin dan operator dibuat oleh Admin Kota. Tidak ada pendaftaran mandiri.
              </p>
            </>
          )}
        </GantiLayar>
      </KartuAuth>

    </div>
  );
}
