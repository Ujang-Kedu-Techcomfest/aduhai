"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Clock,
  Map,
  RotateCcw,
  Search,
  ShieldCheck,
} from "lucide-react";
import { HitungNaik, Muncul } from "@/components/gerak";

export interface HeroBerandaProps {
  mode?: "warga" | "publik";
  /** Angka ringkasan. Backend statistik publik (sub-rencana 06) belum ada, jadi bawaan = data contoh Figma. */
  statistik?: {
    terbuktiSelesai: number;
    lolosCekPertama: number;
    rataRataResponsHari: number;
    laporanUlang: number;
  };
}

const STATISTIK_CONTOH = {
  terbuktiSelesai: 318,
  lolosCekPertama: 82,
  rataRataResponsHari: 2.5,
  laporanUlang: 13,
};

const TEKS = {
  publik: {
    judul: "Pantau Perbaikan Infrastruktur Kota Semarang",
    deskripsi:
      "Lihat peta aduan, progres pengerjaan dinas, dan bukti perbaikannya. Masuk untuk mengirim laporan baru atau mendukung aduan warga.",
    utama: { href: "/masuk", label: "Masuk untuk Melapor" },
    kedua: { href: "/peta", label: "Lihat Peta Aduan" },
    cari: "/peta",
  },
  warga: {
    judul: "Lapor Kerusakan dan Pastikan Perbaikannya Tuntas",
    deskripsi:
      "Cukup foto kerusakan dengan kamera dan GPS. AI membantu menilai keparahannya, dan Anda yang menilai hasil perbaikannya.",
    utama: { href: "/warga/lapor", label: "Lapor Kerusakan" },
    kedua: { href: "/warga/laporanku", label: "Lihat Laporanku" },
    cari: "/warga/laporanku",
  },
} as const;

