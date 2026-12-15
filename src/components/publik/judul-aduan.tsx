import { cn } from "@/lib/cn";
import { rapikanJenisPetugas } from "@/components/petugas/jenis-label";
import { IkonKategoriPublik } from "./label-publik";

/**
 * Judul kartu aduan yang sama di semua tampilan publik: kategori kecil berikon di atas, jenis kerusakan sebagai judul
 * (mis. "Jalan & Jembatan" / **Jalan berlubang**). Tanpa jenis (laporan lama / "lainnya"), kategori jadi judul.
 */
export function JudulAduan({
  kategori,
  jenis,
  as: Tag = "span",
  className,
  kelasJudul,
}: {
  kategori: string;
  jenis: string | null | undefined;
  as?: "span" | "h1" | "h2" | "h3" | "p";
  className?: string;
  /** Ukuran/warna judul (bawaan 14.5px tebal). */
  kelasJudul?: string;
}) {
  const rapi = rapikanJenisPetugas(jenis);
  const judul = rapi ?? kategori;
  return (
    <span className={cn("block min-w-0", className)}>
      {rapi && (
        <span className="flex min-w-0 items-center gap-1 text-[11.5px] font-medium text-fg-muted">
          <IkonKategoriPublik kategori={kategori} className="h-3.5 w-3.5 shrink-0 text-brand/70" />
          <span className="truncate">{kategori}</span>
        </span>
      )}
      <Tag className={cn("flex min-w-0 items-start gap-1.5 font-bold leading-snug text-fg", kelasJudul ?? "text-[14.5px]")}>
        {!rapi && <IkonKategoriPublik kategori={kategori} className="mt-[0.2em] h-4 w-4 shrink-0 text-brand" />}
        {/* Jenis kerusakan bisa panjang: boleh turun ke baris kedua, bukan dipotong "…". */}
        <span className="line-clamp-2">{judul}</span>
      </Tag>
    </span>
  );
}
