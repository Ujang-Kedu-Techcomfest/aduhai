"use client";

import * as React from "react";
import Link from "next/link";
import { Check, CircleCheckBig, Lock, MessageCircle } from "lucide-react";
import { daftar, periksaDataWargaAksi } from "./actions";
import {
  normalisasiNik,
  validasiDataWarga,
  type FieldDataWarga,
  type InputDataWarga,
  type KecamatanSemarang,
} from "@/domain/data-warga";
import { KECAMATAN_SEMARANG, KELURAHAN_SEMARANG, KOTA_KABUPATEN } from "@/lib/wilayah-semarang";
import { Button, Select } from "@/components/ui";
import { KartuAuth } from "@/components/auth/kerangka-auth";
import { GantiLayar } from "@/components/auth/ganti-layar";
import { InputHp } from "@/components/auth/input-hp";
import { InputOtp, useHitungMundur } from "@/components/auth/input-otp";
import { CatatanKeamanan, Pemisah, PesanGalat, StepperDaftar, TombolGoogle } from "@/components/auth/bagian-auth";
import { cn } from "@/lib/cn";
import { INPUT_AUTH, INPUT_GALAT, KETERANGAN, LABEL, TAUTAN, TOMBOL_UTAMA } from "@/components/auth/gaya";

type Layar = "data" | "otp" | "berhasil";

const KOSONG: InputDataWarga = {
  nama: "",
  nik: "",
  noHp: "",
  email: "",
  kota: "Kota Semarang",
  kecamatan: "",
  kelurahan: "",
  setuju: false,
};

/** "3374012345670021" → "3374 0123 4567 0021" saat diketik. */
function formatNik(teks: string) {
  return teks.replace(/\D/g, "").slice(0, 16).replace(/(\d{4})(?=\d)/g, "$1 ");
}

function samarkanHp(hp: string) {
  const d = hp.replace(/\D/g, "");
  return `+62 ${d.slice(0, 3)}-••••-${d.slice(-4)}`;
}

const kelasTautan = TAUTAN;

/** Satu field: label, kontrol, lalu pesan galat (merah) atau keterangan (abu). */
function Field({
  id,
  label,
  ket,
  galat,
  children,
}: {
  id: string;
  label: string;
  ket?: string;
  galat?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      <div className={cn(galat && "animate-shake")}>{children}</div>
      {(galat || ket) && (
        <p id={`${id}-ket`} className={cn(KETERANGAN, galat && "font-medium text-status-bahaya-fg")}>
          {galat ?? ket}
        </p>
      )}
    </div>
  );
}

