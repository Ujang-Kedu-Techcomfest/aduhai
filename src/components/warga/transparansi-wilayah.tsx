import * as React from "react";
import Link from "next/link";
import { Map, MapPin } from "lucide-react";
import { SiluetKota } from "./siluet-kota";

/**
 * Komponen Seksi "Transparansi Wilayah":
 * - Background abu-abu muda (#F1F5F9) — berbeda tegas dengan seksi Cara Kerja (putih) dan Footer (navy)
 * - Siluet kota Semarang tertanam di dasar seksi ini sebagai penutup visual sebelum footer
 */
export function TransparansiWilayah() {
  return (
    <section className="relative pt-2 pb-20 bg-white overflow-hidden">
      {/* Siluet Landmark Kota Semarang di dasar seksi */}
      <SiluetKota />

      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 relative z-10">
        <div className="rounded-xl border border-slate-200/90 bg-white p-5 sm:p-6 lg:p-7 shadow-xs">
          <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
            {/* Sisi Kiri: Deskripsi & Tombol Peta */}
            <div className="space-y-3 lg:col-span-6">
              <div>
                <span className="text-xl sm:text-2xl font-bold text-[#1E293B] block leading-tight">
                  Transparansi Wilayah
                </span>
              </div>

              <p className="text-xs sm:text-[13.5px] leading-relaxed text-[#1E293B]/75 font-normal">
                Cari tahu kondisi infrastruktur di wilayah sekitarmu melalui laporan
                yang masuk dan proses perbaikan yang sedang berjalan. Semua informasi
                bisa kamu akses melalui menu Laporanku.
              </p>

              <div className="pt-2">
                <Link
                  href="/peta"
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#0F2C59] px-4 text-[13.5px] font-medium text-[#F8FAFC] shadow-xs transition-colors hover:bg-[#14386f]"
                >
                  <Map className="h-4 w-4" aria-hidden="true" />
                  <span>Lihat Peta Infrastruktur</span>
                </Link>
              </div>
            </div>

            {/* Sisi Kanan: Visual Mockup Peta */}
            <div className="lg:col-span-6">
              <div className="relative h-48 sm:h-52 w-full overflow-hidden rounded-lg border border-slate-200 bg-[#E2E8F0] shadow-inner">
                {/* SVG Visual Peta Semarang */}
                <div className="absolute inset-0 bg-[#e5ebf3]">
                  <svg
                    className="h-full w-full"
                    viewBox="0 0 500 300"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M-20,110 Q120,170 250,130 T520,150"
                      stroke="#93c5fd"
                      strokeWidth="10"
                      fill="none"
                    />
                    <path
                      d="M60,-20 L220,320"
                      stroke="#cbd5e1"
                      strokeWidth="7"
                    />
                    <path
                      d="M-20,190 L520,90"
                      stroke="#cbd5e1"
                      strokeWidth="7"
                    />
                    <path
                      d="M150,50 Q300,70 420,280"
                      stroke="#fdba74"
                      strokeWidth="5"
                    />
                  </svg>
                </div>

                {/* Pin 1: Undip Tembalang */}
                <div className="absolute top-[40%] left-[48%] flex items-center gap-1 -translate-x-1/2 -translate-y-1/2">
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-red-600 text-white shadow ring-2 ring-red-100">
                    <MapPin className="h-3 w-3 fill-white" />
                  </div>
                  <span className="rounded bg-white/95 px-1.5 py-0.5 text-[10px] font-bold text-slate-800 shadow-xs">
                    Undip Tembalang
                  </span>
                </div>

                {/* Pin 2: Simpang Lima */}
                <div className="absolute top-[70%] left-[28%] flex items-center gap-1 -translate-x-1/2 -translate-y-1/2">
                  <div className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-white shadow ring-2 ring-blue-100">
                    <MapPin className="h-2.5 w-2.5 fill-white" />
                  </div>
                  <span className="rounded bg-white/90 px-1 py-0.5 text-[9px] font-semibold text-slate-700 shadow-xs">
                    Simpang Lima
                  </span>
                </div>

                {/* Pin 3: RSUP Kariadi */}
                <div className="absolute top-[26%] left-[78%] flex items-center gap-1 -translate-x-1/2 -translate-y-1/2">
                  <div className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-white shadow ring-2 ring-emerald-100">
                    <MapPin className="h-2.5 w-2.5 fill-white" />
                  </div>
                  <span className="rounded bg-white/90 px-1 py-0.5 text-[9px] font-semibold text-slate-700 shadow-xs">
                    RSUP Kariadi
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
