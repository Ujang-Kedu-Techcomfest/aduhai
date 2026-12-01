"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, FileText, Search } from "lucide-react";

export interface HeroBerandaProps {
  mode?: "warga" | "publik";
  statistik?: {
    terbuktiSelesai?: number | string;
    lolosCekPertama?: string;
    rataRataRespons?: string;
    laporanUlang?: number | string;
  };
}

/**
 * Komponen Hero Beranda (Warga & Publik):
 * - Background Navy (#0F2C59) dengan ombak lengkung berlapis sesuai Figma
 * - Search bar: Lebar penuh sejajar hero card (max-w-6xl), tinggi 48px
 * - Bagian bawah menyatu mulus ke seksi Pengaduan Terbaru
 */
export function HeroBeranda({
  mode = "warga",
  statistik = {
    terbuktiSelesai: "318",
    lolosCekPertama: "82%",
    rataRataRespons: "2,5 hari",
    laporanUlang: "13",
  },
}: HeroBerandaProps) {
  const router = useRouter();
  const [kodeCari, setKodeCari] = React.useState("");

  const handleCari = (e: React.FormEvent) => {
    e.preventDefault();
    if (kodeCari.trim()) {
      const target = mode === "publik" ? "/peta" : "/warga/laporanku";
      router.push(`${target}?q=${encodeURIComponent(kodeCari.trim())}`);
    }
  };

  return (
    <section className="relative bg-[#0F2C59] pt-6 pb-10 overflow-hidden">
      {/* Background Ombak Lengkung Elegan Sesuai Layer Figma (#1E3F74, #4277C4, #7EA7E6) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden select-none"
      >
        <svg
          className="absolute inset-0 h-full w-full"
          viewBox="0 0 1440 520"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          preserveAspectRatio="none"
        >
          <rect width="1440" height="520" fill="#0F2C59" />

          {/* Ombak Layer 1: Biru Tua (#1E3F74) */}
          <path
            d="M-50,150 C240,240 480,90 840,160 C1180,220 1340,110 1500,130 L1500,520 L-50,520 Z"
            fill="#1E3F74"
            fillOpacity="0.85"
          />

          {/* Ombak Layer 2: Biru Sedang (#4277C4) */}
          <path
            d="M-50,220 C220,310 520,180 920,250 C1220,310 1380,210 1500,220 L1500,520 L-50,520 Z"
            fill="#4277C4"
            fillOpacity="0.7"
          />

          {/* Ombak Layer 3: Biru Terang (#7EA7E6) */}
          <path
            d="M-50,300 C260,380 600,270 980,340 C1240,380 1380,300 1500,310 L1500,520 L-50,520 Z"
            fill="#7EA7E6"
            fillOpacity="0.55"
          />
        </svg>

        {/* Gradasi lembut menyambung ke Pengaduan Terbaru */}
        <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-b from-transparent to-[#C8DEF8]/40" />
      </div>

      <div className="relative z-10 mx-auto w-full max-w-6xl px-4 sm:px-6 space-y-4">
        {/* Search Bar: Lebar penuh, tinggi 48px */}
        <form
          onSubmit={handleCari}
          className="flex h-[48px] w-full items-center rounded-xl border border-white/25 bg-[#F8FAFC] p-1 shadow-lg transition-all focus-within:ring-2 focus-within:ring-white/50"
        >
          <div className="flex h-full flex-1 items-center gap-3 px-3 sm:px-4">
            <Search className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
            <input
              type="text"
              value={kodeCari}
              onChange={(e) => setKodeCari(e.target.value)}
              placeholder="Cari dengan kode laporan (contoh: ADH-000123)"
              className="w-full bg-transparent text-[13.5px] font-normal text-[#1E293B] placeholder:text-slate-400 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="flex h-full items-center justify-center rounded-lg bg-[#0F2C59] px-6 sm:px-8 text-[13.5px] font-semibold text-[#F8FAFC] transition-colors hover:bg-[#14386f] focus:outline-none"
          >
            Cari
          </button>
        </form>

        {/* Hero Card Utama */}
        <div className="rounded-xl bg-[#F8FAFC] p-5 sm:p-7 shadow-xl border border-white/50">
          <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
            {/* Sisi Kiri: Headline, Deskripsi, Tombol Aksi */}
            <div className="space-y-4 lg:col-span-7">
              <div className="space-y-2">
                <h1 className="text-xl sm:text-2xl lg:text-[28px] font-bold tracking-tight text-[#1E293B] leading-tight">
                  {mode === "publik"
                    ? "Pantau Perbaikan Infrastruktur Kota Semarang"
                    : "Lapor Kerusakan dan Pastikan Perbaikannya Tuntas"}
                </h1>
                <p className="text-xs sm:text-sm lg:text-[14.5px] leading-relaxed text-[#1E293B]/80 font-normal">
                  {mode === "publik"
                    ? "Sebagai pengunjung publik, Anda dapat memantau peta aduan, progres pengerjaan dinas, dan riwayat verifikasi. Untuk mengirim laporan baru atau mendukung aduan warga, silakan masuk terlebih dahulu."
                    : "Laporkan kerusakan fasilitas umum dengan mudah, hanya dengan foto kamera dan GPS. AI menilai tingkat keparahan, dan Anda yang menilai hasil perbaikannya."}
                </p>
              </div>

              {/* Tombol Aksi */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href={mode === "publik" ? "/masuk" : "/warga/lapor"}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#0F2C59] px-4 sm:px-5 text-[13.5px] font-medium text-[#F8FAFC] shadow-xs transition-colors hover:bg-[#14386f]"
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {mode === "publik"
                      ? "Masuk untuk Membuat Laporan"
                      : "Lapor Kerusakan Sekarang"}
                  </span>
                </Link>

                <Link
                  href={mode === "publik" ? "/peta" : "/warga/laporanku"}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#0F2C59] bg-transparent px-4 sm:px-5 text-[13.5px] font-medium text-[#0F2C59] transition-colors hover:bg-slate-100/70"
                >
                  <FileText className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {mode === "publik" ? "Lihat Peta Aduan" : "Lihat Laporanku"}
                  </span>
                </Link>
              </div>
            </div>

            {/* Sisi Kanan: Ringkasan Data Publik */}
            <div className="lg:col-span-5">
              <div className="rounded-lg bg-[#0F2C59] p-4 sm:p-5 text-white shadow-md">
                <h2 className="text-sm sm:text-base font-semibold tracking-wide text-[#F8FAFC]">
                  Ringkasan Data Publik
                </h2>

                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  <div className="rounded-lg border border-white/15 bg-white/5 p-2.5 text-center transition-colors hover:bg-white/10">
                    <div className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                      {statistik.terbuktiSelesai}
                    </div>
                    <div className="mt-0.5 text-[11px] font-medium text-slate-300">
                      Terbukti Selesai
                    </div>
                  </div>

                  <div className="rounded-lg border border-white/15 bg-white/5 p-2.5 text-center transition-colors hover:bg-white/10">
                    <div className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                      {statistik.lolosCekPertama}
                    </div>
                    <div className="mt-0.5 text-[11px] font-medium text-slate-300">
                      Lolos Cek Pertama
                    </div>
                  </div>

                  <div className="rounded-lg border border-white/15 bg-white/5 p-2.5 text-center transition-colors hover:bg-white/10">
                    <div className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                      {statistik.rataRataRespons}
                    </div>
                    <div className="mt-0.5 text-[11px] font-medium text-slate-300">
                      Rata-rata Respons
                    </div>
                  </div>

                  <div className="rounded-lg border border-white/15 bg-white/5 p-2.5 text-center transition-colors hover:bg-white/10">
                    <div className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                      {statistik.laporanUlang}
                    </div>
                    <div className="mt-0.5 text-[11px] font-medium text-slate-300">
                      Laporan Ulang
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
