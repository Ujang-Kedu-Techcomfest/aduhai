import { Camera } from "lucide-react";
import { cn } from "@/lib/cn";

/** Thumbnail foto laporan; selama foto belum ada, tampil kotak abu dengan ikon kamera (siap diisi foto). */
const UKURAN = { kecil: "h-10 w-10", sedang: "h-14 w-14", besar: "h-16 w-16" } as const;

export function Thumbnail({ url, ukuran = "besar" }: { url: string | null; ukuran?: keyof typeof UKURAN }) {
  return (
    <span className={cn("flex shrink-0 items-center justify-center overflow-hidden rounded-control bg-subtle text-fg-muted ring-1 ring-inset ring-border", UKURAN[ukuran])}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-[var(--duration-lambat)] group-hover:scale-105" />
      ) : (
        <Camera className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
      )}
    </span>
  );
}
