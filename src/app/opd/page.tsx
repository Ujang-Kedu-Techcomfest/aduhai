import { Suspense } from "react";
import { requireRole } from "@/server/auth";
import { MENU_OPERATOR, ShellPanel } from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle, Skeleton } from "@/components/ui";

// Guard ada di page (bukan hanya layout): layout tidak mengontrol render segmen page.
// Komponen yang membaca sesi harus di dalam Suspense (Cache Components).
async function Isi() {
  const sesi = await requireRole("operator");

  return (
    <ShellPanel
      tema="gelap"
      grupMenu={MENU_OPERATOR}
      berandaHref="/opd"
      namaPengguna={sesi.nama}
      subjudulPengguna="Operator OPD"
      hrefProfil="/opd/profil"
      hrefNotifikasi="/opd/notifikasi"
      singkatanOpd="DPU"
    >
      <div className="mx-auto max-w-6xl space-y-6">
        <h1 className="text-[28px] font-bold tracking-tight text-fg">
          Beranda Operator OPD
        </h1>
        <Card>
          <CardHeader>
            <CardTitle>Ringkasan Tugas Dinas</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[14px] text-fg-muted">
              Selamat datang, {sesi.nama}. Shell Operator OPD dengan sidebar
              navy gelap sudah aktif.
            </p>
          </CardContent>
        </Card>
      </div>
    </ShellPanel>
  );
}

export default function BerandaOpd() {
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
