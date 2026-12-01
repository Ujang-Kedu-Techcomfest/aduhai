import Link from "next/link";
import {
  ArrowUpRight,
  Bus,
  CalendarDays,
  Construction,
  Droplets,
  Footprints,
  Lightbulb,
  MapPin,
  Signpost,
  TreePine,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { StatusAduan } from "@/domain/status";
import { StatusBadge } from "@/components/ui";
import { cn } from "@/lib/cn";

export interface KartuAduanProps {
  kode: string;
  kategori: string;
  status: StatusAduan;
  dibuatPada: Date;
  alamat: string | null;
  href: string;
  className?: string;
}

const FORMAT_TANGGAL = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Jakarta",
});

/** Ikon & warna latar per kategori (pengganti foto sampai foto publik buram tersedia). */
function gayaKategori(kategori: string): { ikon: LucideIcon; latar: string; warnaIkon: string } {
  const k = kategori.toLowerCase();
  if (k.includes("pohon") || k.includes("taman"))
    return { ikon: TreePine, latar: "from-[#DCFCE7] to-[#F0FDF4]", warnaIkon: "text-[#15803D]" };
  if (k.includes("lampu") || k.includes("penerangan"))
    return { ikon: Lightbulb, latar: "from-[#FEF3C7] to-[#FFFBEB]", warnaIkon: "text-[#A16207]" };
  if (k.includes("rambu") || k.includes("marka"))
    return { ikon: Signpost, latar: "from-[#DBEAFE] to-[#EFF6FF]", warnaIkon: "text-[#1D4ED8]" };
  if (k.includes("drainase") || k.includes("saluran"))
    return { ikon: Droplets, latar: "from-[#CFFAFE] to-[#ECFEFF]", warnaIkon: "text-[#0E7490]" };
  if (k.includes("trotoar"))
    return { ikon: Footprints, latar: "from-[#EDE9FE] to-[#F5F3FF]", warnaIkon: "text-[#6D28D9]" };
  if (k.includes("halte"))
    return { ikon: Bus, latar: "from-[#E0E7F1] to-[#F1F5F9]", warnaIkon: "text-brand" };
  if (k.includes("jalan") || k.includes("jembatan"))
    return { ikon: Construction, latar: "from-[#FFEDD5] to-[#FFF7ED]", warnaIkon: "text-oranye-strong" };
  return { ikon: Wrench, latar: "from-subtle to-page", warnaIkon: "text-fg-muted-strong" };
}

/** Kartu ringkas satu aduan publik. Seluruh kartu dapat diklik. */
export function KartuAduan({ kode, kategori, status, dibuatPada, alamat, href, className }: KartuAduanProps) {
  const { ikon: Ikon, latar, warnaIkon } = gayaKategori(kategori);

  return (
    <Link
      href={href}
      className={cn(
        "group flex h-full flex-col overflow-hidden rounded-large border border-border bg-card shadow-card",
        "transition-[transform,box-shadow,border-color] duration-[var(--duration-sedang)] ease-[var(--ease-out)]",
        "hover:-translate-y-1 hover:border-selection-border hover:shadow-[0_2px_4px_rgb(0_0_0/0.04),0_16px_32px_-12px_rgb(15_44_89/0.25)]",
        className,
      )}
    >
      <div className={cn("relative flex h-36 items-center justify-center bg-gradient-to-br", latar)}>
        <div className="absolute inset-0 bg-[radial-gradient(rgb(15_44_89/0.06)_1px,transparent_1px)] [background-size:16px_16px]" />
        <span className="relative flex h-16 w-16 items-center justify-center rounded-large bg-card/80 shadow-sm ring-1 ring-black/5 transition-transform duration-[var(--duration-lambat)] ease-[var(--ease-out)] group-hover:scale-105">
          <Ikon className={cn("h-8 w-8", warnaIkon)} strokeWidth={1.75} aria-hidden="true" />
        </span>
        <StatusBadge status={status} className="absolute left-3 top-3 shadow-sm" />
        <span className="absolute right-3 top-3 rounded-full bg-card/90 px-2.5 py-1 font-mono text-[11px] font-semibold text-fg-muted-strong">
          {kode}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <h3 className="text-[16px] font-semibold leading-snug text-fg transition-colors group-hover:text-brand">
          {kategori}
        </h3>
        <ul className="space-y-1.5 text-[13px] text-fg-muted">
          <li className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-fg-muted" strokeWidth={2} aria-hidden="true" />
            <span className="line-clamp-2">{alamat ?? "Kota Semarang"}</span>
          </li>
          <li className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 shrink-0 text-fg-muted" strokeWidth={2} aria-hidden="true" />
            <time dateTime={dibuatPada.toISOString()}>{FORMAT_TANGGAL.format(dibuatPada)} WIB</time>
          </li>
        </ul>
        <span className="mt-auto inline-flex items-center gap-1 pt-1 text-[13px] font-semibold text-brand">
          Lihat perkembangan
          <ArrowUpRight
            className="h-4 w-4 transition-transform duration-[var(--duration-sedang)] group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
            strokeWidth={2}
            aria-hidden="true"
          />
        </span>
      </div>
    </Link>
  );
}
