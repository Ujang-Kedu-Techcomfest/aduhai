"use client";

import { TombolKembali } from "@/components/layout/tombol-kembali";
import { SalinKode } from "@/components/ui/salin-kode";
import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Construction,
  ImagePlus,
  LampFloor,
  Loader2,
  ShieldAlert,
  ThumbsUp,
  Trees,
} from "lucide-react";
import { AvatarInisial, Button, PrioritasBadge, StatusBadge, Textarea, TombolFotoZoom, useToast, type FotoGaleri } from "@/components/ui";
import { PetaDetailLokasi } from "@/components/publik/peta-detail-publik";
import type { LokasiPeta } from "@/server/dal/admin-kelola";
import type { DetailAduanData } from "@/components/warga/detail-aduan-helper";
import { siapkanFileFoto } from "@/components/warga/kompres-foto";
import { TimelineStatusPenanganan } from "@/components/warga/timeline-status-penanganan";
import { dukungAduanWargaAksi } from "./actions";
import { JudulAduan } from "@/components/publik/judul-aduan";
import { rapikanJenisPetugas } from "@/components/petugas/jenis-label";

function VisualFotoAduan({
  kategori,
  mode = "sebelum",
  src,
}: {
  kategori: string;
  mode?: "sebelum" | "sesudah";
  src?: string | null;
}) {
  const [gagalSrc, setGagalSrc] = React.useState<string | null>(null);

  if (src && gagalSrc !== src) {
    return (
      <span className="relative block h-full w-full bg-[#1E293B]">
        <Image
          src={src}
          alt={mode === "sesudah" ? `Bukti perbaikan ${kategori}` : `Foto kerusakan ${kategori}`}
          fill
          unoptimized
          className="object-cover transition-transform duration-200 group-hover:scale-[1.02]"
          onError={() => setGagalSrc(src)}
        />
      </span>
    );
  }

  const k = kategori.toLowerCase();

  if (mode === "sesudah") {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[#EBF1F9] p-6">
        <CheckCircle2
          className="h-12 w-12 text-[#15803D]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <span className="mt-2.5 text-sm font-semibold text-[#15803D]">
          Kondisi Setelah Perbaikan
        </span>
      </div>
    );
  }

  let Ikon = Construction;
  let aksen = "text-[#0F2C59]";

  if (k.includes("pohon") || k.includes("taman")) {
    Ikon = Trees;
    aksen = "text-[#15803D]";
  } else if (k.includes("lampu")) {
    Ikon = LampFloor;
    aksen = "text-[#B45309]";
  } else if (k.includes("rambu") || k.includes("halte")) {
    Ikon = ShieldAlert;
    aksen = "text-[#0F2C59]";
  }

  return (
    <div className="flex h-full w-full flex-col items-center justify-center bg-[#EBF1F9] p-6">
      <Ikon className={`h-14 w-14 ${aksen}`} strokeWidth={1.6} aria-hidden="true" />
      <span className="mt-3 text-sm font-medium text-[#1E293B]/70">
        Foto Bukti Kerusakan — {kategori}
      </span>
    </div>
  );
}

export function DetailAduanClient({
  detail,
  milikSaya = false,
  lokasiPenting = [],
  kembaliHref = "/warga/semua-laporan",
  kembaliLabel = "Kembali ke Semua Aduan",
}: {
  detail: DetailAduanData;
  milikSaya?: boolean;
  lokasiPenting?: LokasiPeta[];
  kembaliHref?: string;
  kembaliLabel?: string;
}) {
  const { tampilkanToast } = useToast();
  const [didukung, setDidukung] = React.useState(false);
  const [panelDukungTerbuka, setPanelDukungTerbuka] = React.useState(false);
  const [fotoDukung, setFotoDukung] = React.useState<File | null>(null);
  const [deskripsiDukung, setDeskripsiDukung] = React.useState(
    `Saya juga mengalami ${detail.kategori.toLowerCase()} di ${detail.alamatLengkap.split(",")[0]} dan membutuhkan penanganan segera.`,
  );
  const [sedangKirimDukung, setSedangKirimDukung] = React.useState(false);
  const [laporanDukungKode, setLaporanDukungKode] = React.useState<string | null>(null);

  const jumlahPelaporTampil = didukung
    ? detail.jumlahPelapor + 1
    : detail.jumlahPelapor;

  const galeriFoto = React.useMemo<FotoGaleri[]>(() => {
    const daftar: FotoGaleri[] = [];
    if (detail.fotoSebelumUrl) {
      daftar.push({ src: detail.fotoSebelumUrl, label: "Foto Sebelum (Laporan Warga)" });
    }
    if (detail.adaBuktiSesudah && detail.fotoSesudahUrl) {
      daftar.push({ src: detail.fotoSesudahUrl, label: "Foto Sesudah (Bukti Petugas)" });
    }
    return daftar;
  }, [detail.fotoSebelumUrl, detail.adaBuktiSesudah, detail.fotoSesudahUrl]);

  async function handlePilihFotoDukung(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const siap = await siapkanFileFoto(file);
      setFotoDukung(siap);
    } catch {
      tampilkanToast({
        jenis: "gagal",
        pesan: "Berkas gambar tidak valid. Gunakan format JPEG, PNG, atau WebP.",
      });
    }
  }

  async function handleKirimDukung(e: React.FormEvent) {
    e.preventDefault();
    if (!fotoDukung) {
      tampilkanToast({
        jenis: "gagal",
        pesan: "Foto kondisi kerusakan wajib dilampirkan untuk mendukung laporan.",
      });
      return;
    }
    const isi = deskripsiDukung.trim();
    if (isi.length < 10 || isi.length > 500) {
      tampilkanToast({
        jenis: "gagal",
        pesan: "Deskripsi dukungan wajib diisi 10–500 karakter.",
      });
      return;
    }

    setSedangKirimDukung(true);
    try {
      const fd = new FormData();
      fd.set("aduanId", detail.id);
      fd.set("kode", detail.kode);
      fd.set("foto", fotoDukung);
      fd.set("lat", String(detail.koordinat.lat));
      fd.set("lng", String(detail.koordinat.lng));
      fd.set("alamat", detail.alamatLengkap);
      fd.set("deskripsi", isi);

      const res = await dukungAduanWargaAksi(fd);
      if (!res.ok) {
        tampilkanToast({ jenis: "gagal", pesan: res.pesan });
        return;
      }

      setDidukung(true);
      setPanelDukungTerbuka(false);
      setLaporanDukungKode(res.laporanKode);
      tampilkanToast({
        jenis: "sukses",
        pesan: `Dukungan Anda berhasil tercatat (${res.laporanKode}).`,
      });
    } catch {
      tampilkanToast({
        jenis: "gagal",
        pesan: "Terjadi gangguan jaringan saat mengirim dukungan.",
      });
    } finally {
      setSedangKirimDukung(false);
    }
  }

  const labelUrgensi =
    detail.tingkatPrioritas === "kritis" || detail.tingkatPrioritas === "tinggi"
      ? "Tinggi (Perlu Prioritas)"
      : detail.tingkatPrioritas === "sedang"
        ? "Sedang"
        : "Rendah";

  return (
    <div className="wadah flex flex-col gap-6 py-7 sm:py-9 text-fg">
      {/* Header Bersih dalam Card */}
      <header className="flex flex-wrap items-end justify-between gap-4 rounded-large border border-border bg-card px-6 py-5 shadow-card sm:px-7 sm:py-6">
        <div className="space-y-1.5">
          <TombolKembali cadangan={kembaliHref} labelCadangan={kembaliLabel} />

          <JudulAduan
            as="h1"
            className="pt-1"
            kategori={detail.kategori}
            jenis={detail.jenisKerusakan}
            kelasJudul="text-[24px] tracking-tight leading-tight sm:text-[30px]"
          />

          <p className="text-sm sm:text-base text-fg-muted-strong">
            {detail.alamatLengkap}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {milikSaya && detail.status === "selesai" && (
            <Link
              href={`/warga/laporanku?tab=nilai&kode=${encodeURIComponent(detail.kode)}`}
              className="inline-flex h-10 items-center gap-1.5 rounded-control bg-oranye px-4 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-oranye-strong"
            >
              <span>Nilai Perbaikan</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}

          {detail.statusNonAktif ? (
            <div className="inline-flex h-10 items-center gap-2 rounded-control border border-border bg-subtle px-4 text-sm font-semibold text-fg-muted-strong">
              <CheckCircle2 className="h-4 w-4 text-status-sukses-fg" aria-hidden="true" />
              <span>
                {detail.status === "ditolak"
                  ? "Ditolak · Dukungan Ditutup"
                  : "Selesai · Dukungan Ditutup"}
              </span>
            </div>
          ) : milikSaya ? (
            <div className="inline-flex h-10 items-center gap-2 rounded-control border border-selection-border bg-selection-bg px-4 text-sm font-semibold text-brand">
              <CheckCircle2 className="h-4 w-4 text-brand" aria-hidden="true" />
              <span>Anda Pelapor Aduan Ini ({jumlahPelaporTampil})</span>
            </div>
          ) : (
            <button
              type="button"
              disabled={didukung}
              onClick={() => setPanelDukungTerbuka((prev) => !prev)}
              aria-expanded={panelDukungTerbuka}
              className={`inline-flex h-10 items-center gap-2 rounded-control px-5 text-sm font-semibold transition-colors cursor-pointer disabled:cursor-default ${
                didukung
                  ? "bg-[#15803D] text-white"
                  : "bg-brand text-white hover:bg-brand-hover"
              }`}
            >
              <ThumbsUp className="h-4 w-4" aria-hidden="true" />
              <span>
                {didukung
                  ? `Didukung (${jumlahPelaporTampil})`
                  : `Dukung Laporan (${jumlahPelaporTampil})`}
              </span>
            </button>
          )}
        </div>
      </header>

      {panelDukungTerbuka && !didukung && !detail.statusNonAktif && (
        <form
          onSubmit={handleKirimDukung}
          className="rounded-xl border border-[#0F2C59]/25 bg-white p-5 shadow-xs space-y-4"
        >
          <div className="space-y-1">
            <h2 className="text-base font-bold text-[#1E293B]">
              Saya Juga Mengalami — Dukung Aduan #{detail.kode}
            </h2>
            <p className="text-xs sm:text-sm text-[#1E293B]/75">
              Lampirkan foto bukti di lokasi agar dukungan Anda tersimpan ke sistem dan ikut menaikkan prioritas penanganan.
            </p>
          </div>

          <div className="space-y-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-control border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#1E293B] hover:bg-[#F1F5F9]">
              <ImagePlus className="h-4 w-4 text-[#0F2C59]" aria-hidden="true" />
              <span>
                {fotoDukung ? fotoDukung.name : "Pilih foto kerusakan (JPEG/PNG/WebP)"}
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={handlePilihFotoDukung}
                className="hidden"
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="deskripsi-dukung"
              className="text-xs font-semibold text-[#1E293B]"
            >
              Keterangan singkat (10–500 karakter)
            </label>
            <Textarea
              id="deskripsi-dukung"
              value={deskripsiDukung}
              maxLength={500}
              onChange={(e) => setDeskripsiDukung(e.target.value)}
              rows={2}
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5">
            <Button
              type="button"
              variant="sekunder"
              onClick={() => setPanelDukungTerbuka(false)}
            >
              Batal
            </Button>
            <button
              type="submit"
              disabled={sedangKirimDukung}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-control bg-[#0F2C59] px-4 text-sm font-semibold text-white hover:bg-[#1E293B] disabled:opacity-60"
            >
              {sedangKirimDukung && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              <span>{sedangKirimDukung ? "Mengirim..." : "Kirim Dukungan"}</span>
            </button>
          </div>
        </form>
      )}

      {didukung && !detail.statusNonAktif && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#15803D]/35 bg-[#DCFCE7]/70 px-4 py-2.5 text-xs sm:text-sm text-[#15803D]"
        >
          <span>
            Dukungan Anda tersimpan ke database
            {laporanDukungKode ? ` (Kode laporan: ${laporanDukungKode})` : ""}.
          </span>
          <Link href="/warga/laporanku" className="font-semibold underline">
            Pantau di Laporanku →
          </Link>
        </div>
      )}

      {/* Two-Column Detail Grid */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left Column (7 cols): Foto, Metadata, Deskripsi, Bukti Sebelum-Sesudah, Riwayat */}
        <div className="flex flex-col gap-6 lg:col-span-7">
          {/* Kartu Foto & Deskripsi Laporan */}
          <section className="flex flex-col overflow-hidden rounded-large border border-border bg-card shadow-card">
            <div className="relative h-80 w-full bg-[#1E293B]">
              {detail.fotoSebelumUrl ? (
                <TombolFotoZoom
                  foto={galeriFoto}
                  indeksAwal={0}
                  ariaLabel="Perbesar foto laporan kerusakan"
                  className="block h-full w-full"
                >
                  <VisualFotoAduan
                    kategori={detail.kategori}
                    mode="sebelum"
                    src={detail.fotoSebelumUrl}
                  />
                </TombolFotoZoom>
              ) : (
                <VisualFotoAduan
                  kategori={detail.kategori}
                  mode="sebelum"
                  src={detail.fotoSebelumUrl}
                />
              )}

              <div className="pointer-events-none absolute right-3 bottom-3 left-3 flex flex-wrap items-center justify-between gap-2 rounded-control bg-[#1E293B]/85 px-4 py-2 text-[#F8FAFC]">
                <span className="text-[13px] font-medium">
                  {detail.analisisAi.namaFileFoto}
                </span>
                <span className="text-xs font-semibold text-[#FACC15]">
                  Terverifikasi Vision AI • {detail.analisisAi.keyakinanPersen}% Akurasi
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-1.5 border-t border-border p-5 sm:p-6">
              <h2 className="text-base font-bold text-fg">
                Deskripsi Lengkap Laporan
              </h2>
              <p className="text-[15px] leading-relaxed text-fg-muted-strong text-pretty">
                {detail.deskripsi}
              </p>
            </div>
          </section>

          {/* Ringkasan Analisis AI & Tindak Lanjut */}
          <section className="rounded-large border border-border bg-card p-5 sm:p-6 shadow-card space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-fg">
                Ringkasan Analisis Sistem
              </h2>
              <span className="rounded-control bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand tabular-nums">
                Keyakinan Vision AI {detail.analisisAi.keyakinanPersen}%
              </span>
            </div>
            <p className="text-sm leading-relaxed text-fg-muted-strong">
              {detail.analisisAi.ringkasan}
            </p>
            <div className="grid grid-cols-1 gap-3 border-t border-border pt-3 text-xs sm:grid-cols-2">
              <div className="rounded-control border border-border bg-page/60 p-3 space-y-1">
                <span className="font-semibold text-fg">Estimasi Dampak</span>
                <p className="text-fg-muted-strong leading-relaxed">
                  {detail.analisisAi.dampak}
                </p>
              </div>
              <div className="rounded-control border border-border bg-page/60 p-3 space-y-1">
                <span className="font-semibold text-fg">Rekomendasi Penanganan</span>
                <p className="text-fg-muted-strong leading-relaxed">
                  {detail.analisisAi.rekomendasi}
                </p>
              </div>
            </div>
          </section>

          {/* Kartu Bukti Sebelum–Sesudah (tampil saat bukti petugas tersedia) */}
          {detail.adaBuktiSesudah && (
            <section className="flex flex-col gap-4 rounded-large border border-border bg-card p-5 sm:p-6 shadow-card">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <h2 className="text-lg font-bold text-fg">
                  Bukti Sebelum &amp; Sesudah
                </h2>
                <span className="text-xs font-medium text-status-sukses-fg">
                  Verifikasi Kamera &amp; GPS ≤ 30 m
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="overflow-hidden rounded-card border border-border">
                  <div className="h-44 w-full">
                    {detail.fotoSebelumUrl ? (
                      <TombolFotoZoom
                        foto={galeriFoto}
                        indeksAwal={0}
                        ariaLabel="Perbesar foto sebelum perbaikan"
                        className="block h-full w-full"
                      >
                        <VisualFotoAduan
                          kategori={detail.kategori}
                          mode="sebelum"
                          src={detail.fotoSebelumUrl}
                        />
                      </TombolFotoZoom>
                    ) : (
                      <VisualFotoAduan
                        kategori={detail.kategori}
                        mode="sebelum"
                        src={detail.fotoSebelumUrl}
                      />
                    )}
                  </div>
                  <div className="bg-subtle px-3.5 py-2.5 text-xs font-semibold text-fg">
                    Foto Sebelum (Laporan Warga)
                  </div>
                </div>
                <div className="overflow-hidden rounded-card border border-border">
                  <div className="h-44 w-full">
                    {detail.fotoSesudahUrl ? (
                      <TombolFotoZoom
                        foto={galeriFoto}
                        indeksAwal={detail.fotoSebelumUrl ? 1 : 0}
                        ariaLabel="Perbesar foto sesudah perbaikan"
                        className="block h-full w-full"
                      >
                        <VisualFotoAduan
                          kategori={detail.kategori}
                          mode="sesudah"
                          src={detail.fotoSesudahUrl}
                        />
                      </TombolFotoZoom>
                    ) : (
                      <VisualFotoAduan
                        kategori={detail.kategori}
                        mode="sesudah"
                        src={detail.fotoSesudahUrl}
                      />
                    )}
                  </div>
                  <div className="bg-subtle px-3.5 py-2.5 text-xs font-semibold text-status-sukses-fg">
                    Foto Sesudah (Bukti Petugas)
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Timeline Aduan */}
          <section className="flex flex-col gap-4 rounded-large border border-border bg-card p-5 sm:p-6 shadow-card">
            <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
              <h2 className="text-lg font-bold text-fg">Timeline Aduan</h2>
              <span className="text-xs font-medium text-fg-muted">
                Terbaru di atas
              </span>
            </div>

            <TimelineStatusPenanganan
              riwayat={detail.timelineRiwayat ?? []}
              tampilkanPeran={milikSaya}
            />
          </section>
        </div>

        {/* Right Column (5 cols, sticky di desktop): Peta, Rincian Aduan, Pelapor */}
        <aside className="flex flex-col gap-5 lg:sticky lg:top-24 lg:col-span-5">
          <PetaDetailLokasi
            kode={detail.kode}
            alamat={`${detail.alamatLengkap.split(",")[0]}, Kec. ${detail.kecamatan}, Kota Semarang`}
            lat={detail.koordinat.lat}
            lng={detail.koordinat.lng}
            lokasiPenting={lokasiPenting}
            tautanPetaSebaran="/warga/semua-laporan"
          />

          {/* Rincian Aduan Terstruktur */}
          <section className="rounded-large border border-border bg-card p-5 sm:p-6 shadow-card space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-fg">Rincian Aduan</h2>
              <SalinKode kode={detail.kode} />
            </div>
            <dl className="divide-y divide-border text-sm">
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-fg-muted-strong">Status</dt>
                <dd>
                  <StatusBadge status={detail.status} />
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-fg-muted-strong">Kategori</dt>
                <dd className="text-right font-semibold text-fg">{detail.kategori}</dd>
              </div>
              {rapikanJenisPetugas(detail.jenisKerusakan) && (
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <dt className="text-fg-muted-strong">Jenis kerusakan</dt>
                  <dd className="text-right font-semibold text-fg">{rapikanJenisPetugas(detail.jenisKerusakan)}</dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="shrink-0 whitespace-nowrap text-fg-muted-strong">Prioritas &amp; Urgensi</dt>
                <dd className="flex flex-wrap items-center justify-end gap-x-2 gap-y-1 text-right font-semibold text-fg">
                  <PrioritasBadge skor={detail.skorPrioritas} awalan />
                  <span className="text-xs font-medium text-fg-muted">
                    ({labelUrgensi})
                  </span>
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4 py-2.5">
                <dt className="shrink-0 text-fg-muted-strong">
                  OPD Penanggung Jawab
                </dt>
                <dd className="text-right font-semibold text-fg">
                  {detail.opd.nama}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4 py-2.5">
                <dt className="shrink-0 text-fg-muted-strong">Patokan Lokasi</dt>
                <dd className="text-right font-medium text-fg">
                  {detail.lokasiPentingTerdekat}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-fg-muted-strong">Kepemilikan</dt>
                <dd className="font-semibold text-fg">
                  {milikSaya ? "Laporan Anda" : "Aduan Warga Lain"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-fg-muted-strong">Dilaporkan</dt>
                <dd className="text-right font-medium text-fg tabular-nums">
                  {detail.tanggalDilaporkan}
                </dd>
              </div>
            </dl>
          </section>

          {/* Pelapor & Dukungan Warga */}
          <section className="flex flex-col gap-3 rounded-large border border-border bg-card p-5 sm:p-6 shadow-card">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-fg">
                Pelapor &amp; Dukungan Warga
              </h2>
              <span className="text-xs font-semibold text-brand tabular-nums">
                {jumlahPelaporTampil} Pelapor
              </span>
            </div>

            <p className="text-sm leading-relaxed text-fg-muted-strong text-pretty">
              Sistem menggabungkan {jumlahPelaporTampil} laporan warga pada
              titik kerusakan yang sama dalam radius 20 meter agar
              penanganannya lebih prioritas.
            </p>

            <div className="flex items-center gap-3 border-t border-border pt-3">
              <AvatarInisial nama="Warga Terverifikasi" ukuran="md" />
              <div className="flex flex-col">
                <span className="text-sm font-semibold text-fg">
                  Warga Pelapor
                </span>
                <span className="text-xs text-fg-muted">
                  Pelapor Pertama • +{Math.max(0, jumlahPelaporTampil - 1)}{" "}
                  warga lainnya
                </span>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
