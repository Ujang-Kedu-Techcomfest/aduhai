"use client";

import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { type FaktorSkor, rincianPoinSkor } from "@/domain/prioritas";
import { useAmbangPrioritas } from "@/components/ambang-prioritas";
import { cn } from "@/lib/cn";

const fmt = (n: number) => Math.round(n).toLocaleString("id-ID");

function Baris({ label, poin, maks, faktor, ket }: { label: string; poin: number; maks: number; faktor: number; ket: string }) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 text-[13px]">
      <span className="truncate text-fg">{label}</span>
      <span className="text-right tabular-nums text-fg-muted">
        <span className="font-semibold text-fg">+{fmt(poin)}</span> / {fmt(maks)}
      </span>
      <span className="col-span-2 h-1.5 overflow-hidden rounded-full bg-subtle">
        <span
          className="block h-full origin-left rounded-full bg-brand animate-[aduhai-isi_700ms_var(--ease-out)_backwards]"
          style={{ width: `${Math.round(faktor * 100)}%` }}
        />
      </span>
      <span className="col-span-2 -mt-0.5 truncate text-[12px] text-fg-muted" title={ket}>{ket}</span>
    </li>
  );
}

/**
 * Rincian skor prioritas, sama di semua peran: poin tiap faktor dari rumus `hitungSkorPrioritas`
 * dengan bobot Pengaturan. Bawaan bisa dibuka-tutup; `terbuka` membuatnya selalu tampil.
 */
export function RincianSkorPrioritas({
  faktor,
  skor,
  terbuka: selaluTerbuka = false,
  className,
}: {
  faktor: FaktorSkor;
  /** Skor tersimpan; bila beda dengan jumlah poin saat ini, tampil keterangan. */
  skor: number;
  terbuka?: boolean;
  className?: string;
}) {
  const [buka, setBuka] = useState(false);
  const id = useId();
  const ambang = useAmbangPrioritas();
  const p = rincianPoinSkor(faktor);
  const tampil = selaluTerbuka || buka;
  const jumlah = Math.round(p.keparahan.poin + p.lokasiPenting.poin + p.pelapor.poin + p.umur.poin);

  const isi = (
    <div id={id} className="space-y-3">
      <ul className="space-y-2.5">
        <Baris label="Tingkat keparahan" {...p.keparahan} ket={`${faktor.keparahan} dari 5`} />
        <Baris
          label="Dekat fasilitas penting"
          {...p.lokasiPenting}
          ket={faktor.lokasiPenting ? `${faktor.lokasiPenting.nama} · ${faktor.lokasiPenting.jarakM} m` : "Tidak ada dalam radius"}
        />
        <Baris label="Jumlah pelapor" {...p.pelapor} ket={`${faktor.jumlahPelapor} warga${faktor.jumlahPelapor >= 5 ? " (maksimal)" : ""}`} />
        <Baris label="Umur laporan" {...p.umur} ket={`${faktor.umurHari} hari${faktor.umurHari >= 14 ? " (maksimal)" : ""}`} />
      </ul>
      <p className="flex items-baseline justify-between gap-3 border-t border-border pt-2.5 text-[13px]">
        <span className="font-semibold text-fg">Jumlah saat ini</span>
        <span className="font-semibold tabular-nums text-fg">{jumlah} / 100</span>
      </p>
      {jumlah !== skor && (
        <p className="text-[12px] text-fg-muted">
          Skor tercatat {skor} dihitung saat laporan terakhir masuk. Umur laporan terus bertambah, jadi skor diperbarui
          otomatis ketika ada laporan baru atau bobot di Pengaturan berubah.
        </p>
      )}
      <p className="text-[12px] text-fg-muted">
        Kritis ≥ {ambang.kritis} · Tinggi {ambang.tinggi}–{ambang.kritis - 1} · Sedang {ambang.sedang}–{ambang.tinggi - 1} · Rendah &lt; {ambang.sedang}
      </p>
    </div>
  );

  if (selaluTerbuka) return <div className={className}>{isi}</div>;
  return (
    <div className={className}>
      <button
        type="button"
        onClick={() => setBuka((v) => !v)}
        aria-expanded={tampil}
        aria-controls={id}
        className="inline-flex cursor-pointer items-center gap-1 rounded-control text-[12.5px] font-semibold text-brand hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        {tampil ? "Sembunyikan faktor skor" : "Lihat faktor skor"}
        <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", tampil && "rotate-180")} aria-hidden="true" />
      </button>
      {tampil && <div className="mt-3 rounded-control border border-border bg-page p-3.5">{isi}</div>}
    </div>
  );
}