export function HeroBeranda({ mode = "warga", statistik = STATISTIK_CONTOH }: HeroBerandaProps) {
  const router = useRouter();
  const [kode, setKode] = React.useState("");
  const teks = TEKS[mode];

  function cari(e: React.FormEvent) {
    e.preventDefault();
    const q = kode.trim();
    if (q) router.push(`${teks.cari}?q=${encodeURIComponent(q)}`);
  }

  const kartuStatistik = [
    { ikon: CheckCircle2, nilai: statistik.terbuktiSelesai, akhiran: "", label: "Terbukti selesai" },
    { ikon: ShieldCheck, nilai: statistik.lolosCekPertama, akhiran: "%", label: "Lolos cek pertama" },
    { ikon: Clock, nilai: statistik.rataRataResponsHari, akhiran: " hari", label: "Rata-rata respons" },
    { ikon: RotateCcw, nilai: statistik.laporanUlang, akhiran: "", label: "Laporan ulang" },
  ];

  return (
    <section className="relative isolate -mb-px overflow-hidden bg-brand text-fg-inverse">
      {/* Dekorasi: cahaya lembut, pola titik, dan lengkung bawah menyambung ke seksi berikutnya */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -left-40 -top-40 h-[480px] w-[480px] rounded-full bg-[#2F57C2]/40 blur-3xl" />
        <div className="absolute -right-32 top-24 h-[420px] w-[420px] rounded-full bg-[#4277C4]/35 blur-3xl" />
        <div className="absolute inset-0 bg-[radial-gradient(rgb(255_255_255/0.09)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" />
        <svg
          className="absolute inset-x-0 -bottom-px h-16 w-full text-[#EEF4FC] sm:h-24"
          viewBox="0 0 1440 96"
          preserveAspectRatio="none"
          fill="currentColor"
        >
          <path d="M0 64C240 96 480 24 760 40C1040 56 1240 88 1440 56V96H0Z" />
        </svg>
      </div>

      <div className="wadah grid items-center gap-10 pb-24 pt-12 sm:pb-32 lg:grid-cols-12 lg:gap-14 lg:pt-16">
        {/* Kiri: judul, cari, aksi */}
        <div className="lg:col-span-7">
          <Muncul>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[12px] font-medium text-white/85">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full rounded-full bg-[#4ADE80] animate-denyut" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#4ADE80]" />
              </span>
              Transparansi publik · Kota Semarang
            </span>
          </Muncul>

          <Muncul tunda={0.05}>
            <h1 className="mt-5 max-w-2xl text-balance text-[32px] font-bold leading-[1.12] tracking-tight sm:text-[42px] xl:text-[52px]">
              {teks.judul}
            </h1>
          </Muncul>

          <Muncul tunda={0.1}>
            <p className="mt-4 max-w-xl text-pretty text-[15px] leading-relaxed text-white/75 sm:text-[17px]">
              {teks.deskripsi}
            </p>
          </Muncul>

          <Muncul tunda={0.15}>
            <form
              onSubmit={cari}
              role="search"
              className="mt-7 flex max-w-xl items-center gap-2 rounded-card bg-card p-1.5 shadow-[0_12px_32px_-8px_rgb(0_0_0/0.35)] transition-shadow focus-within:ring-4 focus-within:ring-white/25"
            >
              <label htmlFor="cari-kode" className="sr-only">
                Cari dengan kode laporan
              </label>
              <Search className="ml-3 h-5 w-5 shrink-0 text-fg-muted" strokeWidth={2} aria-hidden="true" />
              <input
                id="cari-kode"
                value={kode}
                onChange={(e) => setKode(e.target.value)}
                placeholder="Cari kode laporan, mis. ADH-000123"
                autoComplete="off"
                className="h-11 min-w-0 flex-1 bg-transparent text-[16px] text-fg placeholder:text-fg-muted focus:outline-none sm:text-[15px]"
              />
              <button
                type="submit"
                className="h-11 shrink-0 cursor-pointer rounded-control bg-brand px-5 text-[14px] font-semibold text-fg-inverse transition-[background-color,transform] duration-[var(--duration-cepat)] hover:bg-brand-hover active:scale-[0.97]"
              >
                Cari
              </button>
            </form>
          </Muncul>

          <Muncul tunda={0.2}>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href={teks.utama.href}
                className="group inline-flex h-11 items-center gap-2 rounded-control bg-oranye px-5 text-[14px] font-semibold text-white shadow-[0_8px_20px_-6px_rgb(217_72_15/0.6)] transition-[background-color,transform] duration-[var(--duration-cepat)] hover:bg-oranye-strong active:scale-[0.97]"
              >
                <Camera className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                {teks.utama.label}
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-[var(--duration-sedang)] group-hover:translate-x-0.5"
                  strokeWidth={2}
                  aria-hidden="true"
                />
              </Link>
              <Link
                href={teks.kedua.href}
                className="inline-flex h-11 items-center gap-2 rounded-control border border-white/30 px-5 text-[14px] font-semibold text-white transition-colors duration-[var(--duration-cepat)] hover:bg-white/10"
              >
                <Map className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                {teks.kedua.label}
              </Link>
            </div>
          </Muncul>
        </div>

        {/* Kanan: ringkasan data publik */}
        <Muncul tunda={0.15} className="lg:col-span-5">
          <div className="rounded-large border border-white/15 bg-white/[0.07] p-5 shadow-[0_24px_48px_-16px_rgb(0_0_0/0.45)] backdrop-blur-md sm:p-6">
            <h2 className="text-[16px] font-semibold">Ringkasan Data Publik</h2>
            <dl className="mt-5 grid grid-cols-2 gap-3">
              {kartuStatistik.map(({ ikon: Ikon, nilai, akhiran, label }) => (
                <div
                  key={label}
                  className="flex flex-col rounded-card border border-white/10 bg-white/[0.06] p-4 transition-colors duration-[var(--duration-sedang)] hover:bg-white/[0.1]"
                >
                  <Ikon className="h-5 w-5 text-[#93C5FD]" strokeWidth={2} aria-hidden="true" />
                  <dt className="order-last mt-1.5 text-[12.5px] text-white/70">{label}</dt>
                  <dd className="mt-3 text-[26px] font-bold leading-none tracking-tight tabular-nums sm:text-[30px]">
                    <HitungNaik nilai={nilai} akhiran={akhiran} />
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </Muncul>
      </div>
    </section>
  );
}
