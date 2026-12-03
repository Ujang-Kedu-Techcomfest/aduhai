"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Pencil,
  Save,
  X,
} from "lucide-react";
import {
  normalisasiNik,
  validasiPembaruanProfilWarga,
  type FieldPembaruanProfilWarga,
  type InputPembaruanProfilWarga,
  type KecamatanSemarang,
} from "@/domain/data-warga";
import {
  KECAMATAN_SEMARANG,
  KELURAHAN_SEMARANG,
  KOTA_KABUPATEN,
} from "@/lib/wilayah-semarang";
import { cn } from "@/lib/cn";
import { AvatarInisial, Button, Select, useToast } from "@/components/ui";
import { InputHp, formatHp } from "@/components/auth/input-hp";
import {
  INPUT_AUTH,
  INPUT_GALAT,
  KETERANGAN,
  LABEL,
} from "@/components/auth/gaya";
import type { ProfilWarga } from "@/server/dal/profil";
import { perbaruiProfilWargaAksi } from "./actions";

function formatNikInput(teks: string): string {
  return teks
    .replace(/\D/g, "")
    .slice(0, 16)
    .replace(/(\d{4})(?=\d)/g, "$1 ");
}

function formatNikTampil(nik: string | null): string {
  if (!nik) return "Belum dilengkapi";
  const digit = nik.replace(/\D/g, "");
  if (digit.length !== 16) return nik;
  return digit.replace(/(\d{4})(?=\d)/g, "$1 ");
}

function formatHpTampil(noHp: string | null): string {
  if (!noHp) return "Belum dilengkapi";
  const digit = noHp.replace(/\D/g, "");
  const lokal = digit.startsWith("62") ? `0${digit.slice(2)}` : digit;
  return lokal.replace(/^(\d{4})(\d{4})(\d+)$/, "$1-$2-$3");
}

function buatNilaiAwalForm(profil: ProfilWarga): InputPembaruanProfilWarga {
  return {
    nama: profil.nama,
    nik: profil.nik ? formatNikInput(profil.nik) : "",
    noHp: profil.noHp ? formatHp(profil.noHp) : "",
    email: profil.email ?? "",
    kota: profil.kota ?? "Kota Semarang",
    kecamatan: profil.kecamatan ?? "",
    kelurahan: profil.kelurahan ?? "",
  };
}

function FieldProfil({
  label,
  nilai,
  tabular = false,
  kosong = false,
}: {
  label: string;
  nilai: string;
  tabular?: boolean;
  kosong?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <div className="text-sm font-semibold text-fg">{label}</div>
      <div
        className={`flex min-h-[46px] items-center rounded-control border border-border bg-page px-3.5 py-2.5 text-sm sm:text-[15px] ${
          tabular ? "tabular-nums" : ""
        } ${kosong ? "text-fg-muted" : "text-fg"}`}
      >
        <span className="break-words">{nilai}</span>
      </div>
    </div>
  );
}

