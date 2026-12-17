import { cn } from "@/lib/cn";
import { rapikanJenisPetugas } from "@/components/petugas/jenis-label";
import { IkonKategoriPublik } from "./label-publik";
import { ChipLaporanUlang } from "@/components/ui/badge-laporan-ulang";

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
  laporanUlang = false,
}: {
  kategori: string;
  jenis: string | null | undefined;
  as?: "span" | "h1" | "h2" | "h3" | "p";
  className?: string;
  /** Ukuran/warna judul (bawaan 14.5px tebal). */
  kelasJudul?: string;
  /** Tampilkan chip "Dilaporkan ulang" di baris kategori (sama di semua peran). */
  laporanUlang?: boolean;
}) {
  const rapi = rapikanJenisPetugas(jenis);
  const judul = rapi ?? kategori;
  return (
    <span className={cn("block min-w-0", className)}>
      {(rapi || laporanUlang) && (
        <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11.5px] font-medium text-fg-muted">
          {rapi && (
            <span className="flex min-w-0 max-w-full items-center gap-1">
              <IkonKategoriPublik kategori={kategori} className="h-3.5 w-3.5 shrink-0 text-brand/70" />
              <span className="truncate">{kategori}</span>
            </span>
          )}
          {/* Turun ke baris berikutnya bila kartu sempit, bukan memeras nama kategori. */}
          {laporanUlang && <ChipLaporanUlang />}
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
