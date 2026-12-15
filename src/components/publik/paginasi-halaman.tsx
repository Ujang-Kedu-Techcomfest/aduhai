import Link from "next/link";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { cn } from "@/lib/cn";

const KOTAK =
  "inline-flex h-9 min-w-9 items-center justify-center rounded-control border px-2.5 text-sm font-semibold tabular-nums transition-colors";
const BIASA = "border-border bg-card text-fg hover:border-brand/40 hover:bg-subtle";
const MATI = "pointer-events-none border-border/60 bg-subtle text-fg-muted opacity-50";

/** Halaman yang ditampilkan: 1, terakhir, dan ±1 di sekitar halaman aktif; celah diisi "…". */
function daftarNomor(aktif: number, total: number): (number | "…")[] {
  const set = [...new Set([1, total, aktif - 1, aktif, aktif + 1])].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);
  const hasil: (number | "…")[] = [];
  set.forEach((n, i) => {
    if (i > 0 && n - set[i - 1] > 1) hasil.push("…");
    hasil.push(n);
  });
  return hasil;
}

/**
 * Navigasi halaman berbasis tautan (jalan tanpa JS, bisa dibagikan) untuk daftar aduan tamu & warga:
 * ringkasan "Menampilkan a–b dari N", nomor halaman, serta lompat ke awal/akhir.
 */
export function PaginasiHalaman({
  halaman,
  totalHalaman,
  totalItem,
  ukuran,
  jumlahTampil,
  hrefHalaman,
  label = "aduan",
}: {
  halaman: number;
  totalHalaman: number;
  totalItem: number;
  ukuran: number;
  jumlahTampil: number;
  hrefHalaman: (n: number) => string;
  label?: string;
}) {
  const awal = totalItem === 0 ? 0 : (halaman - 1) * ukuran + 1;
  const akhir = (halaman - 1) * ukuran + jumlahTampil;
  const ringkas = (
    <p className="text-sm text-fg-muted-strong tabular-nums">
      Menampilkan <strong className="text-fg">{awal}–{akhir}</strong> dari{" "}
      <strong className="text-fg">{totalItem.toLocaleString("id-ID")}</strong> {label}
    </p>
  );
  if (totalHalaman <= 1) return <div className="flex justify-center">{ringkas}</div>;

  const tombol = (n: number, isi: React.ReactNode, aria: string, mati: boolean) =>
    mati ? (
      <span className={cn(KOTAK, MATI)} aria-hidden="true">
        {isi}
      </span>
    ) : (
      <Link href={hrefHalaman(n)} scroll className={cn(KOTAK, BIASA)} aria-label={aria}>
        {isi}
      </Link>
    );

  return (
    <nav
      aria-label="Navigasi halaman"
      className="flex flex-col items-center gap-3 rounded-card border border-border bg-card px-4 py-3 sm:flex-row sm:justify-between"
    >
      {ringkas}
      <div className="flex items-center gap-1.5">
        <span className="hidden sm:contents">
          {tombol(1, <ChevronsLeft className="h-4 w-4" aria-hidden="true" />, "Halaman pertama", halaman === 1)}
        </span>
        {tombol(halaman - 1, <ChevronLeft className="h-4 w-4" aria-hidden="true" />, "Halaman sebelumnya", halaman === 1)}
        {daftarNomor(halaman, totalHalaman).map((n, i) =>
          n === "…" ? (
            <span key={`c${i}`} className="px-1 text-sm text-fg-muted" aria-hidden="true">
              …
            </span>
          ) : n === halaman ? (
            <span key={n} aria-current="page" className={cn(KOTAK, "border-brand bg-brand text-fg-inverse")}>
              {n}
            </span>
          ) : (
            <Link key={n} href={hrefHalaman(n)} className={cn(KOTAK, BIASA)} aria-label={`Halaman ${n}`}>
              {n}
            </Link>
          ),
        )}
        {tombol(halaman + 1, <ChevronRight className="h-4 w-4" aria-hidden="true" />, "Halaman berikutnya", halaman === totalHalaman)}
        <span className="hidden sm:contents">
          {tombol(totalHalaman, <ChevronsRight className="h-4 w-4" aria-hidden="true" />, "Halaman terakhir", halaman === totalHalaman)}
        </span>
      </div>
    </nav>
  );
}
