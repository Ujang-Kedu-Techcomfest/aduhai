"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Camera,
  Check,
  Info,
  MapPin,
  Smartphone,
  UserRoundCheck,
} from "lucide-react";
import {
  aturAktifPetugasAksi,
  tambahPetugas,
  ubahPetugasAksi,
} from "@/app/opd/actions";
import { cn } from "@/lib/cn";
import {
  Button,
  FormField,
  Input,
  ModalKonfirmasi,
  useToast,
} from "@/components/ui";
import type { DetailPetugasSatu } from "@/server/dal/opd-tampilan";
import { HalamanOpd, KELAS_KARTU, KepalaHalaman } from "./halaman-opd";

/** Panel samping: pratinjau akun yang sedang diisi + cara kerja petugas. Mengisi ruang kanan di layar lebar. */
function PanelPratinjauPetugas({
  nama,
  email,
  wilayah,
  status,
  children,
}: {
  nama: string;
  email: string;
  wilayah: string | null;
  status?: { aktif: boolean; tugasAktif: number };
  children?: React.ReactNode;
}) {
  const inisial =
    nama
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((k) => k[0]?.toUpperCase())
      .join("") || "?";
  return (
    <aside className="flex w-full flex-col gap-4 xl:sticky xl:top-6 xl:w-[340px] xl:shrink-0">
      <section className={cn(KELAS_KARTU, "p-5")}>
        <p className="text-[12px] font-semibold uppercase tracking-wide text-fg-muted">
          Pratinjau akun
        </p>
        <div className="mt-3.5 flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand text-[16px] font-bold text-fg-inverse transition-transform duration-[var(--duration-cepat)]">
            {inisial}
          </span>
          <div className="min-w-0">
            <p
              className={cn(
                "truncate text-[15px] font-semibold",
                nama.trim() ? "text-fg" : "text-fg-muted",
              )}
            >
              {nama.trim() || "Nama petugas"}
            </p>
            <p
              className={cn(
                "truncate text-[12.5px]",
                email.trim() ? "text-fg-muted-strong" : "text-fg-muted",
              )}
            >
              {email.trim() || "email@semarangkota.go.id"}
            </p>
          </div>
        </div>
        <dl className="mt-4 space-y-2.5 border-t border-border pt-4 text-[13px]">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-fg-muted">Peran</dt>
            <dd className="font-medium text-fg">Petugas lapangan</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-fg-muted">Wilayah utama</dt>
            <dd className="truncate font-medium text-fg">
              {wilayah ? `Kec. ${wilayah}` : "Belum dipilih"}
            </dd>
          </div>
          {status && (
            <>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-fg-muted">Status akun</dt>
                <dd
                  className={cn(
                    "font-medium",
                    status.aktif ? "text-status-sukses-fg" : "text-fg-muted",
                  )}
                >
                  {status.aktif ? "Aktif" : "Nonaktif"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-fg-muted">Tugas aktif</dt>
                <dd className="font-medium tabular-nums text-fg">
                  {status.tugasAktif}
                </dd>
              </div>
            </>
          )}
        </dl>
      </section>

      {children ?? (
        <section className={cn(KELAS_KARTU, "p-5")}>
          <p className="text-[14px] font-semibold text-fg">
            Setelah akun dibuat
          </p>
          <ol className="mt-3.5 space-y-3.5">
            {[
              {
                Ikon: Smartphone,
                judul: "Masuk di HP",
                ket: "Petugas memakai email dan kata sandi awal ini di aplikasi ADUHAI.",
              },
              {
                Ikon: UserRoundCheck,
                judul: "Menerima penugasan",
                ket: "Muncul di pilihan Terima & tugaskan, disarankan untuk wilayahnya.",
              },
              {
                Ikon: MapPin,
                judul: "Datang ke lokasi",
                ket: "Navigasi ke titik aduan; foto hanya sah dalam radius 30 m.",
              },
              {
                Ikon: Camera,
                judul: "Foto bukti langsung",
                ket: "Kamera langsung, lalu diperiksa sistem dan AI.",
              },
            ].map(({ Ikon, judul, ket }) => (
              <li key={judul} className="flex gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control bg-selection-bg text-brand">
                  <Ikon
                    className="h-4 w-4"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                </span>
                <div className="min-w-0">
                  <p className="text-[13.5px] font-semibold text-fg">{judul}</p>
                  <p className="mt-0.5 text-[12.5px] leading-relaxed text-fg-muted">
                    {ket}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}
    </aside>
  );
}

function PilihWilayahChip({
  kecamatan,
  nilai,
  onPilih,
}: {
  kecamatan: Array<{ id: string; nama: string }>;
  nilai: string | null;
  onPilih: (id: string | null) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Wilayah kerja utama"
      className="flex flex-wrap gap-2"
    >
      {kecamatan.map((k) => {
        const terpilih = nilai === k.id;
        return (
          <button
            key={k.id}
            type="button"
            role="radio"
            aria-checked={terpilih}
            onClick={() => onPilih(terpilih ? null : k.id)}
            className={cn(
              "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium transition-[background-color,border-color,color,transform] duration-[var(--duration-cepat)] active:scale-[0.97]",
              terpilih
                ? "border-[1.5px] border-brand bg-selection-bg font-semibold text-brand"
                : "border-border bg-card text-fg hover:border-border-control hover:bg-subtle",
            )}
          >
            {terpilih && (
              <Check
                className="h-3.5 w-3.5"
                strokeWidth={2.5}
                aria-hidden="true"
              />
            )}
            {k.nama}
          </button>
        );
      })}
    </div>
  );
}

/** 08a Tambah Petugas Operator OPD (Figma `Hi-fi / Operator / 08a Tambah Petugas`). */
export function FormTambahPetugasOpd({
  kecamatan,
}: {
  kecamatan: Array<{ id: string; nama: string }>;
}) {
  const router = useRouter();
  const { tampilkanToast } = useToast();
  const [nama, setNama] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [kecamatanId, setKecamatanId] = React.useState<string | null>(
    kecamatan[0]?.id ?? null,
  );
  const [galat, setGalat] = React.useState<string | null>(null);
  const [sibuk, mulai] = React.useTransition();

  function simpan(e: React.FormEvent) {
    e.preventDefault();
    setGalat(null);
    mulai(async () => {
      const h = await tambahPetugas({
        nama: nama.trim(),
        email: email.trim(),
        password,
        kecamatanId,
      });
      if (!h.ok) {
        setGalat(h.pesan);
        return;
      }
      tampilkanToast({
        jenis: "sukses",
        pesan: `Akun petugas ${nama.trim()} berhasil dibuat.`,
      });
      router.push("/opd/tim");
      router.refresh();
    });
  }

  return (
    <HalamanOpd>
      <KepalaHalaman
        kembali={{ href: "/opd/tim", label: "Tim Petugas" }}
        judul="Tambah Petugas"
        deskripsi="Buat akun petugas lapangan untuk menerima penugasan dan mengambil foto bukti langsung dari HP."
      />

      <div className="flex flex-col gap-6 xl:flex-row xl:items-start">
        <form
          onSubmit={simpan}
          className={cn(KELAS_KARTU, "min-w-0 flex-1 space-y-5 p-6")}
        >
          <FormField label="Nama lengkap" htmlFor="nama-petugas" required>
            <Input
              id="nama-petugas"
              required
              minLength={2}
              maxLength={80}
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Nama sesuai data kepegawaian"
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Email akun dinas"
              htmlFor="email-petugas"
              required
              hint="Dipakai untuk masuk ke aplikasi ADUHAI di HP."
            >
              <Input
                id="email-petugas"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama.petugas@semarangkota.go.id"
              />
            </FormField>

            <FormField
              label="Kata sandi awal"
              htmlFor="sandi-petugas"
              required
              hint="Minimal 8 karakter; petugas dapat menggantinya nanti."
            >
              <Input
                id="sandi-petugas"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
              />
            </FormField>
          </div>

          <FormField
            label="Wilayah kerja utama"
            htmlFor="wilayah-tambah-petugas"
            hint="Dipakai sebagai dasar saran otomatis saat menugaskan aduan di kecamatan yang sama."
          >
            <PilihWilayahChip
              kecamatan={kecamatan}
              nilai={kecamatanId}
              onPilih={setKecamatanId}
            />
          </FormField>

          <div className="flex items-start gap-2.5 rounded-control bg-selection-bg/70 px-4 py-3 text-[13px] text-brand">
            <Info
              className="mt-0.5 h-4 w-4 shrink-0"
              strokeWidth={2}
              aria-hidden="true"
            />
            <span>
              Setelah disimpan, petugas langsung muncul di daftar penugasan dan
              dapat masuk di HP untuk memotret bukti perbaikan di lokasi.
            </span>
          </div>

          {galat && (
            <p
              role="alert"
              className="rounded-control bg-status-bahaya-bg px-3.5 py-2.5 text-[13.5px] text-status-bahaya-fg"
            >
              {galat}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-border pt-4">
            <Link
              href="/opd/tim"
              className="inline-flex h-10 items-center justify-center rounded-control border border-border bg-card px-4 text-[14px] font-medium text-fg hover:bg-subtle"
            >
              Batal
            </Link>
            <Button
              type="submit"
              loading={sibuk}
              disabled={
                nama.trim().length < 2 || !email.trim() || password.length < 8
              }
            >
              Simpan Petugas
            </Button>
          </div>
        </form>
        <PanelPratinjauPetugas
          nama={nama}
          email={email}
          wilayah={kecamatan.find((k) => k.id === kecamatanId)?.nama ?? null}
        />
      </div>
    </HalamanOpd>
  );
}

/** 08b Edit Petugas Operator OPD (Figma `Hi-fi / Operator / 08b Edit Petugas`). */
export function FormEditPetugasOpd({
  petugas,
  kecamatan,
}: {
  petugas: DetailPetugasSatu;
  kecamatan: Array<{ id: string; nama: string }>;
}) {
  const router = useRouter();
  const { tampilkanToast } = useToast();
  const [nama, setNama] = React.useState(petugas.nama);
  const [kecamatanId, setKecamatanId] = React.useState<string | null>(
    petugas.kecamatanId,
  );
  const [galat, setGalat] = React.useState<string | null>(null);
  const [dialogStatus, setDialogStatus] = React.useState(false);
  const [sibuk, mulai] = React.useTransition();

  function simpan(e: React.FormEvent) {
    e.preventDefault();
    setGalat(null);
    mulai(async () => {
      const h = await ubahPetugasAksi({
        petugasId: petugas.id,
        nama: nama.trim(),
        kecamatanId,
      });
      if (!h.ok) {
        setGalat(h.pesan);
        return;
      }
      tampilkanToast({
        jenis: "sukses",
        pesan: "Data petugas berhasil diperbarui.",
      });
      router.push("/opd/tim");
      router.refresh();
    });
  }

  function ubahStatusAktif() {
    const keAktif = !petugas.aktif;
    mulai(async () => {
      const h = await aturAktifPetugasAksi({
        petugasId: petugas.id,
        aktif: keAktif,
      });
      if (!h.ok) {
        tampilkanToast({ jenis: "gagal", pesan: h.pesan });
        setDialogStatus(false);
        return;
      }
      setDialogStatus(false);
      tampilkanToast({
        jenis: "sukses",
        pesan: keAktif
          ? `Akun ${petugas.nama} diaktifkan kembali.`
          : `Akun ${petugas.nama} dinonaktifkan.`,
      });
      router.refresh();
    });
  }

  return (
    <HalamanOpd>
      <KepalaHalaman
        kembali={{ href: "/opd/tim", label: "Tim Petugas" }}
        judul="Edit Petugas"
        deskripsi={[petugas.nama, petugas.email].filter(Boolean).join(" · ")}
      />

      <div className="flex flex-col gap-6 xl:flex-row xl:items-start">
        <form
          onSubmit={simpan}
          className={cn(KELAS_KARTU, "min-w-0 flex-1 space-y-5 p-6")}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Nama lengkap"
              htmlFor="edit-nama-petugas"
              required
            >
              <Input
                id="edit-nama-petugas"
                required
                minLength={2}
                maxLength={80}
                value={nama}
                onChange={(e) => setNama(e.target.value)}
              />
            </FormField>

            <FormField
              label="Email akun"
              htmlFor="edit-email-petugas"
              hint="Email login tidak dapat diubah."
            >
              <Input
                id="edit-email-petugas"
                value={petugas.email ?? "–"}
                disabled
                readOnly
              />
            </FormField>
          </div>

          <FormField
            label="Wilayah kerja utama"
            htmlFor="wilayah-edit-petugas"
            hint="Klik kecamatan untuk memilih wilayah kerja utama petugas ini."
          >
            <PilihWilayahChip
              kecamatan={kecamatan}
              nilai={kecamatanId}
              onPilih={setKecamatanId}
            />
          </FormField>

          <div className="flex items-start gap-2.5 rounded-control bg-selection-bg/70 px-4 py-3 text-[13px] text-brand">
            <Info
              className="mt-0.5 h-4 w-4 shrink-0"
              strokeWidth={2}
              aria-hidden="true"
            />
            <span>
              Perubahan wilayah kerja langsung memperbarui rekomendasi otomatis
              pada modal Terima &amp; Tugaskan.
            </span>
          </div>

          {galat && (
            <p
              role="alert"
              className="rounded-control bg-status-bahaya-bg px-3.5 py-2.5 text-[13.5px] text-status-bahaya-fg"
            >
              {galat}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-border pt-4">
            <Link
              href="/opd/tim"
              className="inline-flex h-10 items-center justify-center rounded-control border border-border bg-card px-4 text-[14px] font-medium text-fg hover:bg-subtle"
            >
              Batal
            </Link>
            <Button
              type="submit"
              loading={sibuk}
              disabled={nama.trim().length < 2}
            >
              Simpan Perubahan
            </Button>
          </div>
        </form>
        <PanelPratinjauPetugas
          nama={nama}
          email={petugas.email ?? ""}
          wilayah={kecamatan.find((k) => k.id === kecamatanId)?.nama ?? null}
          status={{ aktif: petugas.aktif, tugasAktif: petugas.tugasAktif }}
        >
          {/* Zona aktif/nonaktifkan sesuai Figma 08b */}
          <section
            className={cn(
              "flex flex-col gap-3 rounded-card border bg-card p-5",
              petugas.aktif ? "border-status-bahaya-fg/25" : "border-border",
            )}
          >
            <div className="min-w-0">
              <h2
                className={cn(
                  "text-[15px] font-semibold",
                  petugas.aktif ? "text-status-bahaya-fg" : "text-fg",
                )}
              >
                {petugas.aktif
                  ? "Nonaktifkan petugas"
                  : "Aktifkan kembali petugas"}
              </h2>
              <p className="mt-0.5 text-[13px] text-fg-muted-strong">
                {petugas.aktif
                  ? petugas.tugasAktif > 0
                    ? `Petugas tidak bisa masuk lagi. ${petugas.tugasAktif} tugas aktifnya wajib dialihkan ke petugas lain lebih dulu.`
                    : "Petugas tidak bisa masuk lagi dan tidak menerima penugasan baru."
                  : "Akun saat ini nonaktif. Aktifkan kembali agar dapat menerima tugas."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDialogStatus(true)}
              className={cn(
                "inline-flex h-10 cursor-pointer items-center rounded-control border px-4 text-[14px] font-semibold transition-[background-color,transform] active:scale-[0.97]",
                petugas.aktif
                  ? "border-status-bahaya-fg/40 bg-card text-status-bahaya-fg hover:bg-status-bahaya-bg"
                  : "border-brand bg-brand text-fg-inverse hover:bg-brand-hover",
              )}
            >
              {petugas.aktif ? "Nonaktifkan" : "Aktifkan"}
            </button>
          </section>
        </PanelPratinjauPetugas>
      </div>

      <ModalKonfirmasi
        terbuka={dialogStatus}
        onTutup={() => setDialogStatus(false)}
        catatanWajib={false}
        varian={petugas.aktif ? "bahaya" : "utama"}
        sedangMemproses={sibuk}
        judul={
          petugas.aktif
            ? `Nonaktifkan ${petugas.nama}?`
            : `Aktifkan kembali ${petugas.nama}?`
        }
        konsekuensi={
          petugas.aktif
            ? petugas.tugasAktif > 0
              ? `Petugas masih memiliki ${petugas.tugasAktif} tugas aktif. Alihkan tugas tersebut di halaman Detail Tugas sebelum menonaktifkan.`
              : "Petugas tidak bisa masuk ke aplikasi dan tidak muncul di pilihan penugasan."
            : "Petugas dapat kembali masuk ke aplikasi dan menerima tugas baru."
        }
        labelKonfirmasi={petugas.aktif ? "Nonaktifkan" : "Aktifkan"}
        onKonfirmasi={ubahStatusAktif}
      />
    </HalamanOpd>
  );
}
