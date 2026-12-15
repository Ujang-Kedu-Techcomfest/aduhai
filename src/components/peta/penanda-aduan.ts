import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { StatusAduan } from "@/domain/status";
import type { TingkatPrioritas } from "@/domain/prioritas";
import { IKON_STATUS } from "@/components/ui/ikon-status";
import { WARNA_URGENSI, adalahBelumTerverifikasi } from "@/lib/peta-urgensi";

const cacheIkon = new Map<string, string>();
function svgIkon(status: StatusAduan, warna: string, ukuran: number): string {
  const k = `${status}|${warna}|${ukuran}`;
  let v = cacheIkon.get(k);
  if (!v) {
    v = renderToStaticMarkup(React.createElement(IKON_STATUS[status], { size: ukuran, color: warna, strokeWidth: 2.6, "aria-hidden": true }));
    cacheIkon.set(k, v);
  }
  return v;
}

/**
 * Penanda HTML aduan untuk peta tugas OPD/petugas (nomor urut rute), dengan aturan sama seperti lapisan-aduan.ts:
 * warna = urgensi, isi putih + tepi warna = belum terverifikasi, tanpa nomor → ikon status, pantul saat dipilih.
 */
export function buatPenandaAduan(o: {
  status: StatusAduan;
  tingkat: TingkatPrioritas;
  nomor?: number | null;
  dipilih?: boolean;
  /** Ukuran dasar (px) penanda bernomor; tanpa nomor dipakai ukuran yang sama agar ikon muat. */
  ukuran?: number;
  label: string;
}): HTMLButtonElement {
  const warna = WARNA_URGENSI[o.tingkat];
  const belum = adalahBelumTerverifikasi(o.status);
  const dasar = o.ukuran ?? 26;
  const sz = o.dipilih ? dasar + 6 : dasar;
  // Wadah luar = elemen posisi MapLibre (transform-nya diatur MapLibre). Tampilan & efek hover/pantul ada di
  // elemen dalam; bila diskalakan langsung di elemen luar, translasi ikut terskala dan titik "lari" dari kursor.
  const el = document.createElement("button");
  el.type = "button";
  el.className = "aduhai-penanda-wadah";
  el.style.cssText = `width:${sz}px;height:${sz}px;padding:0;border:0;background:none;cursor:pointer;${o.dipilih ? "z-index:2;" : ""}`;
  const isi = document.createElement("span");
  isi.className = o.dipilih ? "aduhai-penanda aduhai-penanda-pilih" : "aduhai-penanda";
  isi.style.cssText = [
    `--warna:${warna}`,
    "position:relative",
    "box-sizing:border-box",
    `width:${sz}px`,
    `height:${sz}px`,
    "border-radius:999px",
    `background:${belum ? "#FFFFFF" : warna}`,
    `color:${belum ? warna : "#FFFFFF"}`,
    "font:700 12px/1 var(--font-inter),sans-serif",
    `border:${o.dipilih ? 3.5 : belum ? 3 : 2}px solid ${belum ? warna : "#FFFFFF"}`,
    "box-shadow:0 3px 8px rgba(15,23,42,.3)",
    "display:flex",
    "align-items:center",
    "justify-content:center",
  ].join(";");
  if (o.nomor != null) isi.textContent = String(o.nomor);
  else isi.innerHTML = svgIkon(o.status, belum ? warna : "#FFFFFF", Math.round(sz * 0.55));
  el.appendChild(isi);
  el.setAttribute("aria-label", o.label);
  return el;
}
