import { Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";

/** Indikator putar untuk proses memuat singkat. */
export function Spinner({
  ukuran = "md",
  label = "Memuat…",
  className,
}: {
  ukuran?: "sm" | "md" | "lg";
  label?: string;
  className?: string;
}) {
  const sizeClass =
    ukuran === "sm" ? "h-4 w-4" : ukuran === "lg" ? "h-7 w-7" : "h-5 w-5";

  return (
    <span
      role="status"
      aria-label={label}
      className={cn("inline-flex items-center gap-2 text-fg-muted", className)}
    >
      <Loader2
        className={cn("animate-spin text-brand", sizeClass)}
        strokeWidth={2}
        aria-hidden="true"
      />
      <span className="sr-only">{label}</span>
    </span>
  );
}

/** Placeholder tulang saat konten sedang dimuat (Suspense fallback). */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse rounded-control bg-subtle", className)}
    />
  );
}
