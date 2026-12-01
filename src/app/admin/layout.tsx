import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { AdminShell } from "@/components/admin/admin-shell";
import { ambilBadgeAdmin } from "./badge-admin";

/**
 * Shell admin (sidebar + topbar) dipasang sekali di layout agar tetap tampil saat berpindah menu;
 * hanya isi halaman yang menampilkan skeleton selagi datanya dimuat.
 */
async function ShellAdmin({ children }: { children: React.ReactNode }) {
  await connection();
  const sesi = await requireRole("admin");
  const { badge, jumlahNotifikasi } = await ambilBadgeAdmin(sesi);
  return (
    <AdminShell nama={sesi.nama} badge={badge} jumlahNotifikasi={jumlahNotifikasi}>
      {children}
    </AdminShell>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-page" />}>
      <ShellAdmin>{children}</ShellAdmin>
    </Suspense>
  );
}
