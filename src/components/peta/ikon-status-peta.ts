import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { Map as PetaMaplibre } from "maplibre-gl";
import { STATUS_ADUAN, type StatusAduan } from "@/domain/status";
import { IKON_STATUS } from "@/components/ui/ikon-status";
import { URUTAN_URGENSI, WARNA_URGENSI } from "@/lib/peta-urgensi";

const UKURAN = 40; // px gambar (dibagi pixelRatio 2 → tampil 20 px)

/** Nama gambar ikon: putih (untuk titik berwarna) atau berwarna urgensi (untuk cincin belum terverifikasi). */
export function namaIkonStatus(status: StatusAduan, warna: "putih" | string): string {
  return `st-${status}-${warna}`;
}

function muatGambar(svg: string): Promise<HTMLImageElement> {
  return new Promise((selesai, gagal) => {
    const img = new Image(UKURAN, UKURAN);
    img.onload = () => selesai(img);
    img.onerror = gagal;
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

/** Daftarkan ikon status (lucide yang sama dengan badge) sebagai gambar MapLibre. Aman dipanggil ulang. */
export async function daftarkanIkonStatus(peta: PetaMaplibre): Promise<void> {
  const warna: [string, string][] = [["putih", "#FFFFFF"], ...URUTAN_URGENSI.map((t) => [t, WARNA_URGENSI[t]] as [string, string])];
  const tugas: Promise<void>[] = [];
  for (const status of STATUS_ADUAN) {
    for (const [nama, hex] of warna) {
      const id = namaIkonStatus(status, nama);
      if (peta.hasImage(id)) continue;
      const svg = renderToStaticMarkup(
        React.createElement(IKON_STATUS[status], { size: UKURAN, color: hex, strokeWidth: 2.6, xmlns: "http://www.w3.org/2000/svg" }),
      );
      tugas.push(
        muatGambar(svg).then((img) => {
          if (!peta.hasImage(id)) peta.addImage(id, img, { pixelRatio: 2 });
        }),
      );
    }
  }
  await Promise.allSettled(tugas);
}
