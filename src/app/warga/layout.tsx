import { Suspense } from "react";
import { connection } from "next/server";
import { requireRole } from "@/server/auth";
import { FooterWarga, NavbarWarga } from "@/components/warga";
import { ambilBadgeWarga } from "./badge-warga";

/** Nama & badge notifikasi dibaca per permintaan; layout tetap terpasang saat pindah menu sehingga navbar tidak berkedip. */
async function NavbarWargaDinamis() {
  await connection();
  const sesi = await requireRole("warga");
  const { jumlahNotifikasi } = await ambilBadgeWarga(sesi);
  return <NavbarWarga namaWarga={sesi.nama} jumlahNotifikasi={jumlahNotifikasi} />;
}

/**
 * Layout bersama semua halaman warga (selaras dengan layout tamu): navbar & footer dipasang sekali di sini.
 * Fallback navbar berbentuk sama (tanpa nama & badge) agar tidak ada kerangka abu-abu saat pertama dimuat.
 */
export default function LayoutWarga({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-page">
      <Suspense fallback={<NavbarWarga namaWarga="" />}>
        <NavbarWargaDinamis />
      </Suspense>
      <div className="flex flex-1 flex-col">{children}</div>
      <FooterWarga />
    </div>
  );
}
