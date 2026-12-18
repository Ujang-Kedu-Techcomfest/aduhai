import type { DetailAduanPublik } from "@/server/dal/publik";
import type { ItemPendukung } from "./daftar-pendukung";
import { waktuWib } from "./kartu-detail";

/** Titik peta semua laporan pendukung; `aktif` = nomor (mulai 1) yang sedang dibuka. */
export const titikPendukungAduan = (d: DetailAduanPublik, aktif?: number) =>
  d.pendukung.map((p, i) => ({ ...p.titik, label: `Warga pendukung ${i + 1}`, aktif: i + 1 === aktif }));

/** Keterangan khusus pelapor aduan; urutannya sama dengan `DetailAduanPublik.pendukung`. */
export type PendukungMilik = { kode: string; milikSaya: boolean };

export function itemPendukungAduan(
  peran: "publik" | "warga",
  d: DetailAduanPublik,
  milik?: PendukungMilik[],
): ItemPendukung[] {
  return d.pendukung.map((p, i) => ({
    kunci: String(i),
    judul: milik?.[i]?.kode ?? `Warga pendukung ${i + 1}`,
    meta: [waktuWib(p.dibuatPada), `${p.jarakM} m dari titik aduan`],
    deskripsi: p.deskripsi,
    fotoUrl: p.fotoUrl,
    milikSaya: milik?.[i]?.milikSaya,
    href: `${peran === "warga" ? "/warga/aduan" : "/aduan"}/${encodeURIComponent(d.kode)}/pendukung/${i + 1}`,
  }));
}
