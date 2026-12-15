import { rapikanJenisPetugas } from "@/components/petugas/jenis-label";

/** Membaca `hasil_ai` laporan (camelCase baru / snake_case seed lama). Modul biasa: aman dipakai Server Component. */
export function bacaAi(x: unknown) {
  const o = x && typeof x === "object" ? (x as Record<string, unknown>) : {};
  return {
    // Hasil AI baru memakai camelCase (HasilAi); data seed lama memakai snake_case.
    jenis: rapikanJenisPetugas(
      typeof o.jenisKerusakan === "string"
        ? o.jenisKerusakan
        : typeof o.jenis_kerusakan === "string"
          ? o.jenis_kerusakan
          : null,
    ),
    deskripsi: typeof o.deskripsi === "string" ? o.deskripsi : null,
    relevan: typeof o.relevan === "boolean" ? o.relevan : null,
    /** true = data diisi warga sendiri (laporan manual / AI tidak tersedia), bukan hasil analisis AI. */
    dariPelapor: o.sumber === "pelapor" || typeof o.relevan !== "boolean",
    keparahan: typeof o.keparahan === "number" ? o.keparahan : null,
  };
}
