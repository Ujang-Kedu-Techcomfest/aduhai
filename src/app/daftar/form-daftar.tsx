"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  CircleCheckBig,
  Eye,
  EyeOff,
  Lock,
} from "lucide-react";
import {
  gantiAkunGoogleAksi,
  kirimOtpDaftarAksi,
  kirimUlangOtpDaftarAksi,
  lengkapiGoogleAksi,
  verifikasiDaftarAksi,
} from "./actions";
import { mulaiGoogleAksi } from "../masuk/actions";
import { validasiKataSandi } from "@/domain/kata-sandi";
import {
  normalisasiNik,
  validasiDataWarga,
  type FieldDataWarga,
  type InputDataWarga,
  type KecamatanSemarang,
} from "@/domain/data-warga";
import {
  KECAMATAN_SEMARANG,
  KELURAHAN_SEMARANG,
  KOTA_KABUPATEN,
} from "@/lib/wilayah-semarang";
import { Button, Select } from "@/components/ui";
import { KartuAuth } from "@/components/auth/kerangka-auth";
import { GantiLayar } from "@/components/auth/ganti-layar";
import { InputHp } from "@/components/auth/input-hp";
import { InputOtp, useHitungMundur } from "@/components/auth/input-otp";
import {
  CatatanKeamanan,
  KotakCentang,
  Pemisah,
  PesanGalat,
  StepperDaftar,
  TombolGoogle,
} from "@/components/auth/bagian-auth";
import { TeksDokumenLegal } from "@/components/auth/dokumen-legal";
import { cn } from "@/lib/cn";
import {
  INPUT_AUTH,
  INPUT_GALAT,
  KETERANGAN,
  LABEL,
  TAUTAN,
  TOMBOL_UTAMA,
} from "@/components/auth/gaya";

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
  return teks
    .replace(/\D/g, "")
    .slice(0, 16)
    .replace(/(\d{4})(?=\d)/g, "$1 ");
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
        <p
          id={`${id}-ket`}
          className={cn(
            KETERANGAN,
            galat &&
              "flex items-start gap-1.5 font-medium text-status-bahaya-fg",
          )}
        >
          {galat && (
            <AlertCircle
              className="mt-0.5 h-3.5 w-3.5 shrink-0"
              strokeWidth={2}
              aria-hidden="true"
            />
          )}
          <span>{galat ?? ket}</span>
        </p>
      )}
    </div>
  );
}

/**
 * Daftar warga. Tanpa `akunGoogle`: data + kata sandi + OTP email.
 * Dengan `akunGoogle` (sudah masuk Google, belum punya profil): lengkapi data saja, email dikunci dari sesi.
 */
