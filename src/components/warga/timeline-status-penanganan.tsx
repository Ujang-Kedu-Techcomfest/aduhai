import { Check, ScanSearch } from "lucide-react";
import { Badge, StatusBadge } from "@/components/ui";
import type { StatusAduan } from "@/domain/status";
import { cn } from "@/lib/cn";
import type { Role } from "@/lib/role";

export interface ItemTimelineResmi {
  ke: StatusAduan;
  dibuatPada: Date | string;
  olehRole?: Role | null;
  catatan?: string | null;
  /** Penanda khusus pra-aduan di Laporanku saat laporan masih menunggu analisis AI. */
  menungguAi?: boolean;
}

const WAKTU_TIMELINE = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});

const PERAN_TIMELINE: Record<Role, string> = {
  admin: "Admin Kota",
  operator: "Operator OPD",
  petugas: "Petugas Lapangan",
  warga: "Warga",
};

/**
 * Menyusun daftar riwayat status untuk tracker warga (sama dengan alur Admin/OPD):
 * urut lama -> baru (komponen menampilkan terbaru di atas), memakai catatan tersaring server.
 */
export function susunRiwayatWarga(
  status: StatusAduan,
  statusLaporan: "menunggu_ai" | "menunggu_verifikasi" | "jadi_aduan" | "digabung" | "ditolak",
  dibuatPada: Date | string,
  timelineDb: ReadonlyArray<{
    ke: StatusAduan;
    dibuatPada: Date | string;
    olehRole?: Role | null;
    catatan?: string | null;
  }>,
  alasanTolak?: string | null,
): ItemTimelineResmi[] {
  if (statusLaporan === "menunggu_ai") {
    return [
      {
        ke: "menunggu_verifikasi",
        menungguAi: true,
        dibuatPada,
        olehRole: null,
        catatan:
          "Sistem sedang menganalisis foto dan memeriksa laporan serupa di sekitar lokasi.",
      },
    ];
  }

  if (timelineDb.length > 0) {
    return timelineDb.map((step) => ({
      ke: step.ke,
      dibuatPada: step.dibuatPada,
      olehRole: step.olehRole ?? null,
      catatan: step.catatan ?? null,
    }));
  }

  return [
    {
      ke: status,
      dibuatPada,
      olehRole: null,
      catatan: status === "ditolak" ? (alasanTolak ?? null) : null,
    },
  ];
}

/**
 * Tracker status penanganan resmi yang mengikuti acuan Admin & OPD
 * (`src/components/admin/detail-aduan.tsx` & `src/components/opd/detail-tugas-opd.tsx`):
 * terbaru di atas, badge status resmi (`getTampilanStatus`), dan label `Terkini`.
 */
export function TimelineStatusPenanganan({
  riwayat = [],
  tampilkanPeran = true,
}: {
  riwayat?: ItemTimelineResmi[];
  tampilkanPeran?: boolean;
}) {
  const daftar = Array.isArray(riwayat) ? riwayat : [];
  if (daftar.length === 0) {
    return (
      <p className="text-[13.5px] text-fg-muted">
        Belum ada riwayat perubahan status.
      </p>
    );
  }

  const riwayatTerbaru = [...daftar].reverse();

  return (
    <ol className="mt-1">
      {riwayatTerbaru.map((r, i) => {
        const sekarang = i === 0;
        const terakhir = i === riwayatTerbaru.length - 1;
        const beres =
          sekarang &&
          !r.menungguAi &&
          (r.ke === "selesai" || r.ke === "selesai_terverifikasi");

        return (
          <li
            key={`${r.ke}-${String(r.dibuatPada)}-${i}`}
            className="grid grid-cols-[22px_minmax(0,1fr)] gap-x-3.5"
            aria-current={sekarang ? "step" : undefined}
          >
            <div className="flex flex-col items-center" aria-hidden="true">
              <span
                className={cn(
                  "mt-0.5 flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full",
                  beres ? "bg-status-sukses-fg" : "bg-brand",
                  sekarang &&
                  (beres
                    ? "ring-4 ring-status-sukses-fg/15"
                    : "ring-4 ring-brand/15"),
                )}
              >
                {sekarang && !beres ? (
                  <span className="h-[7px] w-[7px] rounded-full bg-white" />
                ) : (
                  <Check className="h-3 w-3 text-white" strokeWidth={3.25} />
                )}
              </span>
              {!terakhir && (
                <span className="my-1.5 w-0.5 flex-1 rounded-full bg-border" />
              )}
            </div>

            <div className={cn("min-w-0", !terakhir && "pb-6")}>
              <div className="flex min-h-[26px] flex-wrap items-center gap-x-2 gap-y-1">
                {r.menungguAi ? (
                  <Badge tone="menunggu" ikon={<ScanSearch strokeWidth={2.2} />}>
                    Menunggu Analisis AI
                  </Badge>
                ) : (
                  <StatusBadge status={r.ke} />
                )}
                {sekarang && (
                  <span className="text-[11.5px] font-semibold uppercase tracking-wide text-fg-muted">
                    Terkini
                  </span>
                )}
              </div>

              <p className="mt-1 text-[12.5px] text-fg-muted tabular-nums">
                {tampilkanPeran && (
                  <>
                    <span className="font-medium text-fg-muted-strong">
                      {r.olehRole
                        ? (PERAN_TIMELINE[r.olehRole] ?? r.olehRole)
                        : "Sistem"}
                    </span>
                    {" · "}
                  </>
                )}
                {WAKTU_TIMELINE.format(new Date(r.dibuatPada))} WIB
              </p>

              {r.catatan && (
                <p className="mt-2 rounded-control border-l-2 border-border bg-page py-2 pl-3 pr-3 text-[13px] leading-relaxed text-fg-muted-strong">
                  {r.catatan}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

