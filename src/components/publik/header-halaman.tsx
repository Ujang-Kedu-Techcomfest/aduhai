import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Muncul } from "@/components/gerak/muncul";

/**
 * Pita kepala halaman tamu & warga: navy brand dengan grid tipis seperti hero beranda, agar setiap menu
 * terasa satu keluarga. Isi: eyebrow, judul (h1), deskripsi, meta kecil, dan aksi di kanan.
 */
export function HeaderHalaman({
  eyebrow,
  judul,
  deskripsi,
  meta,
  aksi,
  rataAtas = false,
}: {
  eyebrow: string;
  judul: string;
  deskripsi?: React.ReactNode;
  meta?: React.ReactNode;
  aksi?: React.ReactNode;
  /** Teks kiri rata atas; dipakai bila `aksi` berupa kartu tinggi (mis. Statistik), bukan sekadar tombol. */
  rataAtas?: boolean;
}) {
  return (
    <header className="relative isolate overflow-hidden bg-[#0F2C59] text-white">
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(80% 120% at 90% 0%, #3D6BD6 0%, transparent 55%), linear-gradient(180deg, #143B78 0%, #0F2C59 100%)",
        }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 opacity-60"
        style={{
          backgroundImage:
            "linear-gradient(rgb(255 255 255 / 0.05) 1px, transparent 1px), linear-gradient(90deg, rgb(255 255 255 / 0.05) 1px, transparent 1px)",
          backgroundSize: "40px 40px",
          maskImage: "linear-gradient(to left, black, transparent 75%)",
          WebkitMaskImage: "linear-gradient(to left, black, transparent 75%)",
        }}
      />
      <div
        className={`wadah flex flex-col gap-6 py-10 sm:py-12 lg:flex-row lg:justify-between ${rataAtas ? "lg:items-start" : "lg:items-end"}`}
      >
        <Muncul segera className="max-w-2xl">
          <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-[#BFDBFE]">{eyebrow}</p>
          <h1 className="mt-2 text-balance text-[28px] font-bold leading-tight tracking-tight sm:text-[36px]">{judul}</h1>
          {deskripsi && <p className="mt-3 text-[15px] leading-relaxed text-white/75 sm:text-[16px]">{deskripsi}</p>}
          {meta && <p className="mt-4 text-[13px] font-medium tabular-nums text-white/60">{meta}</p>}
        </Muncul>
        {aksi && (
          <Muncul segera tunda={0.1} className="flex shrink-0 flex-wrap gap-2.5">
            {aksi}
          </Muncul>
        )}
      </div>
    </header>
  );
}

/**
 * Latar pita kepala yang sama dengan `HeaderHalaman`, untuk halaman yang menyusun isi kepalanya sendiri
 * (judul, deskripsi, tombol aksi interaktif). Isi diletakkan di dalam `.wadah`.
 */
export function PitaKepala({ children }: { children: React.ReactNode }) {
  return (
    <header className="relative isolate overflow-hidden bg-[#0F2C59] text-white">
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(80% 120% at 90% 0%, #3D6BD6 0%, transparent 55%), linear-gradient(180deg, #143B78 0%, #0F2C59 100%)",
        }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 opacity-60"
        style={{
          backgroundImage:
            "linear-gradient(rgb(255 255 255 / 0.05) 1px, transparent 1px), linear-gradient(90deg, rgb(255 255 255 / 0.05) 1px, transparent 1px)",
          backgroundSize: "40px 40px",
          maskImage: "linear-gradient(to left, black, transparent 75%)",
          WebkitMaskImage: "linear-gradient(to left, black, transparent 75%)",
        }}
      />
      <div className="pita-muncul wadah flex flex-col gap-6 py-10 sm:py-12 lg:flex-row lg:items-end lg:justify-between">{children}</div>
    </header>
  );
}

/** Tombol untuk pita HeaderHalaman: `utama` oranye, `garis` outline putih. */
export function TombolHeader({
  href,
  children,
  varian = "utama",
}: {
  href: string;
  children: React.ReactNode;
  varian?: "utama" | "garis";
}) {
  return (
    <Link
      href={href}
      className={
        varian === "utama"
          ? "group inline-flex h-11 items-center gap-2 rounded-control bg-oranye px-5 text-[14.5px] font-semibold text-white transition-[background-color,transform] duration-200 hover:bg-oranye-strong active:scale-[0.97]"
          : "group inline-flex h-11 items-center gap-2 rounded-control border border-white/30 px-5 text-[14.5px] font-semibold text-white transition-[background-color,border-color,transform] duration-200 hover:border-white/60 hover:bg-white/10 active:scale-[0.97]"
      }
    >
      {children}
      {varian === "utama" && (
        <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
      )}
    </Link>
  );
}
