import { CheckCircle2, CircleDashed, Loader2, MinusCircle, XCircle } from "lucide-react";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import type { HasilBukti } from "@/server/ai/bandingkan-bukti";
import type { CekBukti } from "@/server/bukti/periksa";

/** Satu gaya daftar cek bukti untuk semua layar: alur kirim bukti petugas dan kartu detail admin, OPD, petugas. */
export type StatusCek = "lolos" | "gagal" | "tinjau" | "tunggu" | "proses" | "lewat";

export type ItemCek = {
  kunci: string;
  sumber: "Sistem" | "AI";
  judul: string;
  keterangan?: string | null;
  status: StatusCek;
};

const GAYA: Record<StatusCek, { ikon: typeof CheckCircle2; warna: string; tone: BadgeTone; label: string }> = {
  lolos: { ikon: CheckCircle2, warna: "text-status-sukses-fg", tone: "sukses", label: "Lolos" },
  gagal: { ikon: XCircle, warna: "text-status-bahaya-fg", tone: "bahaya", label: "Gagal" },
  tinjau: { ikon: MinusCircle, warna: "text-status-menunggu-fg", tone: "menunggu", label: "Perlu ditinjau" },
  proses: { ikon: Loader2, warna: "text-brand motion-safe:animate-spin", tone: "info", label: "Memproses…" },
  tunggu: { ikon: CircleDashed, warna: "text-fg-muted", tone: "netral", label: "Menunggu" },
  lewat: { ikon: CircleDashed, warna: "text-fg-muted", tone: "netral", label: "Tidak dinilai" },
};

/** AI dianggap lolos hanya bila perbaikan terlihat DAN tidak ada indikasi foto layar/editan. */
function statusCekAi(ai: HasilBukti): StatusCek {
  if (ai.indikasiEditan) return "gagal";
  return ai.perbaikanTerlihat ? "lolos" : "tinjau";
}

const LANGKAH_SISTEM: Array<{ kode: CekBukti["kode"]; judul: string }> = [
  { kode: "perangkat", judul: "Foto langsung dari kamera" },
  { kode: "akurasi", judul: "Akurasi GPS" },
  { kode: "lokasi", judul: "Lokasi cocok" },
  { kode: "waktu", judul: "Waktu tercatat server" },
];

/**
 * Lima langkah pemeriksaan yang selalu tampil semua, juga saat hasilnya belum ada, supaya petugas tahu
 * langkah apa saja yang akan dilalui (langkah AI tidak muncul tiba-tiba).
 */
export function itemCekBukti({
  cek,
  sistemKosong = "tunggu",
  ai,
  aiKosong,
  aiRagu = false,
}: {
  cek: CekBukti[];
  /** Status langkah sistem yang hasilnya belum ada. */
  sistemKosong?: StatusCek;
  ai: HasilBukti | null;
  /** Keadaan langkah AI selama hasilnya belum ada. */
  aiKosong: { status: StatusCek; ket: string };
  /** Bukti diteruskan ke admin: AI yang menilai terlihat tetapi kurang yakin ikut "Perlu ditinjau". */
  aiRagu?: boolean;
}): ItemCek[] {
  const statusAi = ai ? statusCekAi(ai) : aiKosong.status;
  return [
    ...LANGKAH_SISTEM.map(({ kode, judul }): ItemCek => {
      const c = cek.find((x) => x.kode === kode);
      return {
        kunci: kode,
        sumber: "Sistem",
        judul,
        keterangan: c?.pesan ?? (sistemKosong === "proses" ? "Sedang diperiksa" : "Belum diperiksa"),
        status: c ? (c.lolos ? "lolos" : "gagal") : sistemKosong,
      };
    }),
    {
      kunci: "ai",
      sumber: "AI",
      judul: !ai
        ? "Bandingkan foto sebelum & sesudah"
        : ai.indikasiEditan
          ? "Foto terindikasi tidak asli"
          : ai.perbaikanTerlihat
            ? "Perbaikan terlihat"
            : "Perbaikan belum terlihat jelas",
      keterangan: ai ? `${ai.catatan} · keyakinan ${Math.round(ai.keyakinan * 100)}%` : aiKosong.ket,
      status: aiRagu && statusAi === "lolos" ? "tinjau" : statusAi,
    },
  ];
}

export function DaftarCek({ item, className }: { item: ItemCek[]; className?: string }) {
  return (
    <ul className={cn("divide-y divide-border", className)} aria-live="polite">
      {item.map((c) => {
        const g = GAYA[c.status];
        const Ikon = g.ikon;
        return (
          <li key={c.kunci} className="flex items-start gap-3 py-3">
            <Ikon className={cn("mt-0.5 h-5 w-5 shrink-0", g.warna)} strokeWidth={2} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-medium leading-snug text-fg">
                <span className="mr-2 inline-block rounded bg-subtle px-1.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-fg-muted-strong">
                  {c.sumber}
                </span>
                {c.judul}
              </p>
              {c.keterangan && <p className="mt-0.5 text-[12.5px] leading-snug text-fg-muted">{c.keterangan}</p>}
            </div>
            <Badge tone={g.tone}>{g.label}</Badge>
          </li>
        );
      })}
    </ul>
  );
}
