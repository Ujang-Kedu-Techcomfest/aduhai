"use client";

import * as React from "react";
import {
  CameraOff,
  ChevronRight,
  Files,
  ShieldPlus,
} from "lucide-react";
import { cn } from "@/lib/cn";

interface KartuPanduan {
  id: string;
  judul: string;
  deskripsi: string;
  ikon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}

interface ItemFaq {
  id: string;
  pertanyaan: string;
  jawaban: string;
}

const DAFTAR_KARTU_PANDUAN: KartuPanduan[] = [
  {
    id: "syarat-foto",
    judul: "Syarat Foto Laporan Valid",
    deskripsi:
      "Gunakan kamera langsung di lokasi dengan GPS aktif (format JPEG/WebP, maks. 2 MB). Foto buram, swafoto, atau objek non-fasilitas umum otomatis ditandai atau ditolak oleh AI.",
    ikon: CameraOff,
  },
  {
    id: "laporan-ganda",
    judul: "Laporan Ganda Radius 20 m",
    deskripsi:
      'Bila sudah ada aduan aktif dalam radius 20 meter pada kategori yang sama, cukup pilih "Saya juga mengalami" agar jumlah pelapor ikut menaikkan skor prioritas penanganan.',
    ikon: Files,
  },
  {
    id: "laporkan-lagi",
    judul: "Belum Beres? Laporkan Lagi",
    deskripsi:
      'Setelah aduan Selesai, Anda punya 14 hari untuk menilai hasilnya. Jika belum beres, pilih "Belum beres" untuk membuat aduan baru yang otomatis tertaut ke aduan lama agar ditangani ulang oleh dinas.',
    ikon: ShieldPlus,
  },
];

const DAFTAR_FAQ: ItemFaq[] = [
  {
    id: "tutup-tiket",
    pertanyaan: "Mengapa dinas tidak bisa menutup tiket laporan sendiri?",
    jawaban:
      "Untuk mencegah perbaikan fiktif, petugas lapangan harus mengambil foto bukti dari kamera langsung dalam jarak ≤ 30 m dengan waktu tercatat di server. Hanya sistem (setelah perbandingan AI before–after lolos) atau admin yang dapat mengubah status menjadi Selesai, lalu dikonfirmasi warga di menu Verifikasi Perbaikan.",
  },
  {
    id: "belum-beres",
    pertanyaan: "Bagaimana jika hasil perbaikan belum beres?",
    jawaban:
      "Masuk ke menu Verifikasi Perbaikan pada aduan berstatus Selesai, lalu pilih Belum beres. Sistem langsung mengarahkan Anda ke tahap pembuatan laporan ulang dengan data sebelumnya sehingga tercipta tiket baru yang tertaut ke aduan lama dan masuk ke evaluasi kinerja dinas.",
  },
  {
    id: "privasi-identitas",
    pertanyaan: "Apakah identitas saya terlihat oleh publik?",
    jawaban:
      "Tidak. Daftar aduan publik hanya menampilkan kode aduan, kategori, lokasi, status penanganan, dan jumlah pelapor tanpa identitas warga. Foto publik juga melewati pemburaman wajah serta pelat nomor, dan Anda tetap dapat memilih Kirim sebagai anonim.",
  },
];

/** Panduan pelaporan dan FAQ bersama untuk halaman `/bantuan` (publik) maupun `/warga/bantuan`. */
export function BantuanPanduan({
  judul = "Pusat Bantuan Warga",
  subjudul = "Panduan memotret kerusakan, pemeriksaan AI, penggabungan laporan ganda, dan cara menilai hasil perbaikan.",
}: {
  judul?: string;
  subjudul?: string;
}) {
  const [terbukaIds, setTerbukaIds] = React.useState<string[]>([
    DAFTAR_FAQ[0].id,
  ]);

  function toggleFaq(id: string) {
    setTerbukaIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  return (
    <div className="wadah space-y-7 py-7 sm:py-9 text-fg">
      {/* Header Judul */}
      <div className="space-y-1.5">
        <h1 className="text-[28px] sm:text-[36px] font-bold tracking-tight text-fg leading-tight">
          {judul}
        </h1>
        <p className="w-full text-sm sm:text-[17px] text-fg-muted-strong">
          {subjudul}
        </p>
      </div>

      {/* 3 Kartu Panduan Utama */}
      <section
        aria-label="Panduan utama pelaporan"
        className="grid grid-cols-1 gap-5 md:grid-cols-3"
      >
        {DAFTAR_KARTU_PANDUAN.map((kartu) => {
          const Ikon = kartu.ikon;
          return (
            <article
              key={kartu.id}
              className="flex flex-col rounded-card border border-black/15 bg-oranye p-6 text-white shadow-card"
            >
              <div className="flex justify-center pt-1 pb-5">
                <Ikon className="h-9 w-9 text-white" aria-hidden={true} />
              </div>
              <h2 className="text-lg font-semibold leading-snug text-white">
                {kartu.judul}
              </h2>
              <p className="mt-2.5 text-justify text-sm sm:text-[15px] leading-relaxed text-white/95">
                {kartu.deskripsi}
              </p>
            </article>
          );
        })}
      </section>

      {/* Pertanyaan yang Sering Diajukan (FAQ Accordion) */}
      <section
        aria-labelledby="judul-faq"
        className="rounded-large border border-border bg-card p-5 sm:p-8 shadow-card space-y-5"
      >
        <h2
          id="judul-faq"
          className="text-lg sm:text-xl font-bold text-fg"
        >
          Pertanyaan yang Sering Diajukan
        </h2>

        <div className="space-y-3">
          {DAFTAR_FAQ.map((faq) => {
            const terbuka = terbukaIds.includes(faq.id);
            const panelId = `faq-panel-${faq.id}`;
            const buttonId = `faq-btn-${faq.id}`;

            return (
              <div
                key={faq.id}
                className="overflow-hidden rounded-card border border-border bg-page transition-colors"
              >
                <button
                  id={buttonId}
                  type="button"
                  onClick={() => toggleFaq(faq.id)}
                  aria-expanded={terbuka}
                  aria-controls={panelId}
                  className="flex w-full cursor-pointer items-center gap-3 px-4 py-4 text-left transition-colors hover:bg-subtle/70 sm:px-5"
                >
                  <ChevronRight
                    className={cn(
                      "h-4 w-4 shrink-0 text-fg transition-transform duration-200",
                      terbuka && "rotate-90 text-brand",
                    )}
                    aria-hidden="true"
                  />
                  <span className="text-sm sm:text-base font-semibold text-fg">
                    {faq.pertanyaan}
                  </span>
                </button>

                {terbuka && (
                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={buttonId}
                    className="border-t border-border/60 px-4 pb-4 pt-3 pl-11 text-sm leading-relaxed text-fg-muted-strong sm:px-5 sm:pb-5 sm:pl-12 sm:text-[15px]"
                  >
                    {faq.jawaban}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
