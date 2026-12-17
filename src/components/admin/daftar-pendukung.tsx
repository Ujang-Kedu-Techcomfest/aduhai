"use client";

import * as React from "react";
import { ChevronRight } from "lucide-react";
import type { DetailAduan } from "@/server/dal/admin-aduan";
import { ResponsiveDialog } from "@/components/ui";
import { DetailLaporanPendukung, FORMAT_TANGGAL } from "./laporan-pendukung";

/** Daftar laporan pendukung di Detail Aduan; klik membuka tampilan lengkap laporan itu. */
export function DaftarPendukung({ d }: { d: DetailAduan }) {
  const pendukung = d.laporan.filter((l) => l.peran === "pendukung");
  const [dibuka, setDibuka] = React.useState<string | null>(null);
  const l = pendukung.find((x) => x.kode === dibuka);
  return (
    <>
      <ul className="divide-y divide-border">
        {pendukung.map((x) => (
          <li key={x.kode}>
            <button
              type="button"
              onClick={() => setDibuka(x.kode)}
              className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-control px-2 py-3 text-left transition-colors hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <span className="h-14 w-14 shrink-0 overflow-hidden rounded-control bg-subtle ring-1 ring-inset ring-border">
                {(x.fotoUrl ?? d.fotoAsal?.url) && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={x.fotoUrl ?? d.fotoAsal?.url} alt="" className="h-full w-full object-cover" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-semibold text-fg">{x.kode}</span>
                <span className="block text-[12px] text-fg-muted">{FORMAT_TANGGAL.format(new Date(x.dibuatPada))}</span>
                {x.deskripsi && <span className="mt-0.5 block truncate text-[13px] text-fg-muted-strong">“{x.deskripsi}”</span>}
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-fg-muted" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      <ResponsiveDialog terbuka={!!l} onTutup={() => setDibuka(null)} judul={l ? `Laporan ${l.kode}` : ""} ukuran="lg">
        {l && <DetailLaporanPendukung l={l} d={d} />}
      </ResponsiveDialog>
    </>
  );
}
