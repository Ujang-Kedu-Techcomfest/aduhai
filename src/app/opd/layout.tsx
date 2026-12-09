import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { ringkasShellOperator, type ShellOperator } from "@/server/dal/opd-tampilan";
import { OpdShell } from "@/components/opd/opd-shell";
import { Skeleton } from "@/components/ui";
import { listKantorOpdPeta, listLokasiPeta, type KantorOpdPeta, type LokasiPeta } from "@/server/dal/admin-kelola";
import { PenyediaKantorOpd } from "@/components/peta/kantor-opd";
import { PenyediaLokasiPenting } from "@/components/admin/lokasi-penting-peta";

/**
 * Shell Operator OPD dipasang sekali di layout agar sidebar tetap tampil saat berpindah menu;
 * hanya isi halaman yang menampilkan skeleton. Setiap page tetap memanggil `requireRole` sendiri.
 */
async function ShellOperator({ children }: { children: React.ReactNode }) {
  await connection();
  const sesi = await requireRole("operator");
  let data: ShellOperator = { opd: { nama: sesi.nama, singkatan: "OPD" }, badge: { tugasMasuk: 0, tugasAktif: 0, tindakLanjut: 0 }, jumlahNotifikasi: 0 };
  const lokasiP: Promise<LokasiPeta[]> = listLokasiPeta(sesi).catch(() => []);
  const kantorP: Promise<KantorOpdPeta[]> = listKantorOpdPeta(sesi).catch(() => []);
  try {
    data = await ringkasShellOperator(sesi);
  } catch (e) {
    // Badge gagal dihitung tidak boleh memblokir halaman: tampil tanpa angka.
    console.error("[layout-opd] gagal membaca ringkasan shell", e);
  }
  return (
    <OpdShell opd={data.opd} badge={data.badge} jumlahNotifikasi={data.jumlahNotifikasi}>
      <PenyediaKantorOpd daftar={await kantorP} opdSendiriId={sesi.opdId}>
        <PenyediaLokasiPenting lokasi={await lokasiP}>{children}</PenyediaLokasiPenting>
      </PenyediaKantorOpd>
    </OpdShell>
  );
}

export default function OpdLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<KerangkaShell />}>
      <ShellOperator>{children}</ShellOperator>
    </Suspense>
  );
}

/** Kerangka instan (sidebar navy) selagi sesi & badge dimuat, bentuknya sama dengan OpdShell. */
function KerangkaShell() {
  return (
    <div className="flex min-h-dvh bg-page" aria-busy="true" aria-label="Memuat">
      <aside className="hidden w-[248px] shrink-0 flex-col gap-6 bg-gradient-to-b from-sidebar-dark-from to-sidebar-dark-to px-4 py-4 lg:flex">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-control bg-white/15" />
          <div className="flex flex-col gap-1.5">
            <div className="h-4 w-20 rounded bg-white/15" />
            <div className="h-3 w-24 rounded bg-white/10" />
          </div>
        </div>
        {[5, 1, 2].map((n, g) => (
          <div key={g} className="flex flex-col gap-2">
            <div className="mb-1 h-3 w-16 rounded bg-white/10" />
            {Array.from({ length: n }, (_, i) => (
              <div key={i} className="h-9 w-full rounded-control bg-white/10" />
            ))}
          </div>
        ))}
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-16 items-center justify-end gap-3 border-b border-border bg-card px-6">
          <Skeleton className="h-10 w-10 rounded-control" />
          <Skeleton className="h-10 w-52 rounded-control" />
        </div>
        <div className="flex flex-col gap-6 px-4 py-5 md:px-6 md:py-6 lg:px-8 lg:pb-8 lg:pt-6">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-9 w-72" />
            <Skeleton className="h-5 w-96 max-w-full" />
          </div>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-28 rounded-card" />
            ))}
          </div>
          <Skeleton className="h-80 rounded-card" />
        </div>
      </div>
    </div>
  );
}
