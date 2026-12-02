"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Construction,
  FileCheck2,
  LampFloor,
  MapPin,
  ShieldAlert,
  Sparkles,
  ThumbsUp,
  Trees,
  TriangleAlert,
} from "lucide-react";
import { AvatarInisial, StatusBadge } from "@/components/ui";
import type { DetailAduanData } from "@/components/warga/detail-aduan-helper";
import type { StatusAduan } from "@/domain/status";

function VisualFotoAduan({
  kategori,
  mode = "sebelum",
}: {
  kategori: string;
  mode?: "sebelum" | "sesudah";
}) {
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

function ikonLangkahTimeline(statusKode: StatusAduan, aktif: boolean) {
  const dasar =
    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full";

  if (statusKode === "ditolak") {
    return (
      <span className={`${dasar} bg-[#B91C1C] text-white`}>
        <TriangleAlert className="h-4 w-4" aria-hidden="true" />
      </span>
    );
  }
  if (statusKode === "selesai" || statusKode === "selesai_terverifikasi") {
    return (
      <span className={`${dasar} bg-[#15803D] text-white`}>
        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
      </span>
    );
  }
  if (aktif) {
    return (
      <span className={`${dasar} bg-[#B45309] text-white`}>
        <Construction className="h-4 w-4" aria-hidden="true" />
      </span>
    );
  }
  if (statusKode === "didisposisikan") {
    return (
      <span className={`${dasar} bg-[#0F2C59] text-white`}>
        <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
      </span>
    );
  }
  if (statusKode === "menunggu_verifikasi") {
    return (
      <span className={`${dasar} bg-[#E2E8F0] text-[#0F2C59]`}>
        <Camera className="h-4 w-4" aria-hidden="true" />
      </span>
    );
  }
  return (
    <span className={`${dasar} bg-[#E2E8F0] text-[#1E293B]`}>
      <FileCheck2 className="h-4 w-4" aria-hidden="true" />
    </span>
  );
}

export function DetailAduanClient({ detail }: { detail: DetailAduanData }) {
  const [didukung, setDidukung] = React.useState(false);

  const jumlahPelaporTampil = didukung
    ? detail.jumlahPelapor + 1
    : detail.jumlahPelapor;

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
            href="/warga/semua-laporan"
            className="inline-flex items-center gap-1.5 self-start text-sm font-semibold text-[#0F2C59] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Kembali ke Semua Laporan</span>
          </Link>

          <div className="mt-1 flex flex-wrap items-center gap-2.5">
            <span className="rounded bg-[#E2E8F0] px-2.5 py-0.5 text-[13px] font-semibold tracking-wide text-[#0F2C59] tabular-nums">
              #{detail.kode}
            </span>
            <StatusBadge status={detail.status} />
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
        ) : (
          <button
            type="button"
            onClick={() => setDidukung((prev) => !prev)}
            aria-pressed={didukung}
            className={`inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
              didukung
                ? "bg-[#B45309] text-[#F8FAFC] hover:bg-[#92400E]"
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

      {didukung && !detail.statusNonAktif && (
        <div
          role="status"
          className="rounded-lg border border-[#CA8A04]/40 bg-[#FEF3C7]/60 px-4 py-2.5 text-xs text-[#1E293B]"
        >
          <span className="font-semibold text-[#0F2C59]">Pratinjau dukungan:</span>{" "}
          Pada alur penuh ADUHAI, aksi &ldquo;Saya juga mengalami&rdquo; menautkan foto kamera dan lokasi GPS Anda dalam radius 20 m ke aduan ini.
        </div>
      )}

      {/* Two-Column Detail Grid */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left Column (7 cols): Foto, Metadata, Deskripsi, Bukti Sebelum-Sesudah, Riwayat */}
        <div className="flex flex-col gap-6 lg:col-span-7">
          {/* Photo Evidence & Description Card */}
          <section className="flex flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
            <div className="relative h-80 w-full bg-[#1E293B]">
              <VisualFotoAduan kategori={detail.kategori} mode="sebelum" />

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
                    <VisualFotoAduan kategori={detail.kategori} mode="sebelum" />
                  </div>
                  <div className="bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-semibold text-[#1E293B]">
                    Foto Sebelum (Laporan Warga)
                  </div>
                </div>
                <div className="overflow-hidden rounded-lg border border-[#E2E8F0]">
                  <div className="h-44 w-full">
                    <VisualFotoAduan kategori={detail.kategori} mode="sesudah" />
                  </div>
                  <div className="bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-semibold text-[#15803D]">
                    Foto Sesudah (Bukti Petugas)
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Timeline Penanganan */}
          <section className="flex flex-col gap-4 rounded-xl border border-[#E2E8F0] bg-white p-6">
            <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
              <h2 className="text-lg font-semibold text-[#1E293B]">
                Riwayat Penanganan
              </h2>
              <span className="text-xs font-medium text-[#1E293B]/60">
                Alur Resmi ADUHAI
              </span>
            </div>

            <ol className="flex flex-col gap-4">
              {detail.timeline.map((step, idx) => {
                const terakhir = idx === detail.timeline.length - 1;
                return (
                  <li key={`${step.statusKode}-${idx}`} className="flex gap-4">
                    <div className="flex flex-col items-center">
                      {ikonLangkahTimeline(step.statusKode, step.aktif)}
                      {!terakhir && (
                        <div
                          className="my-1 w-px flex-1 bg-[#E2E8F0]"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <div className={`flex flex-col gap-0.5 ${terakhir ? "" : "pb-1"}`}>
                      <span className="text-[15px] font-semibold text-[#1E293B]">
                        {step.judul}
                      </span>
                      <span className="text-xs font-medium text-[#1E293B]/60 tabular-nums">
                        {step.waktu} · {step.aktorLabel}
                      </span>
                      <p className="mt-0.5 text-sm leading-relaxed text-[#1E293B]/75">
                        {step.catatan}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>

        {/* Right Column (5 cols): Lokasi Kejadian, Pelapor & Dukungan, Hasil Analisis AI */}
        <aside className="flex flex-col gap-6 lg:col-span-5">
          {/* Map Location Card */}
          <section className="flex flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
            <div className="flex items-center gap-2 bg-[#0F2C59] px-6 py-3 text-[#F8FAFC]">
              <MapPin className="h-4 w-4 text-[#CA8A04]" aria-hidden="true" />
              <h2 className="text-base font-semibold">Lokasi Kejadian</h2>
            </div>

            <div className="flex flex-col gap-3 p-4">
              <div className="relative h-52 overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#EBF1F9]">
                <svg
                  className="h-full w-full"
                  viewBox="0 0 400 220"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                >
                  <rect width="400" height="220" fill="#EBF1F9" />
                  <path
                    d="M-10,85 Q110,125 220,90 T410,115"
                    stroke="#93C5FD"
                    strokeWidth="9"
                  />
                  <path
                    d="M55,-10 L175,230"
                    stroke="#CBD5E1"
                    strokeWidth="6"
                  />
                  <path
                    d="M-10,150 L410,60"
                    stroke="#CBD5E1"
                    strokeWidth="6"
                  />
                  <path
                    d="M140,35 Q250,55 340,210"
                    stroke="#CA8A04"
                    strokeOpacity="0.45"
                    strokeWidth="4"
                  />
                </svg>

                <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-full">
                  <MapPin
                    className="h-8 w-8 fill-[#B45309] text-white drop-shadow"
                    aria-hidden="true"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1 px-1">
                <span className="text-base font-semibold text-[#1E293B]">
                  {detail.alamatLengkap.split(",")[0]}
                </span>
                <span className="text-sm text-[#1E293B]/75">
                  Kec. {detail.kecamatan}, Kota Semarang, Jawa Tengah
                </span>
                <span className="pt-1 text-[13px] font-medium text-[#1E293B]/60 tabular-nums">
                  Koordinat: {detail.koordinat.lat}, {detail.koordinat.lng}
                </span>
              </div>
            </div>
          </section>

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
