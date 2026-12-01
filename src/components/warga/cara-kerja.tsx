import * as React from "react";
import { Activity, Camera, ShieldCheck } from "lucide-react";

const LANGKAH_CARA_KERJA = [
  {
    nomor: "01. Temukan & Laporkan",
    deskripsi:
      "Ada fasilitas umum yang rusak? Ambil foto dan kirim laporan langsung dari lokasi. Lengkapi informasi singkat agar petugas tahu apa yang perlu diperbaiki.",
    ikon: Camera,
  },
  {
    nomor: "02. Pantau Prosesnya",
    deskripsi:
      "Sudah melapor? Kamu bisa mengikuti perkembangan laporanmu, mulai dari diterima, ditindaklanjuti, hingga perbaikan selesai.",
    ikon: Activity,
  },
  {
    nomor: "03. Pastikan Hasilnya",
    deskripsi:
      "Lihat foto sebelum dan sesudah, lalu nilai hasilnya. Jika belum beres, laporkan lagi dan laporan baru otomatis tertaut ke aduan lama.",
    ikon: ShieldCheck,
  },
];

/**
 * Komponen Seksi "Cara Kerja ADUHAI":
 * - Background putih bersih (#FFFFFF) — kontras tegas dengan seksi Pengaduan Terbaru (cream) dan Transparansi (abu muda)
 * - 3 Kartu Oranye (#D9480F) proporsional
 */
export function CaraKerjaAduhai() {
  return (
    <section className="pt-8 pb-8 bg-white">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6">
        {/* Header Seksi */}
        <div>
          <h2 className="text-xl sm:text-2xl lg:text-[26px] font-bold tracking-tight text-[#1E293B] leading-tight">
            Cara Kerja ADUHAI
          </h2>
          <p className="mt-1 w-full text-xs sm:text-[13.5px] leading-relaxed text-[#1E293B]/75 font-normal">
            Temukan kerusakan, sampaikan laporan, dan ikut pantau proses perbaikannya. Semudah itu ikut menjaga fasilitas umum di sekitar kita.
          </p>
        </div>

        {/* 3 Kartu Langkah */}
        <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {LANGKAH_CARA_KERJA.map((item, idx) => {
            const Ikon = item.ikon;
            return (
              <div
                key={idx}
                className="flex flex-col items-center rounded-xl bg-[#D9480F] p-5 sm:p-6 text-center text-white shadow-sm shadow-orange-900/10 transition-all hover:-translate-y-0.5 hover:shadow-md hover:shadow-orange-900/15"
              >
                {/* Lingkaran Ikon Putih */}
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#F8FAFC] shadow-xs mb-3.5">
                  <Ikon className="h-6 w-6 text-[#0F2C59]" strokeWidth={2} aria-hidden="true" />
                </div>

                {/* Judul Langkah */}
                <h3 className="text-[16px] font-bold tracking-tight text-[#F8FAFC] mb-2">
                  {item.nomor}
                </h3>

                {/* Deskripsi */}
                <p className="text-[12.5px] leading-relaxed text-[#F8FAFC]/95 font-normal">
                  {item.deskripsi}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
