import type { KecamatanSemarang } from "@/domain/data-warga";

export { KECAMATAN_SEMARANG, KOTA_KABUPATEN } from "@/domain/data-warga";

/**
 * Kelurahan per kecamatan. Baru sebagian kecamatan; kecamatan lain memakai isian teks bebas.
 * TODO: pindahkan ke tabel wilayah di database bila cakupan diperluas.
 */
export const KELURAHAN_SEMARANG: Partial<Record<KecamatanSemarang, string[]>> = {
  Pedurungan: [
    "Gemah", "Kalicari", "Muktiharjo Kidul", "Palebon", "Pedurungan Kidul", "Pedurungan Lor",
    "Pedurungan Tengah", "Penggaron Kidul", "Plamongan Sari", "Tlogomulyo", "Tlogosari Kulon", "Tlogosari Wetan",
  ],
  Tembalang: [
    "Bulusan", "Jangli", "Kedungmundu", "Kramas", "Mangunharjo", "Meteseh", "Rowosari", "Sambiroto",
    "Sendangguwo", "Sendangmulyo", "Tandang", "Tembalang",
  ],
  Banyumanik: [
    "Banyumanik", "Gedawang", "Jabungan", "Ngesrep", "Padangsari", "Pedalangan", "Pudakpayung",
    "Srondol Kulon", "Srondol Wetan", "Sumurboto", "Tinjomoyo",
  ],
  "Semarang Tengah": [
    "Bangunharjo", "Brumbungan", "Gabahan", "Jagalan", "Karangkidul", "Kauman", "Kembangsari",
    "Kranggan", "Miroto", "Pandansari", "Pekunden", "Pendrikan Kidul", "Pendrikan Lor", "Purwodinatan", "Sekayu",
  ],
  "Semarang Selatan": [
    "Barusari", "Bulustalan", "Lamper Kidul", "Lamper Lor", "Lamper Tengah", "Mugassari", "Peterongan",
    "Pleburan", "Randusari", "Wonodri",
  ],
};
