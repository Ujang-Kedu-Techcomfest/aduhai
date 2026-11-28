import { Suspense } from "react";
import { requireRole } from "@/server/auth";
import { MENU_PETUGAS_DESKTOP, ShellPanel } from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle, Skeleton } from "@/components/ui";

// Guard ada di page (bukan hanya layout): layout tidak mengontrol render segmen page.
// Komponen yang membaca sesi harus di dalam Suspense (Cache Components).
async function Isi() {
  const sesi = await requireRole("petugas");

  return (
    <ShellPanel
      tema="gelap"
      grupMenu={MENU_PETUGAS_DESKTOP}
      berandaHref="/petugas"
      namaPengguna={sesi.nama}
      subjudulPengguna="Petugas Lapangan"
      hrefProfil="/petugas/profil"
      hrefNotifikasi="/petugas/notifikasi"
      tampilkanBottomNavHp
    >
      <div className="mx-auto max-w-5xl space-y-6">
        <h1 className="text-[28px] font-bold tracking-tight text-fg">
          Beranda Petugas Lapangan
        </h1>
        <Card>
          <CardHeader>
            <CardTitle>Daftar Tugas Hari Ini</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[14px] text-fg-muted">
              Selamat datang, {sesi.nama}. Shell Petugas Lapangan (Desktop +
              Bottom Nav HP) sudah aktif.
            </p>
          </CardContent>
        </Card>
      </div>
    </ShellPanel>
  );
}

export default function BerandaPetugas() {
  return (
    <Suspense
      fallback={
        <div className="p-8">
          <Skeleton className="h-32 w-full" />
        </div>
      }
    >
      <Isi />
    </Suspense>
  );
}
