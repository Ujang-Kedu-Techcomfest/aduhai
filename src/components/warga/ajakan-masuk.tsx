import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Muncul } from "@/components/gerak/muncul";

/** Ajakan daftar/masuk untuk tamu, sebelum footer. */
export function AjakanMasuk() {
  return (
    <section className="bg-page py-14 sm:py-20">
      <div className="wadah">
        <Muncul className="relative isolate flex flex-col gap-6 overflow-hidden rounded-large bg-brand px-6 py-10 text-fg-inverse sm:px-10 lg:flex-row lg:items-center lg:justify-between lg:px-14">
          {/* Pola grid tipis seperti hero, memudar ke kiri */}
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10 opacity-50"
            style={{
              backgroundImage:
                "linear-gradient(rgb(255 255 255 / 0.06) 1px, transparent 1px), linear-gradient(90deg, rgb(255 255 255 / 0.06) 1px, transparent 1px)",
              backgroundSize: "32px 32px",
              maskImage: "linear-gradient(to left, black, transparent 70%)",
              WebkitMaskImage: "linear-gradient(to left, black, transparent 70%)",
            }}
          />
          <div className="max-w-xl">
            <h2 className="text-balance text-[24px] font-bold tracking-tight sm:text-[28px]">
              Ada kerusakan fasilitas umum di sekitarmu?
            </h2>
            <p className="mt-2 text-[15px] text-white/80">
              Daftar dengan NIK dan nomor HP untuk mengirim laporan dan memantaunya sampai selesai.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/daftar"
              className="group inline-flex h-11 items-center gap-2 rounded-control bg-oranye px-5 text-[15px] font-semibold text-white transition-[background-color,transform] duration-[var(--duration-cepat)] hover:bg-oranye-strong active:scale-[0.97]"
            >
              Daftar akun warga
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
            <Link
              href="/masuk"
              className="inline-flex h-11 items-center rounded-control border border-white/40 px-5 text-[15px] font-semibold text-white transition-[background-color,border-color,transform] duration-[var(--duration-cepat)] hover:border-white/70 hover:bg-white/10 active:scale-[0.97]"
            >
              Sudah punya akun? Masuk
            </Link>
          </div>
        </Muncul>
      </div>
    </section>
  );
}
