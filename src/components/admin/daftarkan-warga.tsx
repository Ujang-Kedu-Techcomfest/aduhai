"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, Check, Info } from "lucide-react";
import { daftarkanWargaAdminAksi, periksaWargaAdminAksi } from "@/app/admin/actions";
import { InputOtp, useHitungMundur } from "@/components/auth/input-otp";
import { cn } from "@/lib/cn";
import { Button, FormField, Input, Select, useToast } from "@/components/ui";
import type { FieldDataWarga, InputDataWarga, KecamatanSemarang } from "@/domain/data-warga";
import { KECAMATAN_SEMARANG, KELURAHAN_SEMARANG } from "@/lib/wilayah-semarang";
import { HalamanAdmin, KELAS_KARTU } from "./halaman-admin";

const KOSONG: InputDataWarga = {
  nama: "",
  nik: "",
  noHp: "",
  email: "",
  kota: "Kota Semarang",
  kecamatan: "",
  kelurahan: "",
  setuju: true,
};

function Langkah({ no, judul, aktif, children }: { no: number; judul: string; aktif: boolean; children: React.ReactNode }) {
  return (
    <section className={cn(KELAS_KARTU, "px-5 py-5 transition-opacity duration-300", !aktif && "opacity-60")}>
      <h2 className="mb-4 flex items-center gap-2.5 text-[17px] font-semibold text-fg">
        <span className={cn("grid h-6 w-6 place-items-center rounded-full text-[12px] font-bold text-white transition-colors", aktif ? "bg-brand" : "bg-fg-muted")}>
          {no}
        </span>
        {judul}
      </h2>
      {children}
    </section>
  );
}

