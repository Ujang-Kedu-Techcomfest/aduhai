import Link from "next/link";
import { ArrowRight, Camera, CheckCircle2, ClipboardCheck, MapPin, Star, Wrench } from "lucide-react";
import { TAHAP_WARGA } from "@/lib/tahap-warga";
import { Muncul } from "@/components/gerak";
import { Suspense } from "react";
import { HeroSemarang3d } from "./hero-semarang-3d";

export interface HeroBerandaProps {
  mode?: "warga" | "publik";
}

/** Penjelasan singkat tiap tahap jalur penanganan (sumber: alur di GAMBARAN.md §3). */
const KETERANGAN_TAHAP: Record<(typeof TAHAP_WARGA)[number], string> = {
  Dilaporkan: "Foto kerusakan, GPS & waktu tercatat otomatis.",
  Diverifikasi: "Admin kota memeriksa lalu meneruskan ke dinas.",
  "Ditangani dinas": "Petugas ditugaskan, target waktu berjalan.",
  Selesai: "Bukti foto dari lokasi diperiksa sistem & AI.",
  "Dinilai warga": "Pelapor menilai. Belum beres? Laporkan lagi.",
};

const IKON_TAHAP = [Camera, ClipboardCheck, Wrench, CheckCircle2, Star];

export function HeroBeranda({ mode = "warga" }: HeroBerandaProps) {
  const publik = mode === "publik";

  return (
    <section className="relative isolate -mb-px overflow-hidden bg-[#0F2C59] text-fg-inverse">
      {/* Latar: gradasi navy ke biru, kisi peta samar, dan cahaya beranimasi */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-20"
        style={{
          backgroundImage:
            "radial-gradient(120% 80% at 85% 10%, #3D6BD6 0%, transparent 55%), radial-gradient(90% 70% at 0% 100%, #1A4A9E 0%, transparent 60%), linear-gradient(180deg, #143B78 0%, #0F2C59 100%)",
        }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 opacity-60"
        style={{
          backgroundImage:
            "linear-gradient(rgb(255 255 255 / 0.05) 1px, transparent 1px), linear-gradient(90deg, rgb(255 255 255 / 0.05) 1px, transparent 1px)",
          backgroundSize: "44px 44px",
          maskImage: "radial-gradient(ellipse 80% 70% at 60% 40%, black, transparent)",
          WebkitMaskImage: "radial-gradient(ellipse 80% 70% at 60% 40%, black, transparent)",
        }}
      />

      {/* Semarang 3D selebar hero: medan & gedung timbul, aduan nyata sebagai pin lokasi berwarna status */}
      <div className="absolute inset-0 -z-10">
        <Suspense fallback={null}>
          <HeroSemarang3d />
        </Suspense>
      </div>

      {/* Lengkung bawah menyambung ke seksi berikutnya */}
      <svg
        aria-hidden="true"
        className="absolute inset-x-0 -bottom-px -z-10 h-14 w-full text-page sm:h-20"
        viewBox="0 0 1440 96"
        preserveAspectRatio="none"
        fill="currentColor"
      >
        <path d="M0 64C240 96 480 24 760 40C1040 56 1240 88 1440 56V96H0Z" />
      </svg>

      <div className="wadah grid items-center gap-8 pb-10 pt-12 lg:grid-cols-12 lg:gap-10 lg:pt-16">
        <div className="lg:col-span-6">
          <Muncul segera>
            <p className="text-[13px] font-semibold uppercase tracking-[0.12em] text-[#93C5FD]">Kota Semarang</p>
          </Muncul>
          <Muncul segera tunda={0.06}>
            <h1 className="mt-5 max-w-2xl text-balance text-[34px] font-bold leading-[1.08] tracking-tight sm:text-[44px] xl:text-[54px]">
              {publik ? "Pantau perbaikan " : "Lapor kerusakan, "}
              <span className="text-[#BFDBFE]">
                {publik ? "infrastruktur kota" : "pastikan perbaikannya tuntas"}
              </span>
              {publik ? ", dari laporan sampai tuntas." : "."}
            </h1>
          </Muncul>
          <Muncul segera tunda={0.12}>
            <p className="mt-5 max-w-xl text-pretty text-[16px] leading-relaxed text-white/75 sm:text-[17px]">
              Setiap aduan jalan, drainase, lampu jalan, dan fasilitas umum lain dicatat dari laporan warga sampai ada bukti
              perbaikan dari lokasi. Dinas tidak bisa menutup aduan tanpa bukti itu.
            </p>
          </Muncul>

          <Muncul segera tunda={0.18}>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href={publik ? "/masuk" : "/warga/lapor"}
                className="group inline-flex h-12 items-center gap-2 rounded-control bg-oranye px-6 text-[15px] font-semibold text-white transition-[background-color,transform] duration-[var(--duration-cepat)] hover:bg-oranye-strong active:scale-[0.97]"
              >
                {publik ? "Masuk untuk melapor" : "Buat laporan"}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
              <Link
                href={publik ? "/peta" : "/warga/semua-laporan"}
                className="inline-flex h-12 items-center gap-2 rounded-control border border-white/25 bg-white/5 px-6 text-[15px] font-semibold text-white backdrop-blur transition-colors duration-[var(--duration-cepat)] hover:bg-white/15"
              >
                <MapPin className="h-4 w-4" aria-hidden="true" />
                {publik ? "Jelajahi peta aduan" : "Lihat aduan di sekitar"}
              </Link>
            </div>
          </Muncul>
        </div>

        {/* Ruang kosong kanan: Semarang 3D tampil sebagai latar penuh di belakang */}
        <div className="hidden h-[440px] lg:col-span-6 lg:block" />
      </div>

      {/* Jalur penanganan: 5 kartu kaca bening (putih tipis + blur kecil + kilau tepi atas) agar terpisah
          dari latar navy tetapi peta tetap terlihat di baliknya. Blur dijaga kecil supaya ringan di atas peta 3D. */}
      <div className="wadah pb-24 sm:pb-28">
        <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {TAHAP_WARGA.map((tahap, i) => {
            const Ikon = IKON_TAHAP[i];
            return (
              <Muncul
                as="li"
                segera
                tunda={0.3 + i * 0.08}
                key={tahap}
                className="group relative overflow-hidden rounded-card border border-white/15 bg-[#0F2C59]/40 p-4 shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_12px_32px_-16px_rgb(0_0_0/0.5)] backdrop-blur-sm transition-[transform,background-color,border-color] duration-300 ease-[var(--ease-out)] hover:-translate-y-1 hover:border-white/30 hover:bg-[#0F2C59]/55"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-white/10 text-[#BFDBFE] ring-1 ring-inset ring-white/20 transition-colors duration-300 group-hover:bg-white/15 group-hover:text-white">
                    <Ikon className="h-[18px] w-[18px]" strokeWidth={2.2} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-white/60">Langkah {i + 1}</p>
                    <p className="text-[15px] font-semibold leading-tight">{tahap}</p>
                  </div>
                </div>
                <p className="mt-2.5 text-[13px] leading-relaxed text-white/75">{KETERANGAN_TAHAP[tahap]}</p>
              </Muncul>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
