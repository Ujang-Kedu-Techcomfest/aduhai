import { Suspense } from "react";
import { listAduanPublik } from "@/server/dal/publik";
import { ShellPublik } from "@/components/layout";
import { Card, CardContent, CardHeader, CardTitle, Skeleton, StatusBadge } from "@/components/ui";

async function DaftarAduan() {
  const daftar = await listAduanPublik(5);
  return (
    <ul className="divide-y divide-border">
      {daftar.map((a) => (
        <li
          key={a.kode}
          className="flex flex-wrap items-center justify-between gap-2 py-3 text-[14px]"
        >
          <div>
            <span className="font-mono font-semibold text-brand">{a.kode}</span>
            <span className="mx-2 text-fg-muted">·</span>
            <span className="font-medium text-fg">{a.kategoriNama}</span>
            <p className="text-[12px] text-fg-muted">{a.alamat ?? "-"}</p>
          </div>
          <StatusBadge status={a.status} />
        </li>
      ))}
    </ul>
  );
}

export default function Beranda() {
  return (
    <ShellPublik>
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <Card variant="welcome" className="p-6">
          <h1 className="text-[28px] font-bold leading-tight">
            Pantau Perbaikan Infrastruktur Kota Semarang
          </h1>
          <p className="mt-2 max-w-2xl text-[14px] text-white/85">
            Laporkan kerusakan fasilitas umum, pantau tindak lanjut dinas, dan
            pastikan hasilnya terbukti tuntas.
          </p>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Pengaduan Terbaru</CardTitle>
          </CardHeader>
          <CardContent>
            <Suspense fallback={<Skeleton className="h-32 w-full" />}>
              <DaftarAduan />
            </Suspense>
          </CardContent>
        </Card>
      </div>
    </ShellPublik>
  );
}
