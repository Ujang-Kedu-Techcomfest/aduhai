import { redirect } from "next/navigation";

/** Verifikasi Perbaikan kini bagian dari Laporanku (filter "Perlu Dinilai"); alamat lama tetap berfungsi. */
export default async function HalamanVerifikasiPerbaikan({
  searchParams,
}: {
  searchParams: Promise<{ kode?: string }>;
}) {
  const { kode } = await searchParams;
  redirect(`/warga/laporanku?tab=nilai${typeof kode === "string" && kode ? `&kode=${encodeURIComponent(kode)}` : ""}`);
}
