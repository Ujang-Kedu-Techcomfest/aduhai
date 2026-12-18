"use client";

import { motion } from "motion/react";
import { Check, RotateCcw, ScanSearch, X } from "lucide-react";
import { Badge, StatusBadge } from "@/components/ui/badge";
import type { StatusAduan } from "@/domain/status";
import { cn } from "@/lib/cn";
import { getTampilanStatus } from "@/lib/status-tampilan";

/** Satu langkah timeline aduan (status resmi atau kejadian yang tidak mengubah status). */
export type LangkahTimelineAduan = {
  ke: StatusAduan;
  dibuatPada: Date | string;
  /** Peran pelaku dari database; diterjemahkan ke label seragam. */
  olehRole?: string | null;
  /** Label pelaku yang sudah jadi (mis. "Petugas · Budi"); mengalahkan `olehRole`. */
  oleh?: string;
  /** Judul pengganti label status (mis. "Diterima OPD", "Mulai Dikerjakan"). */
  label?: string;
  /** Satu kalimat keterangan tambahan di bawah meta. */
  tambahan?: string;
  catatan?: string | null;
  /** Penanda pra-aduan: laporan masih dianalisis AI. */
  menungguAi?: boolean;
  /** Aduan selesai yang dilaporkan ulang warga ("belum beres"): langkah tampil "Laporan Ulang Dibuka". */
  laporanUlangKode?: string;
};

/** Sudut pandang pembaca timeline; tampilan sama, bahasa disesuaikan. */
export type PeranTimeline = "admin" | "opd" | "petugas" | "warga" | "publik";

/** Label pelaku per sudut pandang: internal memakai jabatan, warga/publik memakai bahasa umum. */
const PELAKU: Record<PeranTimeline, Record<string, string>> = {
  admin: { admin: "Admin", operator: "Operator OPD", petugas: "Petugas", warga: "Warga" },
  opd: { admin: "Admin Kota", operator: "Operator OPD", petugas: "Petugas", warga: "Warga" },
  petugas: { admin: "Admin Kota", operator: "Operator OPD", petugas: "Anda", warga: "Warga" },
  warga: { admin: "Admin Kota", operator: "Dinas", petugas: "Petugas lapangan", warga: "Warga pelapor" },
  publik: { admin: "Admin Kota", operator: "Dinas", petugas: "Petugas lapangan", warga: "Warga pelapor" },
};

/** Arti langkah terkini untuk warga & publik (selaras alur di halaman Tentang & Statistik). */
const ARTI_STATUS: Partial<Record<StatusAduan, string>> = {
  menunggu_verifikasi: "Admin Kota memeriksa kelengkapan bukti sebelum laporan diteruskan ke dinas.",
  didisposisikan: "Laporan sudah diteruskan ke dinas terkait untuk dijadwalkan penanganannya.",
  dikerjakan: "Petugas dinas sedang menangani perbaikan di lokasi.",
  menunggu_cek_bukti: "Perbaikan dilaporkan selesai; foto bukti sedang diperiksa sistem.",
  perlu_tinjau_bukti: "Foto bukti perbaikan sedang ditinjau Admin Kota.",
  foto_ulang: "Petugas diminta mengirim ulang foto bukti yang lebih jelas.",
  selesai: "Perbaikan selesai dan bukti lolos pemeriksaan. Pelapor dapat menilai hasilnya dalam 14 hari.",
  selesai_terverifikasi: "Hasil perbaikan dikonfirmasi warga atau melewati masa tanggapan 14 hari.",
  dibuka_kembali: "Warga menilai perbaikan belum beres, sehingga aduan dibuka kembali untuk ditangani.",
  ditolak: "Laporan tidak dapat diproses. Lihat catatan penolakan di bawah.",
};
const ARTI_ULANG = (kode: string) => `Warga menilai perbaikan belum beres; laporan ulang ${kode} sedang ditangani.`;
const ARTI_MENUNGGU_AI = "Sistem sedang menganalisis foto dan memeriksa laporan serupa di sekitar lokasi.";

const WAKTU = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});

const WARNA_TERKINI = {
  sukses: "bg-status-sukses-fg ring-status-sukses-fg/15",
  bahaya: "bg-status-bahaya-fg ring-status-bahaya-fg/15",
  biasa: "bg-brand ring-brand/15",
} as const;

/**
 * Timeline aduan yang sama untuk semua peran (admin, OPD, petugas, warga, publik).
 * Terbaru di atas. Langkah terkini menonjol (lingkaran berwarna + halo, badge status, "Terkini");
 * langkah lampau tenang (lingkaran lembut bercentang + label teks) agar mata langsung ke posisi sekarang.
 */
