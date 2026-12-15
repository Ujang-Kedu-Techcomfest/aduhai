import { Suspense } from "react";
import { redirect } from "next/navigation";

/** Verifikasi Perbaikan kini bagian dari Laporanku (filter "Perlu Dinilai"); alamat lama tetap berfungsi. */
async function AlihKeLaporanku({ searchParams }: { searchParams: Promise<{ kode?: string }> }): Promise<never> {
  const { kode } = await searchParams;
  return redirect(`/warga/laporanku?tab=nilai${typeof kode === "string" && kode ? `&kode=${encodeURIComponent(kode)}` : ""}`);
}

export default function HalamanVerifikasiPerbaikan({
  searchParams,
}: {
  searchParams: Promise<{ kode?: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <AlihKeLaporanku searchParams={searchParams} />
    </Suspense>
  );
}
