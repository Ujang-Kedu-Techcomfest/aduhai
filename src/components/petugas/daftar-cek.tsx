import { Check, Clock, Loader2, Minus, X } from "lucide-react";
import type { HasilBukti } from "@/server/ai/bandingkan-bukti";
import { cn } from "@/lib/cn";

/**
 * Satu gaya daftar cek bukti untuk seluruh layar petugas. Warna semantik yang sama dengan panel lain, bentuk ikon yang
 * membedakan status, dan label teks untuk yang tidak lolos, supaya arti tidak bergantung pada warna.
 */
export type StatusCek = "lolos" | "gagal" | "tinjau" | "tunggu" | "proses";

export type ItemCek = {
  kunci: string;
  sumber: "Sistem" | "AI";
  judul: string;
  keterangan?: string | null;
  status: StatusCek;
};

const LABEL_STATUS: Record<Exclude<StatusCek, "lolos">, string> = {
  gagal: "Tidak lolos",
  tinjau: "Ditinjau admin",
  tunggu: "Menunggu",
  proses: "Berjalan",
};

/** AI dianggap lolos hanya bila perbaikan terlihat DAN tidak ada indikasi foto layar/editan. */
export function statusCekAi(ai: HasilBukti | null, cadangan: StatusCek = "tunggu"): StatusCek {
  if (!ai) return cadangan;
  if (ai.indikasiEditan) return "gagal";
  return ai.perbaikanTerlihat ? "lolos" : "tinjau";
}

function IkonStatus({ status }: { status: StatusCek }) {
  const dasar = "flex h-6 w-6 shrink-0 items-center justify-center rounded-full";
  if (status === "lolos")
    return (
      <span className={cn(dasar, "bg-status-sukses-fg text-fg-inverse")}>
        <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
      </span>
    );
  if (status === "gagal")
    return (
      <span className={cn(dasar, "bg-status-bahaya-fg text-fg-inverse")}>
        <X className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
      </span>
    );
  if (status === "tinjau")
    return (
      <span className={cn(dasar, "border-[1.5px] border-status-menunggu-fg bg-status-menunggu-bg text-status-menunggu-fg")}>
        <Minus className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
      </span>
    );
  if (status === "proses")
    return (
      <span className={cn(dasar, "bg-selection-bg text-brand")}>
        <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={2.6} aria-hidden="true" />
      </span>
    );
  return (
    <span className={cn(dasar, "border-[1.5px] border-dashed border-border-control bg-card text-fg-muted")}>
      <Clock className="h-3 w-3" strokeWidth={2.6} aria-hidden="true" />
    </span>
  );
}

export function DaftarCek({ item, className }: { item: ItemCek[]; className?: string }) {
  return (
    <ul className={cn("divide-y divide-border", className)}>
      {item.map((c) => (
        <li key={c.kunci} className="flex items-start gap-3 py-3">
          <span className="mt-px">
            <IkonStatus status={c.status} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-[14px] font-semibold leading-snug text-fg">{c.judul}</p>
              <span className="shrink-0 text-[11px] font-medium uppercase tracking-wide text-fg-muted">
                {c.sumber}
              </span>
            </div>
            {c.keterangan && (
              <p className="mt-0.5 text-[12.5px] leading-snug text-fg-muted">{c.keterangan}</p>
            )}
            {c.status !== "lolos" && (
              <p className="mt-1 text-[12px] font-semibold text-fg-muted-strong">{LABEL_STATUS[c.status]}</p>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
