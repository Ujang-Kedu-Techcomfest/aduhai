import * as React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { KartuAduan, type KartuAduanProps } from "./kartu-aduan";

export interface DaftarAduanTerbaruProps {
  daftarAduan?: KartuAduanProps[];
  mode?: "warga" | "publik";
}

/** Data contoh bawaan persis sesuai spesifikasi desain YAML */
const CONTOH_ADUAN_TERBARU: KartuAduanProps[] = [
  {
    id: "1",
    kode: "ADH-000001",
    kategori: "Pohon Tumbang",
    status: "menunggu_verifikasi",
    tanggal: "17 Okt 2026, 12.55",
    deskripsi:
      "Pohon tumbang di daerah Jl. Kali Pancur Raya No. 19 akibat hujan deras menghalangi jalan.",
    lokasi: "Jl. Kali Pancur Raya No. 19",
  },
  {
    id: "2",
    kode: "ADH-000002",
    kategori: "Jalan Berlubang",
    status: "didisposisikan",
    tanggal: "17 Okt 2026, 12.55",
    deskripsi:
      "Jalan berlubang parah dan tidak rata daerah kedungmundu, depan UNIMUS sangat membahayakan pengendara.",
    lokasi: "Jl. Kedungmundu Raya, Tembalang",
  },
  {
    id: "3",
    kode: "ADH-000003",
    kategori: "Jalan Berlubang",
    status: "dikerjakan",
    tanggal: "17 Okt 2026, 12.55",
    deskripsi:
      "Jalan berlubang parah dan tidak rata daerah kedungmundu, depan UNIMUS sedang ditangani petugas.",
    lokasi: "Jl. Kedungmundu Raya, Tembalang",
  },
  {
    id: "4",
    kode: "ADH-000004",
    kategori: "Trotoar Rusak",
    status: "menunggu_cek_bukti",
    tanggal: "17 Okt 2026, 12.55",
    deskripsi:
      "Trotoar rusak parah dan membahayakan pejalan kaki di depan area pertokoan jalan utama.",
    lokasi: "Jl. Pandanaran, Semarang Selatan",
  },
  {
    id: "5",
    kode: "ADH-000005",
    kategori: "Kerusakan Jalan",
    status: "selesai",
    tanggal: "17 Okt 2026, 12.55",
    deskripsi:
      "Jalan berlubang parah dan tidak rata daerah kedungmundu telah selesai diperbaiki dan siap dinilai.",
    lokasi: "Jl. Kedungmundu Raya, Tembalang",
  },
];

/**
 * Komponen Seksi "Pengaduan Terbaru":
 * - Background warm cream/peach (#F0E4D7) sesuai desain referensi
 * - Potongan bawah rata (tanpa wave divider) agar ada penegasan beda dengan seksi Cara Kerja
 */
export function DaftarAduanTerbaru({
  daftarAduan = CONTOH_ADUAN_TERBARU,
  mode = "warga",
}: DaftarAduanTerbaruProps) {
  const list = daftarAduan.length > 0 ? daftarAduan : CONTOH_ADUAN_TERBARU;

  return (
    <section className="pt-6 pb-10 bg-[radial-gradient(ellipse_at_center,_#FFFFFF_0%,_#BDD7FF_100%)]">

      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6">
        {/* Header Seksi */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
          <div className="max-w-xl">
            <h2 className="text-xl sm:text-2xl lg:text-[26px] font-bold tracking-tight text-[#1E293B] leading-tight">
              Pengaduan Terbaru
            </h2>
            <p className="mt-0.5 text-xs sm:text-sm font-normal text-[#1E293B]/75">
              Laporan terkini dari masyarakat sekitar mengenai kondisi fasilitas umum dan progres perbaikannya.
            </p>
          </div>

          <Link
            href={mode === "publik" ? "/peta" : "/warga/laporanku"}
            className="inline-flex items-center gap-1.5 shrink-0 self-start rounded-md bg-white/10 backdrop-blur-md px-3 py-1.5 text-sm font-medium text-[#0F2C59] whitespace-nowrap transition-colors hover:bg-white/20 sm:mt-1"
          >
            <span>Lihat Semua Laporan</span>
            <ArrowRight className="h-3.5 w-3.5 text-[#1E293B]" aria-hidden="true" />
          </Link>
        </div>

        {/* List Kartu Aduan */}
        <div className="mt-4">
          <div className="flex gap-5 overflow-x-auto pb-4 pt-1 scrollbar-thin scrollbar-thumb-slate-400/40 scrollbar-track-transparent">
            {list.map((aduan, idx) => (
              <KartuAduan key={aduan.id ?? idx} {...aduan} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
