import Link from "next/link";
import { TAHAP_WARGA } from "@/lib/tahap-warga";
import { Muncul } from "@/components/gerak";

export interface HeroBerandaProps {
  mode?: "warga" | "publik";
}

/** Penjelasan singkat tiap tahap jalur penanganan (sumber: alur di GAMBARAN.md §3). */
const KETERANGAN_TAHAP: Record<(typeof TAHAP_WARGA)[number], string> = {
  Dilaporkan: "Warga memotret kerusakan. Lokasi GPS dan waktu tercatat otomatis.",
  Diverifikasi: "Admin kota memeriksa laporan lalu meneruskannya ke dinas terkait.",
  "Ditangani dinas": "Dinas menugaskan petugas lapangan dan target waktu mulai berjalan.",
  Selesai: "Petugas memotret bukti di lokasi. Sistem dan AI memeriksanya dulu.",
  "Dinilai warga": "Pelapor menilai hasilnya. Belum beres? Laporkan lagi.",
};

export function HeroBeranda({ mode = "warga" }: HeroBerandaProps) {
  const publik = mode === "publik";

  return (
    <section className="relative isolate -mb-px overflow-hidden bg-brand text-fg-inverse">
      {/* Lengkung bawah: motif dari desain Figma tim, menyambung ke seksi berikutnya */}
      <svg
        aria-hidden="true"
        className="absolute inset-x-0 -bottom-px -z-10 h-14 w-full text-page sm:h-20"
        viewBox="0 0 1440 96"
        preserveAspectRatio="none"
        fill="currentColor"
      >
        <path d="M0 64C240 96 480 24 760 40C1040 56 1240 88 1440 56V96H0Z" />
      </svg>

      <div className="wadah grid items-center gap-10 pb-24 pt-12 sm:pb-28 lg:grid-cols-12 lg:gap-16 lg:pt-16">
        <div className="lg:col-span-7">
          <Muncul segera>
          <h1 className="max-w-2xl text-balance text-[32px] font-bold leading-[1.12] tracking-tight sm:text-[42px] xl:text-[50px]">
            {publik
              ? "Pantau perbaikan infrastruktur Kota Semarang"
              : "Lapor kerusakan, pastikan perbaikannya tuntas"}
          </h1>
          </Muncul>
          <Muncul segera tunda={0.08}>
          <p className="mt-5 max-w-xl text-pretty text-[16px] leading-relaxed text-white/80 sm:text-[17px]">
            Setiap aduan jalan, drainase, lampu jalan, dan fasilitas umum lain dicatat dari laporan warga
            sampai ada bukti perbaikan dari lokasi. Dinas tidak bisa menutup aduan tanpa bukti itu.
          </p>
          </Muncul>

          <Muncul segera tunda={0.16}>
          <div className="mt-8 flex flex-wrap gap-3">
            {publik && (
              <Link
                href="/masuk"
                className="inline-flex h-11 items-center rounded-control bg-oranye px-5 text-[15px] font-semibold text-white transition-[background-color,transform] duration-[var(--duration-cepat)] hover:bg-oranye-strong active:scale-[0.97]"
              >
                Masuk untuk melapor
              </Link>
            )}
            <Link
              href="#aduan-terbaru"
              className="inline-flex h-11 items-center rounded-control border border-white/40 px-5 text-[15px] font-semibold text-white transition-colors duration-[var(--duration-cepat)] hover:bg-white/10"
            >
              Lihat aduan terbaru
            </Link>
          </div>
          </Muncul>
          {!publik && (
            <p className="mt-3 text-[13px] text-white/70">Formulir lapor sedang disiapkan.</p>
          )}
        </div>

        {/* Jalur penanganan: motif identitas, dipakai ulang sebagai penanda tahap di kartu aduan */}
        <Muncul segera tunda={0.2} className="lg:col-span-5">
          <div className="rounded-large bg-card p-6 text-fg sm:p-7">
            <h2 className="text-[16px] font-semibold">Jalur penanganan aduan</h2>
            <ol className="mt-5">
              {TAHAP_WARGA.map((tahap, i) => (
                <Muncul as="li" segera tunda={0.45 + i * 0.12} key={tahap} className="relative flex gap-4 pb-5 last:pb-0">
                  {i < TAHAP_WARGA.length - 1 && (
                    <span aria-hidden="true" className="absolute left-[13px] top-7 h-[calc(100%-24px)] w-0.5 bg-border" />
                  )}
                  <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand text-[13px] font-bold text-fg-inverse">
                    {i + 1}
                  </span>
                  <div className="pt-0.5">
                    <p className="text-[15px] font-semibold">{tahap}</p>
                    <p className="mt-0.5 text-[13.5px] leading-relaxed text-fg-muted-strong">
                      {KETERANGAN_TAHAP[tahap]}
                    </p>
                  </div>
                </Muncul>
              ))}
            </ol>
          </div>
        </Muncul>
      </div>
    </section>
  );
}
