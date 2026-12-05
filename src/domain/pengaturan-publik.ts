/** Kunci pengaturan yang mengubah tampilan/hasil hitung halaman publik (tingkat, skor, jam berhenti). */
const KUNCI_PUBLIK: ReadonlySet<string> = new Set([
  "ambangKritis", "ambangTinggi", "ambangSedang",
  "bobotKeparahan", "bobotLokasiPenting", "bobotPelapor", "bobotUmur",
  "jamBerhentiSaatCek",
]);

export function memengaruhiTampilanPublik(kunciBerubah: readonly string[]): boolean {
  return kunciBerubah.some((k) => KUNCI_PUBLIK.has(k));
}