export function FormDaftar() {
  const [layar, setLayar] = React.useState<Layar>("data");
  const [arah, setArah] = React.useState<1 | -1>(1);
  const [google, setGoogle] = React.useState(false);
  const [data, setData] = React.useState<InputDataWarga>(KOSONG);
  const [galatField, setGalatField] = React.useState<{ field: FieldDataWarga; pesan: string } | null>(null);
  const [galatUmum, setGalatUmum] = React.useState<string | null>(null);
  const [otp, setOtp] = React.useState("");
  const [getar, setGetar] = React.useState(0);
  const [proses, setProses] = React.useState(false);
  const mundur = useHitungMundur(45);

  const ubah = <K extends keyof InputDataWarga>(k: K, v: InputDataWarga[K]) => {
    setData((d) => ({ ...d, [k]: v, ...(k === "kecamatan" ? { kelurahan: "" } : {}) }));
    if (galatField?.field === k) setGalatField(null);
  };
  const galatDari = (f: FieldDataWarga) => (galatField?.field === f ? galatField.pesan : undefined);
  const kelurahanPilihan = KELURAHAN_SEMARANG[data.kecamatan as KecamatanSemarang];

  function pindah(ke: Layar, a: 1 | -1 = 1) {
    setGalatUmum(null);
    setArah(a);
    setLayar(ke);
  }

  async function kirimData(e: React.FormEvent) {
    e.preventDefault();
    setGalatUmum(null);
    const lokal = validasiDataWarga(data);
    if (!lokal.ok) {
      setGalatField({ field: lokal.field, pesan: lokal.pesan });
      setGetar((g) => g + 1);
      // Fokus setelah form di-render ulang (getaran galat), supaya pembaca layar langsung ke field salah.
      setTimeout(() => document.getElementById(`daftar-${lokal.field}`)?.focus(), 30);
      return;
    }
    setProses(true);
    const hasil = await periksaDataWargaAksi(data);
    setProses(false);
    if (!hasil.ok) {
      if (hasil.field) setGalatField({ field: hasil.field, pesan: hasil.pesan });
      else setGalatUmum(hasil.pesan);
      setGetar((g) => g + 1);
      return;
    }
    // TODO(hamim): kirim OTP SMS ke data.noHp.
    setOtp("");
    mundur.ulang();
    pindah("otp");
  }

  async function selesaikan(e: React.FormEvent) {
    e.preventDefault();
    if (otp.length < 6) {
      setGalatUmum("Masukkan 6 digit kode OTP.");
      setGetar((g) => g + 1);
      return;
    }
    // TODO(hamim): verifikasi OTP dulu; `daftar` hanya dipanggil bila kode benar.
    setProses(true);
    const hasil = await daftar(data);
    setProses(false);
    if (!hasil.ok) {
      if (hasil.field) {
        setGalatField({ field: hasil.field, pesan: hasil.pesan });
        pindah("data", -1);
      } else {
        setGalatUmum(hasil.pesan);
        setGetar((g) => g + 1);
      }
      return;
    }
    pindah("berhasil");
  }

  return (
    <KartuAuth>
      <GantiLayar kunci={layar} arah={arah}>
        {layar === "data" && (
          <form onSubmit={kirimData} noValidate key={getar}>
            <StepperDaftar langkah={1} />
            <h1 className="mt-5 text-[26px] font-bold tracking-tight text-fg">
              {google ? "Lengkapi data Anda" : "Daftar sebagai warga"}
            </h1>
            <p className="mt-1.5 text-[14.5px] leading-relaxed text-fg-muted-strong">
              {google
                ? "Akun Google sudah terhubung. Lengkapi NIK, nomor HP, dan wilayah untuk mengaktifkan akun."
                : "Satu NIK dan satu nomor HP untuk satu akun. Data pribadi Anda tidak tampil di papan publik."}
            </p>

            <div className="mt-5">
              {google ? (
                <div className="flex items-center justify-between gap-3 rounded-control border border-border bg-subtle px-4 py-3">
                  <span className="text-[14px]">
                    <span className="block font-semibold text-fg">Terhubung dengan Google</span>
                    <span className="block text-[13px] text-fg-muted-strong">Email diisi dari akun Google</span>
                  </span>
                  <button type="button" onClick={() => setGoogle(false)} className={cn(kelasTautan, "min-h-11 text-[14px] text-fg")}>
                    Ganti akun
                  </button>
                </div>
              ) : (
                <>
                  {/* TODO(hamim): Supabase signInWithOAuth({ provider: "google" }), lalu kembali ke mode lengkapi. */}
                  <TombolGoogle label="Daftar dengan Google" onClick={() => setGoogle(true)} />
                  <div className="mt-5">
                    <Pemisah teks="atau isi data" />
                  </div>
                </>
              )}
            </div>

            <div className="mt-5 space-y-4">
              <Field id="daftar-nama" label="Nama lengkap" ket="Sesuai KTP." galat={galatDari("nama")}>
                <input
                  id="daftar-nama"
                  autoComplete="name"
                  value={data.nama}
                  onChange={(e) => ubah("nama", e.target.value)}
                  aria-invalid={!!galatDari("nama") || undefined}
                  aria-describedby="daftar-nama-ket"
                  className={cn(INPUT_AUTH, galatDari("nama") && INPUT_GALAT)}
                />
              </Field>

              <Field id="daftar-nik" label="NIK" ket="16 digit, dicocokkan dengan data Dukcapil." galat={galatDari("nik")}>
                <div className="relative">
                  <input
                    id="daftar-nik"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="3374 0123 4567 0021"
                    value={data.nik}
                    onChange={(e) => ubah("nik", formatNik(e.target.value))}
                    aria-invalid={!!galatDari("nik") || undefined}
                    aria-describedby="daftar-nik-ket"
                    className={cn(
                      INPUT_AUTH,
                      "pr-11 tabular-nums",
                      galatDari("nik") && INPUT_GALAT,
                    )}
                  />
                  {normalisasiNik(data.nik) && (
                    <Check
                      className="auth-muncul absolute right-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-status-sukses-fg"
                      strokeWidth={2.5}
                      aria-label="NIK 16 digit"
                    />
                  )}
                </div>
              </Field>

              <Field
                id="daftar-noHp"
                label="Nomor HP"
                ket="Kode OTP dikirim ke nomor ini. Nomor ini dipakai untuk masuk."
                galat={galatDari("noHp")}
              >
                <InputHp
                  id="daftar-noHp"
                  value={data.noHp}
                  onChange={(v) => ubah("noHp", v)}
                  invalid={!!galatDari("noHp")}
                  describedBy="daftar-noHp-ket"
                />
              </Field>

              <Field
                id="daftar-email"
                label="Email"
                ket={google ? "Gunakan email akun Google Anda." : "Untuk notifikasi dan memulihkan akun bila nomor HP berganti."}
                galat={galatDari("email")}
              >
                <div className="relative">
                  <input
                    id="daftar-email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    value={data.email}
                    onChange={(e) => ubah("email", e.target.value)}
                    aria-invalid={!!galatDari("email") || undefined}
                    aria-describedby="daftar-email-ket"
                    className={cn(
                      INPUT_AUTH,
                      google && "pr-11",
                      galatDari("email") && INPUT_GALAT,
                    )}
                  />
                  {google && (
                    <Lock className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted" strokeWidth={2} aria-hidden="true" />
                  )}
                </div>
              </Field>

              <Field id="daftar-kota" label="Kota/Kabupaten" ket="Pilih sesuai alamat KTP atau domisili saat ini." galat={galatDari("kota")}>
                <Select
                  className="[&>button]:h-12 [&>button]:text-[16px]"
                  id="daftar-kota"
                  value={data.kota}
                  onValueChange={(v) => ubah("kota", v)}
                  options={KOTA_KABUPATEN.map((k) => ({ value: k, label: k }))}
                  aria-describedby="daftar-kota-ket"
                  hasError={!!galatDari("kota")}
                />
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="daftar-kecamatan" label="Kecamatan" galat={galatDari("kecamatan")}>
                  <Select
                  className="[&>button]:h-12 [&>button]:text-[16px]"
                    id="daftar-kecamatan"
                    value={data.kecamatan}
                    onValueChange={(v) => ubah("kecamatan", v)}
                    placeholder="Pilih kecamatan"
                    options={KECAMATAN_SEMARANG.map((k) => ({ value: k, label: k }))}
                    hasError={!!galatDari("kecamatan")}
                  />
                </Field>
                <Field id="daftar-kelurahan" label="Kelurahan" galat={galatDari("kelurahan")}>
                  {kelurahanPilihan ? (
                    <Select
                  className="[&>button]:h-12 [&>button]:text-[16px]"
                      id="daftar-kelurahan"
                      value={data.kelurahan}
                      onValueChange={(v) => ubah("kelurahan", v)}
                      placeholder="Pilih kelurahan"
                      options={kelurahanPilihan.map((k) => ({ value: k, label: k }))}
                      hasError={!!galatDari("kelurahan")}
                    />
                  ) : (
                    <input
                      id="daftar-kelurahan"
                      value={data.kelurahan}
                      onChange={(e) => ubah("kelurahan", e.target.value)}
                      placeholder={data.kecamatan ? "Tulis kelurahan" : "Pilih kecamatan dulu"}
                      disabled={!data.kecamatan}
                      aria-invalid={!!galatDari("kelurahan") || undefined}
                      className={cn(INPUT_AUTH, galatDari("kelurahan") && INPUT_GALAT)}
                    />
                  )}
                </Field>
              </div>

              <div className={cn(galatDari("setuju") && "animate-shake")}>
                <label className="flex cursor-pointer items-start gap-2.5">
                  <input
                    id="daftar-setuju"
                    type="checkbox"
                    checked={data.setuju}
                    onChange={(e) => ubah("setuju", e.target.checked)}
                    className="mt-0.5 h-[18px] w-[18px] shrink-0 cursor-pointer accent-brand"
                  />
                  <span className="text-[14px] leading-relaxed text-fg">
                    Saya setuju dengan Ketentuan Layanan dan Kebijakan Privasi, dan menyatakan data di atas benar.
                  </span>
                </label>
                {galatDari("setuju") && (
                  <p className="mt-1.5 text-[13px] font-medium text-status-bahaya-fg">{galatDari("setuju")}</p>
                )}
              </div>
            </div>

            {galatUmum && (
              <div className="mt-4">
                <PesanGalat pesan={galatUmum} />
              </div>
            )}
            <Button type="submit" className={cn(TOMBOL_UTAMA, "mt-5")} loading={proses}>
              Daftar &amp; kirim kode OTP
            </Button>
            <p className="mt-4 text-center text-[14px] text-fg-muted-strong">
              Sudah punya akun?{" "}
              <Link href="/masuk" className={kelasTautan}>
                Masuk
              </Link>
            </p>
          </form>
        )}

        {layar === "otp" && (
          <form onSubmit={selesaikan} noValidate>
            <StepperDaftar langkah={2} />
            <h1 className="mt-5 text-[26px] font-bold tracking-tight text-fg">Verifikasi nomor HP</h1>
            <p className="mt-1.5 text-[14.5px] leading-relaxed text-fg-muted-strong">
              Kode 6 digit sudah dikirim lewat SMS ke nomor {samarkanHp(data.noHp)}.
            </p>
            <p id="label-otp-daftar" className="sr-only">
              Kode OTP
            </p>
            <div className="mt-6" key={getar}>
              <InputOtp value={otp} onChange={setOtp} invalid={!!galatUmum} idAwal="daftar-otp" labelledBy="label-otp-daftar" />
            </div>
            <p className="mt-3 text-[13.5px] text-fg-muted">
              Belum menerima kode?{" "}
              {mundur.sisa > 0 ? (
                <span className="tabular-nums">Kirim ulang dalam {mundur.teks}</span>
              ) : (
                <button type="button" onClick={mundur.ulang} className={kelasTautan}>
                  Kirim ulang
                </button>
              )}
            </p>
            <label className="mt-4 flex cursor-pointer items-start gap-2.5">
              <input type="checkbox" className="mt-0.5 h-[18px] w-[18px] cursor-pointer accent-brand" />
              <span>
                <span className="block text-[14px] text-fg">Ingat perangkat ini selama 30 hari</span>
                <span className="block text-[12.5px] text-fg-muted">Jangan centang di HP atau komputer milik orang lain.</span>
              </span>
            </label>
            {galatUmum && (
              <div className="mt-4">
                <PesanGalat pesan={galatUmum} />
              </div>
            )}
            <Button type="submit" className={cn(TOMBOL_UTAMA, "mt-5")} loading={proses}>
              Selesaikan pendaftaran
            </Button>
            <div className="mt-4 flex items-center justify-between text-[14px]">
              {/* TODO(hamim): kirim OTP lewat WhatsApp. */}
              <button
                type="button"
                onClick={mundur.ulang}
                className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 font-semibold text-status-sukses-fg hover:underline"
              >
                <MessageCircle className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                Kirim lewat WhatsApp
              </button>
              <button type="button" onClick={() => pindah("data", -1)} className={cn(kelasTautan, "min-h-11 text-fg")}>
                Ubah data
              </button>
            </div>
            <div className="mt-4">
              <CatatanKeamanan />
            </div>
          </form>
        )}

        {layar === "berhasil" && (
          <div className="py-4 text-center">
            <span className="auth-muncul mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-status-sukses-bg text-status-sukses-fg">
              <CircleCheckBig className="h-8 w-8" strokeWidth={2} aria-hidden="true" />
            </span>
            <h1 className="mt-5 text-[26px] font-bold tracking-tight text-fg">Pendaftaran berhasil</h1>
            <p className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-fg-muted-strong">
              Akun warga atas nama <strong className="text-fg">{data.nama.trim()}</strong> sudah dibuat. Masuk dengan
              nomor {samarkanHp(data.noHp)}.
            </p>
            <Link
              href="/masuk"
              className={cn(TOMBOL_UTAMA, "mt-6 inline-flex items-center justify-center rounded-control bg-brand text-fg-inverse hover:bg-brand-hover")}
            >
              Masuk sekarang
            </Link>
          </div>
        )}
      </GantiLayar>
    </KartuAuth>
  );
}
