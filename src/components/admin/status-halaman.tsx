import * as React from "react";
import { cn } from "@/lib/cn";
import { KELAS_KARTU } from "./halaman-admin";

/** Kartu tengah untuk keadaan halaman admin (gagal memuat, tidak ditemukan). */
export function StatusHalaman({
  ikon,
  nada,
  judul,
  pesan,
  children,
}: {
  ikon: React.ReactNode;
  nada: "bahaya" | "netral";
  judul: string;
  pesan: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <section className={cn(KELAS_KARTU, "w-full max-w-md px-6 py-8 text-center")}>
        <span
          className={cn(
            "mx-auto mb-4 grid h-12 w-12 place-items-center rounded-full",
            nada === "bahaya" ? "bg-status-bahaya-bg text-status-bahaya-fg" : "bg-subtle text-fg-muted-strong",
          )}
          aria-hidden="true"
        >
          {ikon}
        </span>
        <h1 className="text-[20px] font-bold text-fg">{judul}</h1>
        <p className="mt-1.5 text-[14px] leading-relaxed text-fg-muted-strong">{pesan}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">{children}</div>
      </section>
    </div>
  );
}
