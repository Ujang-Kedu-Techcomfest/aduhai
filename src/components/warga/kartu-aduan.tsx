import {
  Bus,
  Construction,
  Droplets,
  Footprints,
  Lightbulb,
  Signpost,
  TreePine,
  Wrench,
} from "lucide-react";
import type { StatusAduan } from "@/domain/status";
import { StatusBadge } from "@/components/ui";
import { TAHAP_WARGA, tahapWarga } from "@/lib/tahap-warga";
import { cn } from "@/lib/cn";
import { GarisTahap } from "@/components/gerak";

export interface KartuAduanProps {
  kode: string;
  kategori: string;
  status: StatusAduan;
  dibuatPada: Date;
  alamat: string | null;
  className?: string;
}

const FORMAT_TANGGAL = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Jakarta",
});

/** Ikon kategori: penanda jenis fasilitas agar daftar cepat dipindai. */
function IkonKategori({ kategori }: { kategori: string }) {
  const k = kategori.toLowerCase();
  const props = { className: "h-5 w-5 shrink-0 text-brand", strokeWidth: 2, "aria-hidden": true } as const;
  if (k.includes("pohon") || k.includes("taman")) return <TreePine {...props} />;
  if (k.includes("lampu") || k.includes("penerangan")) return <Lightbulb {...props} />;
  if (k.includes("rambu") || k.includes("marka")) return <Signpost {...props} />;
  if (k.includes("drainase") || k.includes("saluran")) return <Droplets {...props} />;
  if (k.includes("trotoar")) return <Footprints {...props} />;
  if (k.includes("halte")) return <Bus {...props} />;
  if (k.includes("jalan") || k.includes("jembatan")) return <Construction {...props} />;
  return <Wrench {...props} />;
}

/**
 * Satu aduan publik. Bukan tautan: halaman detail publik belum ada (antislop R-26).
 * Garis tahap di bawah = motif jalur penanganan dari hero.
 */
export function KartuAduan({ kode, kategori, status, dibuatPada, alamat, className }: KartuAduanProps) {
  const tahap = tahapWarga(status);

  return (
    <article className={cn("flex h-full flex-col rounded-card border border-border bg-card p-5 transition-[transform,border-color,box-shadow] duration-[var(--duration-sedang)] ease-[var(--ease-out)] hover:-translate-y-0.5 hover:border-selection-border hover:shadow-card", className)}>
      <div className="flex items-center justify-between gap-3">
        <span className="text-[13px] font-semibold tabular-nums text-fg-muted-strong">{kode}</span>
        <StatusBadge status={status} />
      </div>

      <h3 className="mt-4 flex items-center gap-2.5 text-[17px] font-semibold text-fg">
        <IkonKategori kategori={kategori} />
        {kategori}
      </h3>
      <p className="mt-1.5 line-clamp-2 text-[14px] text-fg-muted-strong">{alamat ?? "Kota Semarang"}</p>
      <p className="mt-1 text-[13px] text-fg-muted">
        Masuk <time dateTime={dibuatPada.toISOString()}>{FORMAT_TANGGAL.format(dibuatPada)} WIB</time>
      </p>

      <div className="mt-auto pt-5">
        {tahap === null ? (
          <p className="text-[13px] font-medium text-status-bahaya-fg">Tidak dilanjutkan oleh admin</p>
        ) : (
          <>
            <GarisTahap jumlah={TAHAP_WARGA.length} terisi={tahap} />
            <p className="mt-2 text-[13px] text-fg-muted-strong">
              Tahap {tahap} dari {TAHAP_WARGA.length}: <span className="font-medium text-fg">{TAHAP_WARGA[tahap - 1]}</span>
            </p>
          </>
        )}
      </div>
    </article>
  );
}
