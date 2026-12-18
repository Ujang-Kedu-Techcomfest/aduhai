import { Skeleton } from "@/components/ui";
import { TataDetail } from "./kartu-detail";

/** Kerangka muat halaman detail; susunannya sama dengan `TataDetail` supaya isi tidak melompat. */
export function KerangkaDetail({ panel = false }: { /** Di dalam panel bersidebar: jarak tepi sudah dari shell. */ panel?: boolean }) {
  const kolom = (
    <>
      <Skeleton className="h-[420px] rounded-large" />
      <Skeleton className="h-60 rounded-large" />
    </>
  );
  return (
    <div className={panel ? "space-y-6" : "wadah space-y-6 py-7 sm:py-9"} aria-busy="true" aria-label="Memuat detail">
      <div className="space-y-2">
        <Skeleton className="h-5 w-44" />
        <Skeleton className="h-9 w-72 max-w-full" />
        <Skeleton className="h-5 w-56" />
      </div>
      <TataDetail kiri={kolom} kanan={kolom} />
    </div>
  );
}
