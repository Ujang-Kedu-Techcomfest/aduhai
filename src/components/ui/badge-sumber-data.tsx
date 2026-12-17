import { ClipboardList, Sparkles } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Sumber isian laporan: hasil analisis AI (ada penilaian `relevan`) atau diisi manual oleh pelapor
 * (`sumber: "pelapor"`, atau AI tidak berjalan). Aman dipakai di Server & Client Component.
 */
export function dianalisisAi(hasilAi: unknown): boolean {
  return !!hasilAi && typeof hasilAi === "object" && typeof (hasilAi as { relevan?: unknown }).relevan === "boolean";
}

/** Badge sumber data di bagian "Rincian laporan", sama di semua peran. */
export function BadgeSumberData({ dariAi, className }: { dariAi: boolean; className?: string }) {
  const Ikon = dariAi ? Sparkles : ClipboardList;
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2 text-[12px] font-semibold",
        dariAi ? "border-brand/20 bg-selection-bg text-brand" : "border-border bg-subtle text-fg-muted-strong",
        className,
      )}
      title={dariAi ? "Kategori, jenis, dan keparahan diisi dari analisis AI atas foto" : "Diisi pelapor tanpa analisis AI"}
    >
      <Ikon className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
      {dariAi ? "Dianalisis AI" : "Diisi pelapor"}
    </span>
  );
}
