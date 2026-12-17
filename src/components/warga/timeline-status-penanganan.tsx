import { RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui";
import { TimelineAduan } from "@/components/ui/timeline-aduan";
import type { StatusAduan } from "@/domain/status";
import type { Role } from "@/lib/role";

export interface ItemTimelineResmi {
  ke: StatusAduan;
  dibuatPada: Date | string;
  olehRole?: Role | null;
  catatan?: string | null;
  /** Penanda khusus pra-aduan di Laporanku saat laporan masih menunggu analisis AI. */
  menungguAi?: boolean;
  /** Aduan selesai yang dilaporkan ulang: langkah tampil "Laporan Ulang Dibuka" (kode laporan ulangnya). */
  laporanUlangKode?: string;
}

/**
 * Aduan yang sudah selesai tetapi dilaporkan ulang warga (penilaian "belum beres"): status aduan di DB tetap
 * `selesai`, tetapi bagi warga ditampilkan "Laporan Ulang Dibuka" agar tidak terkesan tuntas.
 */
export function laporanUlangAktif<T extends { id: string; kode: string }>(item: {
  status: StatusAduan;
  laporanUlangBaru?: T | null;
}): T | null {
  return (item.status === "selesai" || item.status === "selesai_terverifikasi") && item.laporanUlangBaru
    ? item.laporanUlangBaru
    : null;
}

/** Badge warga untuk aduan selesai yang dilaporkan ulang ("belum beres"). */
export function BadgeDilaporkanUlang({ className }: { className?: string }) {
  return (
    <Badge tone="bahaya" ikon={<RotateCcw strokeWidth={2.2} />} className={className}>
      Laporan Ulang Dibuka
    </Badge>
  );
}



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

/** Tracker status penanganan warga & publik: memakai timeline bersama semua peran. */
export function TimelineStatusPenanganan({
  riwayat = [],
  peran = "warga",
}: {
  riwayat?: ItemTimelineResmi[];
  /** "publik" untuk tamu (label status publik); bawaan warga. */
  peran?: "warga" | "publik";
  /** Dipertahankan untuk kompatibilitas; pelaku kini selalu ditampilkan, sama dengan peran lain. */
  tampilkanPeran?: boolean;
}) {
  return <TimelineAduan peran={peran} langkah={Array.isArray(riwayat) ? riwayat : []} />;
}
