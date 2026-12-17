import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Penanda aduan hasil laporan ulang ("belum beres") dari aduan yang sudah pernah selesai.
 * Sama di semua peran; `href` opsional untuk membuka aduan asal.
 */
export function BadgeLaporanUlang({ kodeAsal, href, className }: { kodeAsal: string; href?: string; className?: string }) {
  const kelas = cn(
    "inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-attention-border bg-attention-bg px-2.5 text-[12.5px] font-semibold text-attention-fg",
    href && "transition-colors hover:brightness-95",
    className,
  );
  const isi = (
    <>
      <RotateCcw className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
      Dilaporkan ulang · dari {kodeAsal}
    </>
  );
  return href ? (
    <Link href={href} className={kelas} title={`Buka aduan asal ${kodeAsal}`}>
      {isi}
    </Link>
  ) : (
    <span className={kelas} title="Laporan ulang dari aduan yang sudah pernah selesai">
      {isi}
    </span>
  );
}

/** Versi ringkas untuk kartu daftar (semua peran): ukuran sama dengan chip "N pelapor". */
export function ChipLaporanUlang({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full bg-attention-bg px-1.5 py-px text-[11px] font-medium text-attention-fg",
        className,
      )}
      title="Laporan ulang dari aduan yang sudah pernah selesai"
    >
      <RotateCcw className="h-3 w-3" strokeWidth={2.25} aria-hidden="true" />
      Dilaporkan ulang
    </span>
  );
}
