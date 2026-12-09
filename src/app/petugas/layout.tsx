import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { ringkasShellPetugas, type ShellPetugasData } from "@/server/dal/petugas-tampilan";
import { PetugasShell } from "@/components/petugas/petugas-shell";
import { Skeleton } from "@/components/ui";
import { listKantorOpdPeta, listLokasiPeta, type KantorOpdPeta, type LokasiPeta } from "@/server/dal/admin-kelola";
import { PenyediaKantorOpd } from "@/components/peta/kantor-opd";
import { PenyediaLokasiPenting } from "@/components/admin/lokasi-penting-peta";

/**
 * Shell Petugas Lapangan dipasang sekali di layout agar sidebar desktop & bottom nav HP
 * tetap stabil saat berpindah halaman. Setiap page tetap memanggil `requireRole("petugas")` sendiri.
 */
async function MuatShellPetugas({ children }: { children: React.ReactNode }) {
  await connection();
  const sesi = await requireRole("petugas");
  let data: ShellPetugasData = {
    userId: sesi.id,
    nama: sesi.nama,
    opd: { nama: "Dinas Terkait", singkatan: "OPD" },
    wilayahNama: null,
    badge: { tugasAktif: 0, tindakLanjut: 0 },
    jumlahNotifikasi: 0,
  };
  const lokasiP: Promise<LokasiPeta[]> = listLokasiPeta(sesi).catch(() => []);
  const kantorP: Promise<KantorOpdPeta[]> = listKantorOpdPeta(sesi).catch(() => []);
  try {
    data = await ringkasShellPetugas(sesi);
  } catch (e) {
    console.error("[layout-petugas] gagal membaca ringkasan shell", e);
  }
  return (
    <PetugasShell awal={data}>
      <PenyediaKantorOpd daftar={await kantorP} opdSendiriId={sesi.opdId}>
        <PenyediaLokasiPenting lokasi={await lokasiP}>{children}</PenyediaLokasiPenting>
      </PenyediaKantorOpd>
    </PetugasShell>
  );
}

export default function PetugasLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<KerangkaShellPetugas />}>
      <MuatShellPetugas>{children}</MuatShellPetugas>
    </Suspense>
  );
}

function KerangkaShellPetugas() {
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
        {[4, 1].map((n, g) => (
          <div key={g} className="flex flex-col gap-2">
            <div className="mb-1 h-3 w-20 rounded bg-white/10" />
            {Array.from({ length: n }, (_, i) => (
              <div key={i} className="h-9 w-full rounded-control bg-white/10" />
            ))}
          </div>
        ))}
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="hidden h-16 items-center justify-end gap-3 border-b border-border bg-card px-6 lg:flex">
          <Skeleton className="h-10 w-10 rounded-control" />
          <Skeleton className="h-10 w-52 rounded-control" />
        </div>
        <div className="flex flex-col gap-4 px-4 py-5 lg:px-8 lg:py-6">
          <Skeleton className="h-44 rounded-card lg:h-28" />
          <Skeleton className="h-64 rounded-card" />
          <Skeleton className="h-44 rounded-card" />
        </div>
      </div>
    </div>
  );
}
