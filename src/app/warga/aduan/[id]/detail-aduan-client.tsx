"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Construction,
  ImagePlus,
  LampFloor,
  Loader2,
  ShieldAlert,
  Sparkles,
  ThumbsUp,
  Trees,
} from "lucide-react";
import { AvatarInisial, Button, StatusBadge, Textarea, useToast } from "@/components/ui";
import { PetaDetailLokasi } from "@/components/publik/peta-detail-publik";
import type { DetailAduanData } from "@/components/warga/detail-aduan-helper";
import { siapkanFileFoto } from "@/components/warga/kompres-foto";
import { TimelineStatusPenanganan } from "@/components/warga/timeline-status-penanganan";
import { dukungAduanWargaAksi } from "./actions";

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
      <div className="relative h-full w-full bg-[#1E293B]">
        <Image
          src={src}
          alt={mode === "sesudah" ? `Bukti perbaikan ${kategori}` : `Foto kerusakan ${kategori}`}
          fill
          unoptimized
          className="object-cover"
          onError={() => setGagalSrc(src)}
        />
      </div>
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
  kembaliHref = "/warga/semua-laporan",
  kembaliLabel = "Kembali ke Semua Aduan",
}: {
  detail: DetailAduanData;
  milikSaya?: boolean;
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
    <div className="wadah flex flex-col gap-6 py-8 text-fg">
      {/* Contextual Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2E8F0] pb-6">
        <div className="flex flex-col gap-1.5">
          <Link
            href={kembaliHref}
            className="inline-flex items-center gap-1.5 self-start text-sm font-semibold text-[#0F2C59] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{kembaliLabel}</span>
          </Link>

          <div className="mt-1 flex flex-wrap items-center gap-2.5">
            <span className="rounded bg-[#E2E8F0] px-2.5 py-0.5 text-[13px] font-semibold tracking-wide text-[#0F2C59] tabular-nums">
              #{detail.kode}
            </span>
            <StatusBadge status={detail.status} />
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${milikSaya
                ? "bg-status-info-bg text-brand"
                : "bg-subtle text-fg-muted-strong"
                }`}
            >
              {milikSaya ? "Laporan Anda" : "Aduan Warga Lain"}
            </span>
            <span className="text-[13px] font-medium text-[#1E293B]/65 tabular-nums">
              Dilaporkan: {detail.tanggalDilaporkan}
            </span>
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-[#1E293B] sm:text-[28px] sm:leading-9 text-balance">
            {detail.judul}
          </h1>
        </div>

        {detail.statusNonAktif ? (
          <div className="inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-semibold text-[#1E293B]/75">
            <CheckCircle2 className="h-4 w-4 text-[#15803D]" aria-hidden="true" />
            <span>
              {detail.status === "ditolak"
                ? "Ditolak · Dukungan Ditutup"
                : "Selesai · Dukungan Ditutup"}
            </span>
          </div>
        ) : milikSaya ? (
          <div className="inline-flex items-center gap-2 rounded-lg border border-selection-border bg-selection-bg px-4 py-2.5 text-sm font-semibold text-brand">
            <CheckCircle2 className="h-4 w-4 text-brand" aria-hidden="true" />
            <span>Anda Pelapor Aduan Ini ({jumlahPelaporTampil})</span>
          </div>
        ) : (
          <button
            type="button"
            disabled={didukung}
            onClick={() => setPanelDukungTerbuka((prev) => !prev)}
            aria-expanded={panelDukungTerbuka}
            className={`inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold transition-colors cursor-pointer disabled:cursor-default ${didukung
              ? "bg-[#15803D] text-[#F8FAFC]"
              : "bg-[#0F2C59] text-[#F8FAFC] hover:bg-[#1E293B]"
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
          {/* Photo Evidence & Description Card */}
          <section className="flex flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
            <div className="relative h-80 w-full bg-[#1E293B]">
              <VisualFotoAduan
                kategori={detail.kategori}
                mode="sebelum"
                src={detail.fotoSebelumUrl}
              />

              <div className="absolute right-3 bottom-3 left-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#1E293B]/85 px-4 py-2 text-[#F8FAFC]">
                <span className="text-[13px] font-medium">
                  {detail.analisisAi.namaFileFoto}
                </span>
                <span className="text-xs font-semibold text-[#CA8A04]">
                  Terverifikasi Vision AI • {detail.analisisAi.keyakinanPersen}% Akurasi
                </span>
              </div>
            </div>

            {/* Metadata Grid */}
            <div className="grid grid-cols-1 gap-4 border-b border-[#E2E8F0] p-6 sm:grid-cols-2">
              <div className="flex flex-col gap-0.5">
                <span className="text-xs font-medium text-[#1E293B]/60">
                  Kategori Infrastruktur
                </span>
                <span className="text-base font-semibold text-[#1E293B]">
                  {detail.kategori}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-xs font-medium text-[#1E293B]/60">
                  Jenis Kerusakan
                </span>
                <span className="text-base font-semibold text-[#1E293B]">
                  {detail.jenisKerusakan}
                </span>
              </div>
            </div>

            {/* Full Description */}
            <div className="flex flex-col gap-1.5 p-6">
              <h2 className="text-base font-bold text-[#1E293B]">
                Deskripsi Lengkap Laporan
              </h2>
              <p className="text-[15px] leading-relaxed text-[#1E293B]/80 text-pretty">
                {detail.deskripsi}
              </p>
            </div>
          </section>

          {/* Kartu Bukti Sebelum–Sesudah (tampil saat bukti petugas tersedia) */}
          {detail.adaBuktiSesudah && (
            <section className="flex flex-col gap-4 rounded-xl border border-[#E2E8F0] bg-white p-6">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
                <h2 className="text-lg font-semibold text-[#1E293B]">
                  Bukti Sebelum &amp; Sesudah
                </h2>
                <span className="text-xs font-medium text-[#15803D]">
                  Verifikasi Kamera &amp; GPS ≤ 30 m
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="overflow-hidden rounded-lg border border-[#E2E8F0]">
                  <div className="h-44 w-full">
                    <VisualFotoAduan
                      kategori={detail.kategori}
                      mode="sebelum"
                      src={detail.fotoSebelumUrl}
                    />
                  </div>
                  <div className="bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-semibold text-[#1E293B]">
                    Foto Sebelum (Laporan Warga)
                  </div>
                </div>
                <div className="overflow-hidden rounded-lg border border-[#E2E8F0]">
                  <div className="h-44 w-full">
                    <VisualFotoAduan
                      kategori={detail.kategori}
                      mode="sesudah"
                      src={detail.fotoSesudahUrl}
                    />
                  </div>
                  <div className="bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-semibold text-[#15803D]">
                    Foto Sesudah (Bukti Petugas)
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Timeline Aduan (selaras dengan tracker Admin & OPD) */}
          <section className="flex flex-col gap-4 rounded-xl border border-[#E2E8F0] bg-white p-6">
            <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
              <h2 className="text-lg font-semibold text-[#1E293B]">
                Timeline Aduan
              </h2>
              <span className="text-xs font-medium text-[#1E293B]/60">
                Terbaru di atas
              </span>
            </div>

            <TimelineStatusPenanganan
              riwayat={detail.timelineRiwayat ?? []}
              tampilkanPeran={milikSaya}
            />
          </section>
        </div>

        {/* Right Column (5 cols): Lokasi Kejadian, Pelapor & Dukungan, Hasil Analisis AI */}
        <aside className="flex flex-col gap-6 lg:col-span-5">
          {/* Map Location Card (klik peta untuk perbesar) */}
          <PetaDetailLokasi
            kode={detail.kode}
            alamat={`${detail.alamatLengkap.split(",")[0]}, Kec. ${detail.kecamatan}, Kota Semarang`}
            lat={detail.koordinat.lat}
            lng={detail.koordinat.lng}
          />

          {/* Pelapor & Dukungan Warga */}
          <section className="flex flex-col gap-3 rounded-xl border border-[#E2E8F0] bg-white p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#1E293B]">
                Pelapor &amp; Dukungan Warga
              </h2>
              <span className="text-xs font-semibold text-[#0F2C59] tabular-nums">
                {jumlahPelaporTampil} Pelapor
              </span>
            </div>

            <p className="text-sm leading-relaxed text-[#1E293B]/75 text-pretty">
              Sistem menggabungkan {jumlahPelaporTampil} laporan warga pada titik kerusakan yang sama dalam radius 20 meter agar penanganannya lebih prioritas.
            </p>

            <div className="flex items-center gap-3 border-t border-[#E2E8F0] pt-3">
              <AvatarInisial nama="Warga Terverifikasi" ukuran="md" />
              <div className="flex flex-col">
                <span className="text-sm font-semibold text-[#1E293B]">
                  Warga Pelapor
                </span>
                <span className="text-xs text-[#1E293B]/65">
                  Pelapor Pertama • +{Math.max(0, jumlahPelaporTampil - 1)} warga lainnya
                </span>
              </div>
            </div>
          </section>

          {/* Ringkasan Analisis AI */}
          <section className="flex flex-col gap-3 rounded-xl border border-[#E2E8F0] bg-white p-6">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#0F2C59]" aria-hidden="true" />
              <h2 className="text-base font-bold text-[#1E293B]">
                Hasil Analisis AI
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div className="flex flex-col rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <span className="text-xs font-medium text-[#1E293B]/60">
                  Dampak Lokasi
                </span>
                <span className="mt-0.5 text-xs font-semibold text-[#1E293B]">
                  {detail.lokasiPentingTerdekat}
                </span>
              </div>

              <div className="flex flex-col rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <span className="text-xs font-medium text-[#1E293B]/60">
                  Skor Prioritas
                </span>
                <span className="mt-0.5 text-[13px] font-semibold text-[#0F2C59] tabular-nums">
                  {detail.skorPrioritas}/100 ({jumlahPelaporTampil} Pelapor)
                </span>
              </div>

              <div className="flex flex-col rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <span className="text-xs font-medium text-[#1E293B]/60">
                  Tingkat Urgensi
                </span>
                <span className="mt-0.5 text-xs font-semibold text-[#B45309]">
                  {labelUrgensi}
                </span>
              </div>

              <div className="flex flex-col rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <span className="text-xs font-medium text-[#1E293B]/60">
                  OPD Penanggung Jawab
                </span>
                <span className="mt-0.5 text-xs font-semibold text-[#1E293B]">
                  {detail.opd.nama}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <span className="text-xs font-medium text-[#1E293B]/60">
                Ringkasan Analisis LLM
              </span>
              <p className="text-sm leading-relaxed text-[#1E293B] text-pretty">
                {detail.analisisAi.ringkasan}
              </p>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
