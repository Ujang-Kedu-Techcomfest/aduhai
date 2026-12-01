import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Muncul } from "@/components/gerak";

/** Ajakan masuk/daftar untuk tamu, sebelum footer. */
export function AjakanMasuk() {
  return (
    <section className="bg-page pb-16 sm:pb-20">
      <div className="wadah">
        <Muncul>
          <div className="relative isolate overflow-hidden rounded-large bg-brand px-6 py-10 text-fg-inverse sm:px-10 sm:py-12 lg:px-14">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
              <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-oranye/40 blur-3xl" />
              <div className="absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-[#4277C4]/40 blur-3xl" />
            </div>
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-xl">
                <h2 className="text-balance text-[24px] font-bold tracking-tight sm:text-[30px]">
                  Ada kerusakan infrastruktur di sekitarmu?
                </h2>
                <p className="mt-2 text-[15px] text-white/75">
                  Daftar dengan NIK dan nomor HP, lalu laporkan dalam hitungan menit. Pantau sampai perbaikannya
                  terbukti tuntas.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/daftar"
                  className="group inline-flex h-11 items-center gap-2 rounded-control bg-oranye px-5 text-[14px] font-semibold text-white transition-[background-color,transform] duration-[var(--duration-cepat)] hover:bg-oranye-strong active:scale-[0.97]"
                >
                  Daftar sekarang
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-[var(--duration-sedang)] group-hover:translate-x-0.5"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                </Link>
                <Link
                  href="/masuk"
                  className="inline-flex h-11 items-center rounded-control border border-white/30 px-5 text-[14px] font-semibold text-white transition-colors duration-[var(--duration-cepat)] hover:bg-white/10"
                >
                  Sudah punya akun? Masuk
                </Link>
              </div>
            </div>
          </div>
        </Muncul>
      </div>
    </section>
  );
}
