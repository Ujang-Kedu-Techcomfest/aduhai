/**
 * Batas waktu disposisi (hari) untuk aduan: aduan Kritis (skor >= ambang kritis saat disposisi) mendapat setengah
 * batas kategori, dibulatkan ke atas, minimal 1 hari. Selain itu batas kategori penuh. Hanya untuk target BAWAAN;
 * target eksplisit dari admin tidak diubah.
 */
export function hariBatasDisposisi(batasKategoriHari: number, skor: number, ambangKritis: number): number {
  if (skor < ambangKritis) return batasKategoriHari;
  return Math.max(1, Math.ceil(batasKategoriHari / 2));
}
