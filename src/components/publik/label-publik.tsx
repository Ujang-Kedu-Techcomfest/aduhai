import {
  Bus,
  Construction,
  Droplets,
  Footprints,
  LampFloor,
  ShieldAlert,
  Sparkles,
  Trees,
} from "lucide-react";
import { IKON_STATUS } from "@/components/ui/ikon-status";
import type { StatusAduan } from "@/domain/status";
import type { TingkatPrioritas } from "@/domain/prioritas";
import { cn } from "@/lib/cn";
import { Badge, StatusBadge } from "@/components/ui";

export function IkonKategoriPublik({
  kategori,
  className = "h-4 w-4",
}: {
  kategori: string;
  className?: string;
}) {
  const k = kategori.toLowerCase();
  if (k.includes("drainase") || k.includes("saluran")) {
    return <Droplets className={className} aria-hidden="true" />;
  }
  if (k.includes("trotoar")) {
    return <Footprints className={className} aria-hidden="true" />;
  }
  if (k.includes("lampu") || k.includes("penerangan")) {
    return <LampFloor className={className} aria-hidden="true" />;
  }
  if (k.includes("rambu") || k.includes("marka")) {
    return <ShieldAlert className={className} aria-hidden="true" />;
  }
  if (k.includes("pohon")) {
    return <Trees className={className} aria-hidden="true" />;
  }
  if (k.includes("halte")) {
    return <Bus className={className} aria-hidden="true" />;
  }
  if (k.includes("taman")) {
    return <Sparkles className={className} aria-hidden="true" />;
  }
  return <Construction className={className} aria-hidden="true" />;
}

export function umurLaporanPublik(
  tanggalIso: string | null,
  waktuReferensiMs: number,
): string {
  if (!tanggalIso) return "Baru masuk";
  const waktu = Date.parse(tanggalIso);
  if (Number.isNaN(waktu)) return "Baru masuk";
  const hari = Math.max(0, Math.floor((waktuReferensiMs - waktu) / 86_400_000));
  if (hari === 0) return "Hari ini";
  if (hari === 1) return "Kemarin";
  if (hari < 30) return `${hari} hari lalu`;
  const bulan = Math.floor(hari / 30);
  if (bulan < 12) return `${bulan} bulan lalu`;
  return `${Math.floor(bulan / 12)} tahun lalu`;
}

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
    return (
      <Badge tone="menunggu" ikon={IKON_STATUS.menunggu_verifikasi}>
        Belum Terverifikasi
      </Badge>
    );
  }
  return <StatusBadge status={status} />;
}

/** Label pendek tingkat ("Kritis", "Tinggi", ...) tanpa awalan "Prioritas". */
export function labelTingkatPendek(tingkat: TingkatPrioritas): string {
  return KONFIG_TINGKAT_PRIORITAS[tingkat].label.replace(/^Prioritas\s+/, "");
}

/** Badge urgensi publik, format sama dengan panel admin: "Kritis · 88/100". */
export function BadgeTingkatPrioritas({
  tingkat,
  skor,
  className,
}: {
  tingkat: TingkatPrioritas;
  skor?: number | null;
  className?: string;
}) {
  const { kelas } = KONFIG_TINGKAT_PRIORITAS[tingkat];
  const label = labelTingkatPendek(tingkat);
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center rounded-full px-2.5 text-[12px] font-semibold leading-none whitespace-nowrap ring-1 ring-inset ring-current/15 tabular-nums",
        kelas,
        className,
      )}
    >
      {skor != null ? `${label} · ${Math.round(skor)}/100` : label}
    </span>
  );
}