export function FormDaftar({
  akunGoogle,
}: {
  akunGoogle?: { email: string; nama: string } | null;
}) {
  const [layar, setLayar] = React.useState<Layar>("data");
  const [arah, setArah] = React.useState<1 | -1>(1);
  const google = !!akunGoogle;
  const [data, setData] = React.useState<InputDataWarga>(() =>
    akunGoogle
      ? { ...KOSONG, email: akunGoogle.email, nama: akunGoogle.nama }
      : KOSONG,
  );
  const [prosesAlih, mulaiAlih] = React.useTransition();
  const [galatField, setGalatField] = React.useState<{
    field: FieldDataWarga;
    pesan: string;
  } | null>(null);
  const [galatUmum, setGalatUmum] = React.useState<string | null>(null);
  const [otp, setOtp] = React.useState("");
  const [getar, setGetar] = React.useState(0);
  const [proses, setProses] = React.useState(false);
  const [sandi, setSandi] = React.useState("");
  const [ulangSandi, setUlangSandi] = React.useState("");
  const [tampilSandi, setTampilSandi] = React.useState(false);
  const [galatSandi, setGalatSandi] = React.useState<string | null>(null);
  const mundur = useHitungMundur(45);

  // Aksi yang berakhir redirect (ke Google, atau keluar lalu ke /daftar) dijalankan dalam transisi.
  function alihkan(aksi: () => Promise<never>) {
    if (prosesAlih) return;
    mulaiAlih(() => aksi());
  }

  const ubah = <K extends keyof InputDataWarga>(k: K, v: InputDataWarga[K]) => {
    setData((d) => ({
      ...d,
      [k]: v,
      ...(k === "kecamatan" ? { kelurahan: "" } : {}),
    }));
    if (galatField?.field === k) setGalatField(null);
  };
  const galatDari = (f: FieldDataWarga) =>
    galatField?.field === f ? galatField.pesan : undefined;
  const kelurahanPilihan =
    KELURAHAN_SEMARANG[data.kecamatan as KecamatanSemarang];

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
      setTimeout(
        () => document.getElementById(`daftar-${lokal.field}`)?.focus(),
        30,
      );
      return;
    }
    if (google) {
      // Mode Google: tanpa kata sandi dan OTP; email diambil server dari sesi.
      setProses(true);
      const hasil = await lengkapiGoogleAksi(data);
      setProses(false);
      if (!hasil.ok) {
        if (hasil.field)
          setGalatField({ field: hasil.field, pesan: hasil.pesan });
        else setGalatUmum(hasil.pesan);
        setGetar((g) => g + 1);
        return;
      }
      pindah("berhasil");
      return;
    }
    const vs = validasiKataSandi(sandi, ulangSandi);
    if (!vs.ok) {
      setGalatSandi(vs.pesan);
      setGetar((g) => g + 1);
      setTimeout(() => document.getElementById("daftar-sandi")?.focus(), 30);
      return;
    }
    setGalatSandi(null);
    setProses(true);
    const hasil = await kirimOtpDaftarAksi(data, sandi, ulangSandi);
    setProses(false);
    if (!hasil.ok) {
      if (hasil.field)
        setGalatField({ field: hasil.field, pesan: hasil.pesan });
      else setGalatUmum(hasil.pesan);
      setGetar((g) => g + 1);
      return;
    }
    setOtp("");
    mundur.ulang();
    pindah("otp");
  }

  async function selesaikan(e: React.FormEvent) {
    e.preventDefault();
    if (otp.length < 6) {
      setGalatUmum("Masukkan 6 digit kode dari email.");
      setGetar((g) => g + 1);
      return;
    }
    setProses(true);
    const hasil = await verifikasiDaftarAksi(data, otp);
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

  async function kirimUlang() {
    setGalatUmum(null);
    mundur.ulang();
    const hasil = await kirimUlangOtpDaftarAksi(data.email);
    if (!hasil.ok) setGalatUmum(hasil.pesan);
  }

  return (
    <KartuAuth>
      <GantiLayar kunci={layar} arah={arah}>
        {layar === "data" && (
          <form onSubmit={kirimData} noValidate key={getar}>
            <StepperDaftar langkah={1} />
            <h1 className="mt-5 text-[26px] font-bold tracking-tight text-fg">
              {google ? "Lengkapi data Anda" : "Buat akun"}
            </h1>
            <p className="mt-1.5 text-[14.5px] leading-relaxed text-fg-muted-strong">
              {google
                ? "Akun Google sudah terhubung. Lengkapi NIK, nomor HP, dan wilayah untuk mengaktifkan akun."
                : "Satu NIK untuk satu akun. Data pribadi Anda tidak tampil di papan publik."}
            </p>

            <div className="mt-5">
              {google ? (
                <div className="flex items-center justify-between gap-3 rounded-control border border-border bg-subtle px-4 py-3">
                  <span className="text-[14px]">
                    <span className="block font-semibold text-fg">
                      Terhubung dengan Google
                    </span>
                    <span className="block text-[13px] text-fg-muted-strong">
                      Email diisi dari akun Google
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => alihkan(gantiAkunGoogleAksi)}
                    className={cn(kelasTautan, "min-h-11 text-[14px] text-fg")}
                  >
                    Ganti akun
                  </button>
                </div>
              ) : (
                <>
                  <TombolGoogle
                    label="Daftar dengan Google"
                    onClick={() => alihkan(mulaiGoogleAksi)}
                  />
                  <div className="mt-5">
                    <Pemisah teks="atau isi data" />
                  </div>
                </>
              )}
            </div>

            <div className="mt-6 space-y-5">
              <Field
                id="daftar-nama"
                label="Nama lengkap"
                ket="Sesuai KTP."
                galat={galatDari("nama")}
              >
                <input
                  id="daftar-nama"
                  autoComplete="name"
                  placeholder="Contoh: Budi Santoso"
                  value={data.nama}
                  onChange={(e) => ubah("nama", e.target.value)}
                  aria-invalid={!!galatDari("nama") || undefined}
                  aria-describedby="daftar-nama-ket"
                  className={cn(INPUT_AUTH, galatDari("nama") && INPUT_GALAT)}
                />
              </Field>

              <Field
                id="daftar-nik"
                label="NIK"
                ket="16 digit, dicocokkan dengan data Dukcapil."
                galat={galatDari("nik")}
              >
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
                ket="Untuk dihubungi petugas bila diperlukan."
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
                ket={
                  google
                    ? "Gunakan email akun Google Anda."
                    : "Kode verifikasi dikirim ke email ini. Email dipakai untuk masuk."
                }
                galat={galatDari("email")}
              >
                <div className="relative">
                  <input
                    id="daftar-email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    placeholder="nama@email.com"
                    value={data.email}
                    readOnly={google}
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
                    <Lock
                      className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  )}
                </div>
              </Field>

              {!google && (
                <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
                  <Field
                    id="daftar-sandi"
                    label="Kata sandi"
                    ket="Minimal 8 karakter, huruf dan angka."
                    galat={galatSandi ?? undefined}
                  >
                    <div className="relative">
                      <input
                        id="daftar-sandi"
                        type={tampilSandi ? "text" : "password"}
                        autoComplete="new-password"
                        placeholder="Buat kata sandi"
                        value={sandi}
                        onChange={(e) => {
                          setSandi(e.target.value);
                          setGalatSandi(null);
                        }}
                        aria-invalid={!!galatSandi || undefined}
                        aria-describedby="daftar-sandi-ket"
                        className={cn(
                          INPUT_AUTH,
                          "pr-12",
                          galatSandi && INPUT_GALAT,
                        )}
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
                  </Field>
                  <Field id="daftar-ulang-sandi" label="Ulangi kata sandi">
                    <input
                      id="daftar-ulang-sandi"
                      type={tampilSandi ? "text" : "password"}
                      autoComplete="new-password"
                      placeholder="Ketik ulang kata sandi"
                      value={ulangSandi}
                      onChange={(e) => {
                        setUlangSandi(e.target.value);
                        setGalatSandi(null);
                      }}
                      className={cn(INPUT_AUTH, galatSandi && INPUT_GALAT)}
                    />
                  </Field>
                </div>
              )}

              <Field
                id="daftar-kota"
                label="Kota/Kabupaten"
                ket="Pilih sesuai alamat KTP atau domisili saat ini."
                galat={galatDari("kota")}
              >
                <Select
                  className="[&>button]:h-12 [&>button]:text-[16px] md:[&>button]:text-[14px]"
                  id="daftar-kota"
                  cari
                  value={data.kota}
                  onValueChange={(v) => ubah("kota", v)}
                  options={KOTA_KABUPATEN.map((k) => ({ value: k, label: k }))}
                  aria-describedby="daftar-kota-ket"
                  hasError={!!galatDari("kota")}
                />
              </Field>

              <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
                <Field
                  id="daftar-kecamatan"
                  label="Kecamatan"
                  galat={galatDari("kecamatan")}
                >
                  <Select
                    className="[&>button]:h-12 [&>button]:text-[16px] md:[&>button]:text-[14px]"
                    id="daftar-kecamatan"
                    cari
                    value={data.kecamatan}
                    onValueChange={(v) => ubah("kecamatan", v)}
                    placeholder="Pilih kecamatan"
                    options={KECAMATAN_SEMARANG.map((k) => ({
                      value: k,
                      label: k,
                    }))}
                    hasError={!!galatDari("kecamatan")}
                  />
                </Field>
                <Field
                  id="daftar-kelurahan"
                  label="Kelurahan"
                  galat={galatDari("kelurahan")}
                >
                  <Select
                    className="[&>button]:h-12 [&>button]:text-[16px] md:[&>button]:text-[14px]"
                    id="daftar-kelurahan"
                    cari
                    disabled={!kelurahanPilihan}
                    value={data.kelurahan}
                    onValueChange={(v) => ubah("kelurahan", v)}
                    placeholder={
                      data.kecamatan
                        ? "Pilih kelurahan"
                        : "Pilih kecamatan dulu"
                    }
                    options={(kelurahanPilihan ?? []).map((k) => ({
                      value: k,
                      label: k,
                    }))}
                    hasError={!!galatDari("kelurahan")}
                  />
                </Field>
              </div>

              <div
                className={cn("pt-1", galatDari("setuju") && "animate-shake")}
              >
                <KotakCentang
                  id="daftar-setuju"
                  checked={data.setuju}
                  onChange={(v) => ubah("setuju", v)}
                  invalid={!!galatDari("setuju")}
                >
                  <TeksDokumenLegal
                    awalan="Saya setuju dengan "
                    akhiran=", dan menyatakan data di atas benar."
                  />
                </KotakCentang>
                {galatDari("setuju") && (
                  <p className="mt-1.5 flex items-start gap-1.5 pl-[30px] text-[12.5px] font-medium text-status-bahaya-fg">
                    <AlertCircle
                      className="mt-0.5 h-3.5 w-3.5 shrink-0"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                    <span>{galatDari("setuju")}</span>
                  </p>
                )}
              </div>
            </div>

            {galatUmum && (
              <div className="mt-4">
                <PesanGalat pesan={galatUmum} />
              </div>
            )}
            <Button
              type="submit"
              className={cn(TOMBOL_UTAMA, "mt-7")}
              loading={proses}
            >
              {google ? "Selesaikan pendaftaran" : "Daftar & kirim kode verifikasi"}
            </Button>
            <p className="mt-5 text-center text-[14px] text-fg-muted-strong">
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
            <h1 className="mt-5 text-[26px] font-bold tracking-tight text-fg">
              Verifikasi email
            </h1>
            <p className="mt-1.5 text-[14.5px] leading-relaxed text-fg-muted-strong">
              Kode 6 digit sudah dikirim ke{" "}
              <span className="font-semibold text-fg">
                {data.email.trim().toLowerCase()}
              </span>
              . Periksa juga folder Spam bila belum masuk.
            </p>
            <p id="label-otp-daftar" className="sr-only">
              Kode OTP
            </p>
            <div className="mt-6" key={getar}>
              <InputOtp
                value={otp}
                onChange={setOtp}
                invalid={!!galatUmum}
                idAwal="daftar-otp"
                labelledBy="label-otp-daftar"
              />
            </div>
            <p className="mt-3 text-[13.5px] text-fg-muted">
              Belum menerima kode?{" "}
              {mundur.sisa > 0 ? (
                <span className="tabular-nums">
                  Kirim ulang dalam {mundur.teks}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={kirimUlang}
                  className={kelasTautan}
                >
                  Kirim ulang
                </button>
              )}
            </p>
            {galatUmum && (
              <div className="mt-4">
                <PesanGalat pesan={galatUmum} />
              </div>
            )}
            <Button
              type="submit"
              className={cn(TOMBOL_UTAMA, "mt-5")}
              loading={proses}
            >
              Selesaikan pendaftaran
            </Button>
            <div className="mt-3 flex justify-end text-[14px]">
              <button
                type="button"
                onClick={() => pindah("data", -1)}
                className={cn(kelasTautan, "min-h-11 text-fg")}
              >
                Ubah data
              </button>
            </div>
            <div className="mt-3">
              <CatatanKeamanan />
            </div>
          </form>
        )}

        {layar === "berhasil" && (
          <div className="py-4 text-center">
            <span className="auth-muncul mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-status-sukses-bg text-status-sukses-fg">
              <CircleCheckBig
                className="h-8 w-8"
                strokeWidth={2}
                aria-hidden="true"
              />
            </span>
            <h1 className="mt-5 text-[26px] font-bold tracking-tight text-fg">
              Pendaftaran berhasil
            </h1>
            <p className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-fg-muted-strong">
              Akun atas nama{" "}
              <strong className="text-fg">{data.nama.trim()}</strong> sudah
              aktif dan Anda sudah masuk.
            </p>
            <Link
              href="/warga"
              className={cn(
                TOMBOL_UTAMA,
                "mt-6 inline-flex items-center justify-center rounded-control bg-brand text-fg-inverse hover:bg-brand-hover",
              )}
            >
              Mulai melapor
            </Link>
          </div>
        )}
      </GantiLayar>
    </KartuAuth>
  );
}