/** 10b Daftarkan Warga: admin membantu warga yang kesulitan mendaftar sendiri. */
export function DaftarkanWarga({ namaAdmin }: { namaAdmin: string }) {
  const router = useRouter();
  const { tampilkanToast } = useToast();
  const [memproses, mulai] = React.useTransition();
  const [data, setData] = React.useState<InputDataWarga>(KOSONG);
  const [galat, setGalat] = React.useState<{ field?: FieldDataWarga; pesan: string } | null>(null);
  const [langkah, setLangkah] = React.useState<"data" | "otp">("data");
  const [otp, setOtp] = React.useState("");
  const hitung = useHitungMundur(60);

  const ubah = (k: keyof InputDataWarga, v: string) => {
    setData((d) => ({ ...d, [k]: v, ...(k === "kecamatan" ? { kelurahan: "" } : {}) }));
    if (galat?.field === k) setGalat(null);
    if (langkah === "otp") setLangkah("data");
  };
  const galatDari = (k: FieldDataWarga) => (galat?.field === k ? galat.pesan : undefined);
  const kelurahan = KELURAHAN_SEMARANG[data.kecamatan as KecamatanSemarang] ?? [];

  const kirimKode = () =>
    mulai(async () => {
      const h = await periksaWargaAdminAksi(data);
      if (!h.ok) {
        setGalat({ field: h.field, pesan: h.pesan });
        if (!h.field) tampilkanToast({ jenis: "gagal", pesan: h.pesan });
        return;
      }
      // TODO(hamim): kirim OTP SMS ke data.noHp (sama seperti pendaftaran mandiri).
      setGalat(null);
      setOtp("");
      hitung.ulang();
      setLangkah("otp");
    });

  const daftarkan = () =>
    mulai(async () => {
      const h = await daftarkanWargaAdminAksi({ ...data, otp });
      if (!h.ok) {
        setGalat({ field: h.field, pesan: h.pesan });
        if (h.field) setLangkah("data");
        tampilkanToast({ jenis: "gagal", pesan: h.pesan });
        return;
      }
      tampilkanToast({ jenis: "sukses", pesan: `Akun ${data.nama} berhasil didaftarkan.` });
      router.push("/admin/warga");
      router.refresh();
    });

  return (
    <HalamanAdmin>
      <header>
        <Link href="/admin/warga" className="group inline-flex items-center gap-1 text-[12.5px] text-fg-muted transition-colors hover:text-brand">
          <ArrowLeft className="h-3.5 w-3.5 transition-transform duration-[var(--duration-cepat)] group-hover:-translate-x-0.5" strokeWidth={2} aria-hidden="true" />
          Warga
        </Link>
        <h1 className="text-[28px] font-bold leading-9 tracking-tight text-fg">Daftarkan Warga</h1>
        <p className="text-[14px] text-fg-muted">
          Bantu warga yang kesulitan mendaftar sendiri. Akunnya akun warga biasa dan wajib diverifikasi dengan kode OTP.
        </p>
      </header>

      <Langkah no={1} judul="Data warga" aktif>
        <div className="flex flex-col gap-4">
          <FormField label="Nama lengkap" htmlFor="dw-nama" required error={galatDari("nama")}>
            <Input id="dw-nama" value={data.nama} maxLength={80} onChange={(e) => ubah("nama", e.target.value)} placeholder="Sesuai KTP" />
          </FormField>
          <FormField label="NIK" htmlFor="dw-nik" required error={galatDari("nik")} hint="16 digit sesuai KTP. Satu NIK hanya untuk satu akun; ditampilkan tersamar kepada admin.">
            <Input id="dw-nik" inputMode="numeric" value={data.nik} maxLength={20} onChange={(e) => ubah("nik", e.target.value)} placeholder="3374 0123 4567 0021" />
          </FormField>
          <FormField label="Nomor HP" htmlFor="dw-hp" required error={galatDari("noHp")} hint="Harus HP milik warga. Laporan wajib foto, jadi warga memotret sendiri dari HP ini.">
            <Input id="dw-hp" inputMode="tel" value={data.noHp} maxLength={20} onChange={(e) => ubah("noHp", e.target.value)} placeholder="0812-3456-7890" />
          </FormField>
          <FormField label="Email" htmlFor="dw-email" required error={galatDari("email")} hint="Wajib. Untuk notifikasi dan memulihkan akun bila nomor HP berganti.">
            <Input id="dw-email" type="email" value={data.email} maxLength={120} onChange={(e) => ubah("email", e.target.value)} placeholder="nama@gmail.com" />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Kecamatan" htmlFor="dw-kec" required error={galatDari("kecamatan")}>
              <Select
                cari
                id="dw-kec"
                value={data.kecamatan}
                onValueChange={(v) => ubah("kecamatan", v)}
                placeholder="Pilih kecamatan"
                options={KECAMATAN_SEMARANG.map((k) => ({ value: k, label: k }))}
              />
            </FormField>
            <FormField label="Kelurahan" htmlFor="dw-kel" required error={galatDari("kelurahan")}>
              <Select
                cari
                id="dw-kel"
                value={data.kelurahan}
                disabled={!data.kecamatan}
                onValueChange={(v) => ubah("kelurahan", v)}
                placeholder={data.kecamatan ? "Pilih kelurahan" : "Pilih kecamatan dulu"}
                options={kelurahan.map((k) => ({ value: k, label: k }))}
              />
            </FormField>
          </div>
          {langkah === "data" && (
            <div className="flex justify-end">
              <Button onClick={kirimKode} loading={memproses}>
                Kirim kode OTP
              </Button>
            </div>
          )}
        </div>
      </Langkah>

      <Langkah no={2} judul="Verifikasi kode OTP" aktif={langkah === "otp"}>
        <AnimatePresence mode="wait" initial={false}>
          {langkah === "otp" ? (
            <motion.div key="otp" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex flex-col gap-4">
              <p className="flex items-center gap-2 rounded-control bg-status-sukses-bg px-3 py-2.5 text-[13.5px] text-status-sukses-fg">
                <Check className="h-4 w-4 shrink-0" strokeWidth={2.25} aria-hidden="true" />
                Kode 6 digit sudah dikirim lewat SMS ke {data.noHp}.
              </p>
              <div>
                <p id="label-otp-admin" className="mb-2 text-[13.5px] font-medium text-fg">
                  Masukkan kode yang dibacakan warga <span className="text-status-bahaya-fg">*</span>
                </p>
                <InputOtp value={otp} onChange={setOtp} idAwal="admin-otp" labelledBy="label-otp-admin" invalid={!!galat && !galat.field} />
                <p className="mt-2 text-[12.5px] text-fg-muted">
                  Belum masuk?{" "}
                  {hitung.sisa > 0 ? (
                    <>Kirim ulang dalam {hitung.teks}</>
                  ) : (
                    <button type="button" onClick={kirimKode} className="cursor-pointer font-semibold text-brand hover:underline">
                      Kirim ulang
                    </button>
                  )}
                </p>
              </div>
              <p className="flex gap-2 rounded-control bg-status-info-bg px-3 py-2.5 text-[13px] text-status-info-fg">
                <Info className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                Kode membuktikan nomor ini milik warga dan warga setuju didaftarkan. Setelah terdaftar, warga masuk sendiri di HP-nya dengan nomor
                yang sama. Kode berlaku 5 menit.
              </p>
            </motion.div>
          ) : (
            <motion.p key="tunggu" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-[13.5px] text-fg-muted">
              Lengkapi data warga lalu kirim kode OTP ke nomor HP warga.
            </motion.p>
          )}
        </AnimatePresence>
      </Langkah>

      <div className={cn(KELAS_KARTU, "flex flex-wrap items-center justify-between gap-3 px-5 py-3.5")}>
        <p className="text-[13px] text-fg-muted-strong">Akun dibuat atas permintaan warga oleh {namaAdmin}.</p>
        <span className="flex gap-2">
          <Button variant="sekunder" onClick={() => router.push("/admin/warga")} disabled={memproses}>
            Batal
          </Button>
          <Button onClick={daftarkan} loading={memproses && langkah === "otp"} disabled={langkah !== "otp" || otp.length < 6}>
            Daftarkan Warga
          </Button>
        </span>
      </div>
    </HalamanAdmin>
  );
}
