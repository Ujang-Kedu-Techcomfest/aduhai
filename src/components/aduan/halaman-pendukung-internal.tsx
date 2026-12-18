import { Info } from "lucide-react";
import type { PeranTimeline } from "@/components/ui/timeline-aduan";
import type { LokasiPeta } from "@/server/dal/admin-kelola";
import { DetailPendukungUmum } from "./detail-pendukung";
import { kodePendukungInternal, sumberPendukungInternal, timelineInternal, type DetailInternal } from "./internal";

/** Halaman laporan pendukung untuk admin, OPD, dan petugas: komponen yang sama dengan tamu & warga. */
export function HalamanPendukungInternal({
  peran,
  d,
  nomor,
  urlInduk,
  lokasiPenting,
}: {
  peran: Extract<PeranTimeline, "admin" | "opd" | "petugas">;
  d: DetailInternal;
  nomor: number;
  urlInduk: string;
  lokasiPenting: LokasiPeta[];
}) {
  const sedangDitangani = !["selesai", "selesai_terverifikasi", "ditolak"].includes(d.status);
  return (
    <DetailPendukungUmum
      peran={peran}
      urlInduk={urlInduk}
      detail={sumberPendukungInternal(d)}
      nomor={nomor}
      timeline={timelineInternal(d, peran)}
      timelineRinci
      lokasiPenting={lokasiPenting}
      milik={kodePendukungInternal(d)}
      catatan={
        peran !== "admin" && sedangDitangani ? (
          <p className="flex items-start gap-2.5 rounded-card border border-attention-border bg-attention-bg px-4 py-3 text-[13.5px] leading-relaxed text-attention-fg">
            <Info className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            Pastikan titik ini ikut diperbaiki dan terlihat di foto bukti. Pelapor ini juga akan menilai hasilnya.
          </p>
        ) : undefined
      }
    />
  );
}
