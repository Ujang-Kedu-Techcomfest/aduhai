import type { StatusAduan } from "@/domain/status";
import type { TingkatPrioritas } from "@/domain/prioritas";
import { cn } from "@/lib/cn";
import { Badge, StatusBadge } from "@/components/ui";

export const KONFIG_TINGKAT_PRIORITAS: Record<
  TingkatPrioritas,
  { label: string; kelas: string }
> = {
  kritis: {
    label: "Prioritas Kritis",
    kelas: "bg-prioritas-kritis-bg text-prioritas-kritis-fg",
  },
  tinggi: {
    label: "Prioritas Tinggi",
    kelas: "bg-prioritas-tinggi-bg text-prioritas-tinggi-fg",
  },
  sedang: {
    label: "Prioritas Sedang",
    kelas: "bg-prioritas-sedang-bg text-prioritas-sedang-fg",
  },
  rendah: {
    label: "Prioritas Rendah",
    kelas: "bg-prioritas-rendah-bg text-prioritas-rendah-fg",
  },
};

export function StatusBadgePublik({
  status,
  belumTerverifikasi,
}: {
  status: StatusAduan;
  belumTerverifikasi: boolean;
}) {
  if (belumTerverifikasi) {
    return <Badge tone="menunggu">Belum Terverifikasi</Badge>;
  }
  return <StatusBadge status={status} />;
}

export function BadgeTingkatPrioritas({
  tingkat,
  skor,
}: {
  tingkat: TingkatPrioritas;
  skor?: number;
}) {
  const { label, kelas } = KONFIG_TINGKAT_PRIORITAS[tingkat];
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center rounded-full px-2.5 text-[12px] font-semibold leading-none whitespace-nowrap ring-1 ring-inset ring-current/15 tabular-nums",
        kelas,
      )}
    >
      {skor !== undefined ? `${label} · ${skor}/100` : label}
    </span>
  );
}
