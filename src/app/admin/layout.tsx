import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { AdminShell } from "@/components/admin/admin-shell";
import { Skeleton } from "@/components/ui";
import { ambilBadgeAdmin } from "./badge-admin";
import { listKantorOpdPeta, listLokasiPeta } from "@/server/dal/admin-kelola";
import { PenyediaKantorOpd } from "@/components/peta/kantor-opd";
import { PenyediaLokasiPenting } from "@/components/admin/lokasi-penting-peta";

/**
 * Shell admin (sidebar + topbar) dipasang sekali di layout agar tetap tampil saat berpindah menu;
 * hanya isi halaman yang menampilkan skeleton selagi datanya dimuat.
 */
async function ShellAdmin({ children }: { children: React.ReactNode }) {
  await connection();
  const sesi = await requireRole("admin");
  const [{ badge, jumlahNotifikasi }, lokasi, kantor] = await Promise.all([
    ambilBadgeAdmin(sesi),
    listLokasiPeta(sesi).catch(() => []),
    listKantorOpdPeta(sesi).catch(() => []),
  ]);
  return (
    <AdminShell nama={sesi.nama} badge={badge} jumlahNotifikasi={jumlahNotifikasi}>
      <PenyediaKantorOpd daftar={kantor} opdSendiriId={null}>
        <PenyediaLokasiPenting lokasi={lokasi}>{children}</PenyediaLokasiPenting>
      </PenyediaKantorOpd>
    </AdminShell>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<KerangkaShell />}>
      <ShellAdmin>{children}</ShellAdmin>
    </Suspense>
  );
}

/** Kerangka instan selagi sesi & badge dimuat: bentuk sama dengan AdminShell agar tidak tampak putih/meloncat. */
function KerangkaShell() {
  return (
    <div className="flex min-h-dvh bg-page" aria-busy="true" aria-label="Memuat">
      <aside className="hidden w-[248px] shrink-0 flex-col gap-6 border-r border-border bg-card px-4 py-4 lg:flex">
        <div className="flex items-center gap-3">
          <Skeleton className="h-10 w-10 rounded-control" />
          <div className="flex flex-col gap-1.5">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
        {[4, 2, 3].map((n, g) => (
          <div key={g} className="flex flex-col gap-2">
            <Skeleton className="mb-1 h-3 w-24" />
            {Array.from({ length: n }, (_, i) => (
              <Skeleton key={i} className="h-9 w-full rounded-control" />
            ))}
          </div>
        ))}
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-16 items-center justify-end gap-3 border-b border-border bg-card px-6">
          <Skeleton className="h-10 w-10 rounded-control" />
          <Skeleton className="h-10 w-44 rounded-control" />
          <Skeleton className="h-10 w-48 rounded-control" />
        </div>
        <div className="flex flex-col gap-6 px-4 py-5 md:px-6 md:py-6 lg:px-8 lg:pb-8 lg:pt-6">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-9 w-56" />
            <Skeleton className="h-5 w-96 max-w-full" />
          </div>
          <Skeleton className="h-28 rounded-card" />
          <Skeleton className="h-80 rounded-card" />
        </div>
      </div>
    </div>
  );
}