function FieldEdit({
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
      <div>{children}</div>
      {(galat || ket) && (
        <p
          id={`${id}-ket`}
          className={cn(
            KETERANGAN,
            galat && "flex items-start gap-1.5 font-medium text-status-bahaya-fg",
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

export function ProfilWargaClient({ profil }: { profil: ProfilWarga }) {
  const router = useRouter();
  const { tampilkanToast } = useToast();

  const [profilSaatIni, setProfilSaatIni] = React.useState<ProfilWarga>(profil);
  const [sedangEdit, setSedangEdit] = React.useState(false);
  const [form, setForm] = React.useState<InputPembaruanProfilWarga>(() =>
    buatNilaiAwalForm(profil),
  );
  const [galatField, setGalatField] = React.useState<{
    field: FieldPembaruanProfilWarga;
    pesan: string;
  } | null>(null);
  const [galatUmum, setGalatUmum] = React.useState<string | null>(null);
  const [tersimpanBaru, setTersimpanBaru] = React.useState(false);
  const [proses, setProses] = React.useState(false);

  const emailTampil = profilSaatIni.email ?? "Belum dilengkapi";
  const nikTampil = formatNikTampil(profilSaatIni.nik);
  const hpTampil = formatHpTampil(profilSaatIni.noHp);
  const profilBelumLengkap =
    !profilSaatIni.nik ||
    !profilSaatIni.noHp ||
    !profilSaatIni.kecamatan ||
    !profilSaatIni.kelurahan;

  const kelurahanPilihan =
    KELURAHAN_SEMARANG[form.kecamatan as KecamatanSemarang];

  function ubahField<K extends keyof InputPembaruanProfilWarga>(
    k: K,
    v: InputPembaruanProfilWarga[K],
  ) {
    setForm((prev) => ({
      ...prev,
      [k]: v,
      ...(k === "kecamatan" ? { kelurahan: "" } : {}),
    }));
    if (galatField?.field === k) setGalatField(null);
    if (galatUmum) setGalatUmum(null);
  }

  function galatDari(f: FieldPembaruanProfilWarga): string | undefined {
    return galatField?.field === f ? galatField.pesan : undefined;
  }

  function mulaiEdit() {
    setForm(buatNilaiAwalForm(profilSaatIni));
    setGalatField(null);
    setGalatUmum(null);
    setTersimpanBaru(false);
    setSedangEdit(true);
  }

  function batalEdit() {
    setForm(buatNilaiAwalForm(profilSaatIni));
    setGalatField(null);
    setGalatUmum(null);
    setSedangEdit(false);
  }

  async function simpanPerubahan(e: React.FormEvent) {
    e.preventDefault();
    setGalatUmum(null);

    const lokal = validasiPembaruanProfilWarga(form);
    if (!lokal.ok) {
      setGalatField({ field: lokal.field, pesan: lokal.pesan });
      setTimeout(() => {
        document.getElementById(`profil-${lokal.field}`)?.focus();
      }, 30);
      return;
    }

    setProses(true);
    const hasil = await perbaruiProfilWargaAksi(form);
    setProses(false);

    if (!hasil.ok) {
      if (hasil.field) {
        setGalatField({ field: hasil.field, pesan: hasil.pesan });
        setTimeout(() => {
          document.getElementById(`profil-${hasil.field}`)?.focus();
        }, 30);
      } else {
        setGalatUmum(hasil.pesan);
      }
      tampilkanToast({
        jenis: "gagal",
        pesan: hasil.pesan,
      });
      return;
    }

    setProfilSaatIni(hasil.profil);
    setForm(buatNilaiAwalForm(hasil.profil));
    setGalatField(null);
    setGalatUmum(null);
    setSedangEdit(false);
    setTersimpanBaru(true);

    tampilkanToast({
      jenis: "sukses",
      pesan: "Data profil Anda berhasil diperbarui.",
    });
    router.refresh();
  }

  return (
    <div className="wadah space-y-6 py-7 sm:py-9 text-fg">
      {/* Header Judul */}
      <div className="space-y-1.5">
        <h1 className="text-[28px] sm:text-[36px] font-bold tracking-tight text-fg leading-tight">
          Profil Warga
        </h1>
        <p className="w-full text-sm sm:text-[17px] text-fg-muted-strong">
          Kelola informasi akun, wilayah domisili, dan ringkasan aktivitas
          laporan Anda.
        </p>
      </div>

      {/* Kartu Ringkasan Profil Atas */}
      <section
        aria-label="Ringkasan akun warga"
        className="flex flex-col gap-5 rounded-large border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7 shadow-card"
      >
        <div className="flex min-w-0 items-center gap-4 sm:gap-5">
          <AvatarInisial
            nama={profilSaatIni.nama}
            ukuran="lg"
            varian="brand"
            className="h-16 w-16 shrink-0 text-xl sm:h-20 sm:w-20 sm:text-2xl"
          />
          <div className="min-w-0 space-y-0.5">
            <h2 className="truncate text-xl sm:text-[26px] font-bold tracking-tight text-fg leading-snug">
              {profilSaatIni.nama}
            </h2>
            <p className="truncate text-sm sm:text-base text-fg-muted-strong">
              {emailTampil}
            </p>
          </div>
        </div>

        <Link
          href="/warga/laporanku"
          className="flex min-w-[164px] shrink-0 flex-col items-center justify-center rounded-card bg-oranye px-6 py-4 text-center text-white shadow-xs transition-colors hover:bg-oranye-strong"
        >
          <span className="text-2xl sm:text-[30px] font-bold leading-none tabular-nums">
            {profilSaatIni.totalLaporan}
          </span>
          <span className="mt-1.5 text-sm sm:text-[15px] font-medium text-white/95">
            Total Laporan
          </span>
        </Link>
      </section>

      {/* Notifikasi pembaruan atau pengingat kelengkapan data */}
      {tersimpanBaru && !sedangEdit && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-card border border-status-sukses-border bg-status-sukses-bg px-4 py-3 text-sm text-status-sukses-fg"
        >
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0"
            strokeWidth={2}
            aria-hidden="true"
          />
          <span>
            Informasi akun dan wilayah domisili Anda sudah diperbarui dan
            tersimpan.
          </span>
        </div>
      )}

      {profilBelumLengkap && !sedangEdit && (
        <div className="flex flex-col gap-3 rounded-card border border-status-peringatan-border bg-status-peringatan-bg px-4 py-3.5 text-sm text-status-peringatan-fg sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              strokeWidth={2}
              aria-hidden="true"
            />
            <span>
              Beberapa data identitas atau domisili belum dilengkapi. Lengkapi
              sekarang agar proses verifikasi laporan lebih cepat.
            </span>
          </div>
          <Button
            variant="sekunder"
            size="sm"
            onClick={mulaiEdit}
            className="shrink-0 border-status-peringatan-border bg-white text-fg hover:bg-subtle"
          >
            Lengkapi Data
          </Button>
        </div>
      )}

      {/* Kartu Informasi Akun (Kolom seragam dengan form /daftar) */}
      <section
        aria-labelledby="judul-informasi-akun"
        className="rounded-large border border-border bg-card p-5 sm:p-7 shadow-card space-y-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2
              id="judul-informasi-akun"
              className="text-lg sm:text-xl font-bold text-fg"
            >
              Informasi Akun
            </h2>
            <p className="mt-0.5 text-xs sm:text-sm text-fg-muted-strong">
              {sedangEdit
                ? "Sesuaikan data identitas dan wilayah domisili Anda seperti saat mendaftar."
                : "Data identitas dan wilayah domisili warga (tidak ditampilkan ke publik)."}
            </p>
          </div>

          {!sedangEdit && (
            <Button
              variant="sekunder"
              size="md"
              onClick={mulaiEdit}
              className="self-start sm:self-auto"
            >
              <Pencil className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              Perbarui Profil
            </Button>
          )}
        </div>

        {!sedangEdit ? (
          <>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <FieldProfil label="Nama Lengkap" nilai={profilSaatIni.nama} />
              <FieldProfil
                label="Nomor HP"
                nilai={hpTampil}
                tabular
                kosong={!profilSaatIni.noHp}
              />
              <FieldProfil
                label="NIK"
                nilai={nikTampil}
                tabular
                kosong={!profilSaatIni.nik}
              />
              <FieldProfil
                label="Email"
                nilai={emailTampil}
                kosong={!profilSaatIni.email}
              />
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
              <FieldProfil
                label="Kota/Kabupaten"
                nilai={profilSaatIni.kota ?? "Kota Semarang"}
              />
              <FieldProfil
                label="Kecamatan"
                nilai={profilSaatIni.kecamatan ?? "Belum dilengkapi"}
                kosong={!profilSaatIni.kecamatan}
              />
              <FieldProfil
                label="Kelurahan"
                nilai={profilSaatIni.kelurahan ?? "Belum dilengkapi"}
                kosong={!profilSaatIni.kelurahan}
              />
            </div>
          </>
        ) : (
          <form onSubmit={simpanPerubahan} noValidate className="space-y-5">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <FieldEdit
                id="profil-nama"
                label="Nama Lengkap"
                ket="Sesuai KTP."
                galat={galatDari("nama")}
              >
                <input
                  id="profil-nama"
                  autoComplete="name"
                  value={form.nama}
                  onChange={(e) => ubahField("nama", e.target.value)}
                  aria-invalid={!!galatDari("nama") || undefined}
                  aria-describedby="profil-nama-ket"
                  className={cn(
                    INPUT_AUTH,
                    galatDari("nama") && INPUT_GALAT,
                  )}
                />
              </FieldEdit>

              <FieldEdit
                id="profil-noHp"
                label="Nomor HP"
                ket="Dipakai untuk menerima OTP masuk & notifikasi."
                galat={galatDari("noHp")}
              >
                <InputHp
                  id="profil-noHp"
                  value={form.noHp}
                  onChange={(v) => ubahField("noHp", v)}
                  invalid={!!galatDari("noHp")}
                  describedBy="profil-noHp-ket"
                />
              </FieldEdit>

              <FieldEdit
                id="profil-nik"
                label="NIK"
                ket="16 digit angka sesuai KTP."
                galat={galatDari("nik")}
              >
                <div className="relative">
                  <input
                    id="profil-nik"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="3374 0123 4567 0021"
                    value={form.nik}
                    onChange={(e) =>
                      ubahField("nik", formatNikInput(e.target.value))
                    }
                    aria-invalid={!!galatDari("nik") || undefined}
                    aria-describedby="profil-nik-ket"
                    className={cn(
                      INPUT_AUTH,
                      "pr-11 tabular-nums",
                      galatDari("nik") && INPUT_GALAT,
                    )}
                  />
                  {normalisasiNik(form.nik) && (
                    <Check
                      className="absolute right-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-status-sukses-fg"
                      strokeWidth={2.5}
                      aria-label="NIK 16 digit valid"
                    />
                  )}
                </div>
              </FieldEdit>

              <FieldEdit
                id="profil-email"
                label="Email"
                ket="Untuk notifikasi laporan dan pemulihan akun."
                galat={galatDari("email")}
              >
                <input
                  id="profil-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="nama@contoh.com"
                  value={form.email}
                  onChange={(e) => ubahField("email", e.target.value)}
                  aria-invalid={!!galatDari("email") || undefined}
                  aria-describedby="profil-email-ket"
                  className={cn(
                    INPUT_AUTH,
                    galatDari("email") && INPUT_GALAT,
                  )}
                />
              </FieldEdit>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
              <FieldEdit
                id="profil-kota"
                label="Kota/Kabupaten"
                galat={galatDari("kota")}
              >
                <Select
                  className="[&>button]:h-12 [&>button]:text-[16px] md:[&>button]:text-[14px]"
                  id="profil-kota"
                  cari
                  value={form.kota}
                  onValueChange={(v) => ubahField("kota", v)}
                  options={KOTA_KABUPATEN.map((k) => ({ value: k, label: k }))}
                  hasError={!!galatDari("kota")}
                />
              </FieldEdit>

              <FieldEdit
                id="profil-kecamatan"
                label="Kecamatan"
                galat={galatDari("kecamatan")}
              >
                <Select
                  className="[&>button]:h-12 [&>button]:text-[16px] md:[&>button]:text-[14px]"
                  id="profil-kecamatan"
                  cari
                  value={form.kecamatan}
                  onValueChange={(v) => ubahField("kecamatan", v)}
                  placeholder="Pilih kecamatan"
                  options={KECAMATAN_SEMARANG.map((k) => ({
                    value: k,
                    label: k,
                  }))}
                  hasError={!!galatDari("kecamatan")}
                />
              </FieldEdit>

              <FieldEdit
                id="profil-kelurahan"
                label="Kelurahan"
                galat={galatDari("kelurahan")}
              >
                <Select
                  className="[&>button]:h-12 [&>button]:text-[16px] md:[&>button]:text-[14px]"
                  id="profil-kelurahan"
                  cari
                  disabled={!kelurahanPilihan}
                  value={form.kelurahan}
                  onValueChange={(v) => ubahField("kelurahan", v)}
                  placeholder={
                    form.kecamatan
                      ? "Pilih kelurahan"
                      : "Pilih kecamatan dulu"
                  }
                  options={(kelurahanPilihan ?? []).map((k) => ({
                    value: k,
                    label: k,
                  }))}
                  hasError={!!galatDari("kelurahan")}
                />
              </FieldEdit>
            </div>

            {galatUmum && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-control border border-status-bahaya-border bg-status-bahaya-bg px-3.5 py-2.5 text-sm text-status-bahaya-fg"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  strokeWidth={2}
                  aria-hidden="true"
                />
                <span>{galatUmum}</span>
              </div>
            )}

            <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs leading-relaxed text-fg-muted-strong">
                Satu NIK dan satu nomor HP hanya dapat terhubung pada satu akun
                warga.
              </p>

              <div className="flex flex-wrap items-center justify-end gap-2.5 shrink-0">
                <Button
                  type="button"
                  variant="sekunder"
                  size="md"
                  disabled={proses}
                  onClick={batalEdit}
                >
                  <X className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                  Batal
                </Button>
                <Button
                  type="submit"
                  variant="utama"
                  size="md"
                  loading={proses}
                >
                  {!proses && (
                    <Save
                      className="h-4 w-4"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  )}
                  {proses ? "Menyimpan..." : "Simpan Perubahan"}
                </Button>
              </div>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
