import * as React from "react";
import { Inbox } from "lucide-react";
import { cn } from "@/lib/cn";

/** Tampilan kosong standar untuk daftar atau panel tanpa data (AUDIT.md H3). */
export function EmptyState({
  ikon,
  judul,
  deskripsi,
  aksi,
  className,
}: {
  ikon?: React.ReactNode;
  judul: string;
  deskripsi?: string;
  aksi?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-card border border-dashed border-border bg-card px-6 py-12 text-center",
        className,
      )}
    >
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-subtle text-fg-muted">
        {ikon ?? <Inbox className="h-5 w-5" strokeWidth={2} aria-hidden="true" />}
      </div>
      <p className="text-[15px] font-semibold text-fg">{judul}</p>
      {deskripsi && (
        <p className="mt-1 max-w-md text-[13px] text-fg-muted">{deskripsi}</p>
      )}
      {aksi && <div className="mt-4">{aksi}</div>}
    </div>
  );
}
