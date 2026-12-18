import Link from "next/link";
import { ChevronRight, ImageOff } from "lucide-react";
import { cn } from "@/lib/cn";

export type ItemPendukung = {
  kunci: string;
  judul: string;
  /** Waktu, jarak, dan sejenisnya; digabung dengan "·". */
  meta: string[];
  deskripsi: string | null;
  fotoUrl: string | null;
  milikSaya?: boolean;
  /** Halaman laporan ini; tanpa ini barisnya hanya teks (aduan ditolak tidak punya halaman pendukung). */
  href?: string;
};

const KELAS_BARIS = "flex w-full items-center gap-3.5 rounded-card border border-border bg-card p-3 text-left";

/** Daftar laporan yang digabung ke satu aduan; tiap baris menuju halaman laporannya sendiri. */
export function DaftarPendukung({ item }: { item: ItemPendukung[] }) {
  return (
    <ul className="space-y-2.5">
      {item.map((x) => {
        const isi = (
          <>
            <span className="flex h-16 w-[88px] shrink-0 items-center justify-center overflow-hidden rounded-control border border-border bg-subtle text-fg-muted">
              {x.fotoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={x.fotoUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                <ImageOff className="h-5 w-5 opacity-70" strokeWidth={1.75} aria-hidden="true" />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] font-semibold tabular-nums text-fg">
                {x.judul}
                {x.milikSaya && (
                  <span className="rounded-full bg-selection-bg px-2 py-0.5 text-[11.5px] font-semibold text-brand">
                    Laporan Anda
                  </span>
                )}
              </span>
              <span className="mt-0.5 block text-[12.5px] tabular-nums text-fg-muted">{x.meta.join(" · ")}</span>
              {x.deskripsi && <span className="mt-0.5 block truncate text-[13px] text-fg-muted-strong">{x.deskripsi}</span>}
            </span>
          </>
        );
        return (
          <li key={x.kunci}>
            {x.href ? (
              <Link
                href={x.href}
                className={cn(
                  KELAS_BARIS,
                  "group transition-colors hover:border-selection-border hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
                )}
              >
                {isi}
                <ChevronRight
                  className="h-4 w-4 shrink-0 text-fg-muted transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-brand"
                  aria-hidden="true"
                />
              </Link>
            ) : (
              <div className={KELAS_BARIS}>{isi}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
