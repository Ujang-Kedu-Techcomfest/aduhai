import Link from "next/link";
import { TandaAduhai } from "./tanda-aduhai";

/** Logo + nama di header tamu & warga (satu sumber agar ukuran, jarak, dan warna identik). */
export function BrandAduhai({ href }: { href: string }) {
  return (
    <Link href={href} className="group flex min-h-11 items-center gap-2.5 justify-self-start" aria-label="Beranda ADUHAI">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center text-brand transition-transform duration-200 group-hover:scale-105">
        <TandaAduhai className="h-[34px] w-[34px]" />
      </span>
      <span className="leading-tight">
        <span className="block text-[17px] font-bold leading-tight tracking-tight text-brand">ADUHAI</span>
        {/* Disembunyikan di 1024–1279px agar menu tidak sesak (subjudul terlipat). */}
        <span className="hidden whitespace-nowrap text-[11px] text-fg-muted sm:block lg:hidden xl:block">
          Aduan &amp; Hasil Analisis Infrastruktur
        </span>
      </span>
    </Link>
  );
}
