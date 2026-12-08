import type { Metadata } from "next";
import Link from "next/link";
import { BantuanPanduan } from "@/components/bantuan-panduan";

export const metadata: Metadata = {
  title: "Bantuan & Panduan — ADUHAI",
  description:
    "Panduan memotret kerusakan, pemeriksaan AI, penggabungan laporan ganda radius 20 m, dan cara menilai hasil perbaikan di ADUHAI.",
};

export default function HalamanBantuanPublik() {
  return (
    <>
      <BantuanPanduan judul="Pusat Bantuan ADUHAI" />

      <div className="wadah pb-10">
        <section
          aria-label="Ajakan mulai melapor"
          className="flex flex-col gap-5 rounded-large bg-brand px-6 py-7 text-white shadow-card sm:flex-row sm:items-center sm:justify-between sm:px-8 sm:py-8"
        >
          <div className="space-y-1">
            <h2 className="text-xl sm:text-[26px] font-bold tracking-tight">
              Siap Melaporkan Kerusakan Fasilitas Umum?
            </h2>
            <p className="text-sm sm:text-base text-white/85">
              Masuk atau daftar akun warga untuk mengirim laporan dengan bukti
              kamera lokasi dan memantau progresnya.
            </p>
          </div>
          <Link
            href="/masuk"
            className="inline-flex h-11 shrink-0 items-center justify-center rounded-control bg-oranye px-5 text-sm sm:text-[15px] font-semibold text-white transition-colors hover:bg-oranye-strong"
          >
            Masuk / Daftar
          </Link>
        </section>
      </div>
    </>
  );
}
