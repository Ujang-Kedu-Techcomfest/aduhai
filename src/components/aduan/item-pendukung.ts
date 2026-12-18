import { MAKS_PENDUKUNG_TAMPIL } from "@/domain/publik";
import type { DetailAduanPublik } from "@/server/dal/publik";
import type { ItemPendukung } from "./daftar-pendukung";
import { waktuWib } from "./kartu-detail";

/** Data aduan yang dibutuhkan daftar & halaman laporan pendukung; peran internal menyusunnya di `internal.ts`. */
export type SumberPendukung = Pick<
  DetailAduanPublik,
  | "kode"
  | "status"
  | "kategoriNama"
  | "jenisKerusakan"
  | "alamat"
  | "titik"
  | "opd"
  | "skorPrioritas"
  | "jumlahPelapor"
  | "fotoSebelumUrl"
  | "pendukung"
>;

/** Titik peta semua laporan pendukung; `aktif` = nomor (mulai 1) yang sedang dibuka. */
export const titikPendukungAduan = (d: SumberPendukung, aktif?: number) =>
  d.pendukung.map((p, i) => ({ ...p.titik, label: `Warga pendukung ${i + 1}`, aktif: i + 1 === aktif }));

/** Keterangan yang tidak publik (kode, kepemilikan); urutannya sama dengan `SumberPendukung.pendukung`. */
export type PendukungMilik = { kode: string; milikSaya: boolean };

/** `urlInduk` = URL detail aduan peran ini; halaman pendukung ke-N ada di `{urlInduk}/pendukung/N`. */
export function itemPendukungAduan(d: SumberPendukung, urlInduk: string, milik?: PendukungMilik[]): ItemPendukung[] {
  return d.pendukung.map((p, i) => ({
    kunci: String(i),
    judul: milik?.[i]?.kode ?? `Warga pendukung ${i + 1}`,
    meta: [waktuWib(p.dibuatPada), `${p.jarakM} m dari titik aduan`],
    deskripsi: p.deskripsi,
    fotoUrl: p.fotoUrl,
    milikSaya: milik?.[i]?.milikSaya,
    href: i < MAKS_PENDUKUNG_TAMPIL ? `${urlInduk}/pendukung/${i + 1}` : undefined,
  }));
}
