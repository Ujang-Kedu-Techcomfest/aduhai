import { Suspense } from "react";
import { requireRole } from "@/server/auth";
import { ShellWarga } from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle, Skeleton } from "@/components/ui";

// Guard ada di page (bukan hanya layout): layout tidak mengontrol render segmen page.
// Komponen yang membaca sesi harus di dalam Suspense (Cache Components).
async function Isi() {
  const sesi = await requireRole("warga");

  return (
    <ShellWarga namaWarga={sesi.nama}>
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <Card variant="welcome" className="p-6">
          <h1 className="text-[26px] font-bold leading-tight">
            Halo, {sesi.nama}
          </h1>
          <p className="mt-1 text-[14px] text-white/80">
            Laporkan kerusakan fasilitas umum dan pantau perbaikannya sampai
            terbukti tuntas.
          </p>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Beranda Warga</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[14px] text-fg-muted">
              Shell Warga (navbar + tombol Lapor + menu profil + footer) sudah
              aktif.
            </p>
          </CardContent>
        </Card>
      </div>
    </ShellWarga>
  );
}

export default function BerandaWarga() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <Skeleton className="h-32 w-full" />
        </div>
      }
    >
      <Isi />
    </Suspense>
  );
}
