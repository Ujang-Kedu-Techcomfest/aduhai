import * as React from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/cn";

export function Table({
  className,
  ...props
}: React.TableHTMLAttributes<HTMLTableElement>) {
  return (
    <div className="w-full overflow-x-auto">
      <table
        className={cn("w-full border-collapse text-left text-[13px]", className)}
        {...props}
      />
    </div>
  );
}

export function TableHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <thead
      className={cn(
        "border-b border-border bg-subtle text-[12px] font-semibold text-fg-muted-strong",
        className,
      )}
      {...props}
    />
  );
}

export function TableBody({
  className,
  ...props
}: React.HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <tbody
      className={cn("divide-y divide-border bg-card text-fg", className)}
      {...props}
    />
  );
}

export function TableRow({
  className,
  terpilih = false,
  ...props
}: React.HTMLAttributes<HTMLTableRowElement> & { terpilih?: boolean }) {
  return (
    <tr
      className={cn(
        "transition-colors",
        terpilih ? "bg-selection-bg" : "hover:bg-subtle/60",
        className,
      )}
      {...props}
    />
  );
}

export type ArahSort = "asc" | "desc" | null;

export function TableHead({
  className,
  children,
  sortable = false,
  sortDirection = null,
  onSort,
  ...props
}: React.ThHTMLAttributes<HTMLTableCellElement> & {
  sortable?: boolean;
  sortDirection?: ArahSort;
  onSort?: () => void;
}) {
  return (
    <th
      scope="col"
      className={cn("px-4 py-3 font-semibold whitespace-nowrap", className)}
      {...props}
    >
      {sortable ? (
        <button
          type="button"
          onClick={onSort}
          className="inline-flex cursor-pointer items-center gap-1.5 text-left hover:text-fg"
        >
          <span>{children}</span>
          {sortDirection === "asc" ? (
            <ArrowUp className="h-3.5 w-3.5 text-brand" strokeWidth={2} aria-hidden="true" />
          ) : sortDirection === "desc" ? (
            <ArrowDown className="h-3.5 w-3.5 text-brand" strokeWidth={2} aria-hidden="true" />
          ) : (
            <ArrowUpDown
              className="h-3.5 w-3.5 text-fg-muted"
              strokeWidth={2}
              aria-hidden="true"
            />
          )}
        </button>
      ) : (
        children
      )}
    </th>
  );
}

export function TableCell({
  className,
  ...props
}: React.TdHTMLAttributes<HTMLTableCellElement>) {
  return <td className={cn("px-4 py-3 align-middle", className)} {...props} />;
}

/**
 * Footer pagination di dalam kartu tabel (DESIGN.md §3):
 * "Menampilkan 1–8 dari 128" + ‹ 1 2 3 … 16 ›.
 */
export function Pagination({
  halaman,
  totalHalaman,
  mulai,
  selesai,
  totalItem,
  onPindah,
  className,
}: {
  halaman: number;
  totalHalaman: number;
  mulai: number;
  selesai: number;
  totalItem: number;
  onPindah?: (halaman: number) => void;
  className?: string;
}) {
  const daftarHalaman = buatDaftarHalaman(halaman, totalHalaman);

  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 text-[13px] text-fg-muted",
        className,
      )}
    >
      <p>
        Menampilkan <span className="font-medium text-fg">{mulai}–{selesai}</span>{" "}
        dari <span className="font-medium text-fg">{totalItem}</span>
      </p>

      <nav aria-label="Navigasi halaman" className="flex items-center gap-1">
        <button
          type="button"
          disabled={halaman <= 1}
          onClick={() => onPindah?.(halaman - 1)}
          aria-label="Halaman sebelumnya"
          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-control border border-border-control bg-card text-fg hover:bg-subtle disabled:cursor-not-allowed disabled:border-border disabled:text-fg-muted disabled:opacity-50"
        >
          <ChevronLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
        </button>

        {daftarHalaman.map((item, idx) =>
          item === "…" ? (
            <span
              key={`ellipsis-${idx}`}
              className="inline-flex h-8 w-8 items-center justify-center text-fg-muted"
            >
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => onPindah?.(item)}
              aria-current={item === halaman ? "page" : undefined}
              className={cn(
                "inline-flex h-8 min-w-8 cursor-pointer items-center justify-center rounded-control px-2 text-[13px] font-medium transition-colors",
                item === halaman
                  ? "bg-brand text-fg-inverse"
                  : "border border-border-control bg-card text-fg hover:bg-subtle",
              )}
            >
              {item}
            </button>
          ),
        )}

        <button
          type="button"
          disabled={halaman >= totalHalaman}
          onClick={() => onPindah?.(halaman + 1)}
          aria-label="Halaman berikutnya"
          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-control border border-border-control bg-card text-fg hover:bg-subtle disabled:cursor-not-allowed disabled:border-border disabled:text-fg-muted disabled:opacity-50"
        >
          <ChevronRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
        </button>
      </nav>
    </div>
  );
}

function buatDaftarHalaman(
  halaman: number,
  total: number,
): Array<number | "…"> {
  if (total <= 5) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const hasil: Array<number | "…"> = [1];
  if (halaman > 3) hasil.push("…");
  const awal = Math.max(2, halaman - 1);
  const akhir = Math.min(total - 1, halaman + 1);
  for (let i = awal; i <= akhir; i++) {
    hasil.push(i);
  }
  if (halaman < total - 2) hasil.push("…");
  hasil.push(total);
  return hasil;
}