export function TimelineAduan({
  langkah,
  peran,
  tanpaPelaku = peran === "publik",
  className,
}: {
  langkah: ReadonlyArray<LangkahTimelineAduan>;
  /** Siapa yang membaca: menentukan label pelaku, label status publik, dan penjelasan langkah terkini. */
  peran: PeranTimeline;
  /** Data tanpa pelaku (mis. aduan warga lain): tampilkan waktunya saja, jangan menebak "Sistem". */
  tanpaPelaku?: boolean;
  className?: string;
}) {
  const publik = peran === "publik";
  const ramah = peran === "warga" || peran === "publik";
  if (langkah.length === 0) {
    return <p className={cn("text-[13.5px] text-fg-muted", className)}>Belum ada riwayat perubahan status.</p>;
  }

  // Urut terbaru dulu; sort stabil menjaga urutan asli bila waktunya sama.
  const daftar = [...langkah].sort((a, b) => new Date(b.dibuatPada).getTime() - new Date(a.dibuatPada).getTime());

  return (
    <ol className={cn("mt-1", className)}>
      {daftar.map((r, i) => {
        const terkini = i === 0;
        const terakhir = i === daftar.length - 1;
        const st = getTampilanStatus(r.ke);
        const ulang = Boolean(r.laporanUlangKode) && !r.menungguAi;
        const nada = r.menungguAi ? "biasa" : ulang ? "bahaya" : st.varian === "sukses" ? "sukses" : st.varian === "bahaya" ? "bahaya" : "biasa";
        const judul = r.menungguAi ? "Menunggu Analisis AI" : ulang ? "Laporan Ulang Dibuka" : (r.label ?? (publik && terkini && r.ke === "menunggu_verifikasi" ? "Belum Terverifikasi" : st.label));
        // Data publik sengaja tanpa pelaku: jangan menebak "Sistem", tampilkan waktunya saja.
        const pelaku = r.oleh ?? (r.olehRole ? (PELAKU[peran][r.olehRole] ?? r.olehRole) : tanpaPelaku ? null : "Sistem");
        const arti = terkini && ramah ? (r.menungguAi ? ARTI_MENUNGGU_AI : ulang ? (r.catatan ? undefined : ARTI_ULANG(r.laporanUlangKode!)) : ARTI_STATUS[r.ke]) : undefined;

        return (
          <motion.li
            key={`${r.ke}-${String(r.dibuatPada)}-${i}`}
            className="grid grid-cols-[24px_minmax(0,1fr)] gap-x-3.5"
            aria-current={terkini ? "step" : undefined}
            initial={{ opacity: 0, y: 8 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 0.45, delay: Math.min(i, 6) * 0.06, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="flex flex-col items-center" aria-hidden="true">
              {terkini ? (
                <span className={cn("mt-px grid h-6 w-6 shrink-0 place-items-center rounded-full text-white ring-4", WARNA_TERKINI[nada])}>
                  {nada === "sukses" ? (
                    <Check className="h-3.5 w-3.5" strokeWidth={3} />
                  ) : ulang ? (
                    <RotateCcw className="h-3.5 w-3.5" strokeWidth={3} />
                  ) : nada === "bahaya" ? (
                    <X className="h-3.5 w-3.5" strokeWidth={3} />
                  ) : (
                    <span className="h-2 w-2 rounded-full bg-white" />
                  )}
                </span>
              ) : (
                <span className="mt-px grid h-6 w-6 shrink-0 place-items-center rounded-full border border-brand/20 bg-selection-bg text-brand">
                  <Check className="h-3 w-3" strokeWidth={3} />
                </span>
              )}
              {!terakhir && <span className="my-1 w-0.5 flex-1 rounded-full bg-border" />}
            </div>

            <div className={cn("min-w-0", !terakhir && "pb-5")}>
              <div className="flex min-h-[26px] flex-wrap items-center gap-x-2 gap-y-1">
                {terkini ? (
                  <>
                    {r.menungguAi ? (
                      <Badge tone="menunggu" ikon={ScanSearch}>
                        {judul}
                      </Badge>
                    ) : ulang ? (
                      <Badge tone="bahaya" ikon={RotateCcw}>
                        {judul}
                      </Badge>
                    ) : r.label ? (
                      <Badge tone={st.varian}>{judul}</Badge>
                    ) : (
                      <StatusBadge status={r.ke} publik={publik} />
                    )}
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-fg-muted">Terkini</span>
                  </>
                ) : (
                  <p className="text-[13.5px] font-semibold leading-snug text-fg-muted-strong">{judul}</p>
                )}
              </div>
              <p className="mt-0.5 text-[12.5px] tabular-nums text-fg-muted">
                {pelaku && (
                  <>
                    <span className="font-medium text-fg-muted-strong">{pelaku}</span>
                    {" · "}
                  </>
                )}
                {WAKTU.format(new Date(r.dibuatPada))} WIB
              </p>
              {r.tambahan && <p className="mt-1 text-[13px] font-medium text-fg">{r.tambahan}</p>}
              {arti && <p className="mt-1 text-[13px] leading-relaxed text-fg-muted-strong">{arti}</p>}
              {r.catatan && !(r.menungguAi && arti) && (
                <p className="mt-2 rounded-control border-l-2 border-border bg-page px-3 py-2 text-[13px] leading-relaxed text-fg-muted-strong">
                  {r.catatan}
                </p>
              )}
            </div>
          </motion.li>
        );
      })}
    </ol>
  );
}
