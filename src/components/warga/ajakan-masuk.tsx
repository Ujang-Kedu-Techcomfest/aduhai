import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { Muncul } from "@/components/gerak/muncul";

/** Fakta layanan (bukan statistik): apa yang didapat warga setelah mendaftar. */
const POIN = [
  "Gratis untuk warga Semarang",
  "Bukti foto wajib sebelum selesai",
  "Status bisa dipantau kapan saja",
  "Laporan serupa digabung otomatis",
];

/** Ajakan daftar/masuk untuk tamu, sebelum footer. */
export function AjakanMasuk() {
  return (
    <section className="bg-page py-14 sm:py-20">
      <div className="wadah">
        <Muncul className="relative isolate overflow-hidden rounded-large bg-brand px-6 py-10 text-fg-inverse sm:px-10 sm:py-12 lg:px-14">
          {/* Tekstur garis jalan samar di sisi kanan */}
          <svg
            aria-hidden="true"
            viewBox="0 0 520 300"
            preserveAspectRatio="xMaxYMid slice"
            className="pointer-events-none absolute inset-y-0 right-0 -z-10 h-full w-full opacity-60 sm:w-[70%] sm:opacity-90 [mask-image:linear-gradient(to_left,black_35%,transparent)]"
          >
            <g fill="none" stroke="rgb(255 255 255 / 0.09)" strokeLinecap="round">
              <path d="M-20 230 C 90 210, 160 120, 260 130 S 430 60, 560 40" strokeWidth="10" />
              <path d="M-20 230 C 90 210, 160 120, 260 130 S 430 60, 560 40" stroke="rgb(255 255 255 / 0.05)" strokeWidth="22" />
              <path d="M120 -10 C 150 80, 210 170, 200 320" strokeWidth="6" />
              <path d="M330 -10 C 320 90, 380 170, 470 320" strokeWidth="6" />
              <path d="M200 205 C 280 200, 380 230, 560 210" strokeWidth="4" />
              <path d="M40 90 C 140 70, 250 60, 330 30" strokeWidth="3" />
              <path d="M420 130 C 460 170, 500 180, 560 175" strokeWidth="3" />
              <path d="M250 260 C 300 250, 330 280, 360 320" strokeWidth="3" />
            </g>
          </svg>

          <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <h2 className="text-balance text-[24px] font-bold leading-tight tracking-tight sm:text-[30px]">
                Ada kerusakan fasilitas umum di sekitarmu?
              </h2>
              <p className="mt-2.5 max-w-xl text-[15px] leading-relaxed text-white/80">
                Daftar dengan NIK dan nomor HP untuk mengirim laporan dan memantaunya sampai selesai.
              </p>
              <ul className="mt-5 grid grid-cols-2 gap-x-4 gap-y-2.5 sm:gap-x-8">
                {POIN.map((p) => (
                  <li key={p} className="flex items-start gap-2 text-[13px] font-medium leading-snug text-white/90 sm:items-center sm:text-[14px]">
                    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white/15 ring-1 ring-white/25">
                      <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
                    </span>
                    {p}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex gap-3 lg:shrink-0">
              <Link
                href="/daftar"
                className="group inline-flex h-12 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-control bg-oranye px-4 sm:flex-none sm:px-6 text-[15px] font-semibold text-white shadow-[0_10px_24px_-10px_rgb(234_88_12/0.7)] transition-[background-color,transform] duration-[var(--duration-cepat)] hover:bg-oranye-strong active:scale-[0.97]"
              >
                Daftar akun warga
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
              <Link
                href="/masuk"
                className="inline-flex h-12 flex-1 items-center justify-center whitespace-nowrap rounded-control border border-white/35 bg-white/[0.04] px-4 sm:flex-none sm:px-6 text-[15px] font-semibold text-white transition-[background-color,border-color,transform] duration-[var(--duration-cepat)] hover:border-white/70 hover:bg-white/10 active:scale-[0.97]"
              >
                <span className="sm:hidden">Masuk</span>
                <span className="hidden sm:inline">Sudah punya akun? Masuk</span>
              </Link>
            </div>
          </div>
        </Muncul>
      </div>
    </section>
  );
}
