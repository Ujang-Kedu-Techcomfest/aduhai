import { Suspense } from "react";
import { requireRole } from "@/server/auth";
import { MENU_ADMIN, ShellPanel } from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle, Skeleton } from "@/components/ui";

// Guard ada di page (bukan hanya layout): layout tidak mengontrol render segmen page.
// Komponen yang membaca sesi harus di dalam Suspense (Cache Components).
async function Isi() {
  const sesi = await requireRole("admin");

  return (
    <ShellPanel
      tema="terang"
      grupMenu={MENU_ADMIN}
      berandaHref="/admin"
      namaPengguna={sesi.nama}
      subjudulPengguna="Admin · Diskominfo"
      hrefProfil="/admin/profil"
      hrefNotifikasi="/admin/notifikasi"
      tampilkanPapanPublik
    >
      <div className="mx-auto max-w-6xl space-y-6">
        <Card variant="welcome" className="p-6">
          <h1 className="text-[26px] font-bold leading-tight">
            Selamat datang, {sesi.nama}
          </h1>
          <p className="mt-1 text-[14px] text-white/80">
            Dashboard Admin Kota · Kota Semarang
          </p>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Ringkasan Operasional</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[14px] text-fg-muted">
              Shell Admin Kota sudah aktif. Konten Dashboard, Laporan Masuk,
              Daftar Aduan, dan Verifikasi Bukti akan diisi pada tahap berikutnya.
            </p>
          </CardContent>
        </Card>
      </div>
    </ShellPanel>
  );
}

export default function BerandaAdmin() {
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
