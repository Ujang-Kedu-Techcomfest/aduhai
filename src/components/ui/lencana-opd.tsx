import { cn } from "@/lib/cn";

const GRADASI_OPD: Record<string, string> = {
  DPU: "from-opd-dpu-from to-opd-dpu-to",
  HUB: "from-opd-hub-from to-opd-hub-to",
  DISHUB: "from-opd-hub-from to-opd-hub-to",
  DLH: "from-opd-dlh-from to-opd-dlh-to",
  PKM: "from-opd-pkm-from to-opd-pkm-to",
  DISPERKIM: "from-opd-pkm-from to-opd-pkm-to",
  TRU: "from-opd-tru-from to-opd-tru-to",
  DISTARU: "from-opd-tru-from to-opd-tru-to",
  BPBD: "from-opd-bpbd-from to-opd-bpbd-to",
};

/**
 * Lencana singkatan OPD berbentuk lingkaran bergradasi tegas (DESIGN.md).
 * Di atas latar navy, aktifkan `onDark` agar muncul cincin putih 2px.
 */
export function LencanaOpd({
  singkatan,
  ukuran = "md",
  onDark = false,
  className,
}: {
  singkatan: string;
  ukuran?: "sm" | "md" | "lg";
  onDark?: boolean;
  className?: string;
}) {
  const kode = singkatan.trim().toUpperCase();
  const label = kode === "DISHUB" ? "HUB" : kode.slice(0, 4);
  const gradasi = GRADASI_OPD[kode] ?? "from-opd-dpu-from to-opd-dpu-to";

  const sizeClasses =
    ukuran === "sm"
      ? "h-7 w-7 text-[10px]"
      : ukuran === "lg"
        ? "h-10 w-10 text-[12px]"
        : "h-8 w-8 text-[11px]";

  return (
    <span
      role="img"
      aria-label={`Lencana ${kode}`}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br font-bold tracking-tight text-fg-inverse select-none",
        gradasi,
        sizeClasses,
        onDark && "ring-2 ring-white",
        className,
      )}
    >
      {label}
    </span>
  );
}

/** Avatar inisial untuk warga/admin/petugas (lingkaran indigo muda, teks navy). */
export function AvatarInisial({
  nama,
  ukuran = "md",
  className,
}: {
  nama: string;
  ukuran?: "sm" | "md" | "lg";
  className?: string;
}) {
  const bagian = nama.trim().split(/\s+/).filter(Boolean);
  const inisial =
    bagian.length >= 2
      ? `${bagian[0][0]}${bagian[1][0]}`.toUpperCase()
      : (bagian[0]?.slice(0, 2).toUpperCase() ?? "AD");

  const sizeClasses =
    ukuran === "sm"
      ? "h-7 w-7 text-[11px]"
      : ukuran === "lg"
        ? "h-10 w-10 text-[14px]"
        : "h-8 w-8 text-[12px]";

  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-status-info-bg font-semibold text-brand select-none",
        sizeClasses,
        className,
      )}
    >
      {inisial}
    </span>
  );
}
