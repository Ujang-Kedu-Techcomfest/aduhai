import type { KecamatanSemarang } from "@/domain/data-warga";

export { KECAMATAN_SEMARANG, KOTA_KABUPATEN } from "@/domain/data-warga";

/**
 * Daftar kelurahan untuk seluruh 16 kecamatan Kota Semarang.
 */
export const KELURAHAN_SEMARANG: Record<KecamatanSemarang, string[]> = {
  Banyumanik: [
    "Banyumanik", "Gedawang", "Jabungan", "Ngesrep", "Padangsari", "Pedalangan",
    "Pudakpayung", "Srondol Kulon", "Srondol Wetan", "Sumurboto", "Tinjomoyo",
  ],
  Candisari: [
    "Candi", "Jatingaleh", "Jomblang", "Kaliwiru", "Karanganyar Gunung",
    "Tegalsari", "Wonotingal",
  ],
  Gajahmungkur: [
    "Bendan Duwur", "Bendan Ngisor", "Bendungan", "Gajahmungkur",
    "Karangrejo", "Lempongsari", "Petompon", "Sampangan",
  ],
  Gayamsari: [
    "Gayamsari", "Kaligawe", "Pandean Lamper", "Sambirejo",
    "Sawahbesar", "Siwalan", "Tambakrejo",
  ],
  Genuk: [
    "Bangetayu Kulon", "Bangetayu Wetan", "Banjardowo", "Gebangsari",
    "Genuksari", "Karangroto", "Kudu", "Muktiharjo Lor",
    "Penggaron Lor", "Sembungharjo", "Terboyo Kulon", "Terboyo Wetan", "Trimulyo",
  ],
  Gunungpati: [
    "Cepoko", "Gunungpati", "Jatirejo", "Kalisegoro", "Kandri",
    "Mangunsari", "Ngijo", "Nongkosawit", "Pakintelan", "Patemon",
    "Plalangan", "Pongangan", "Sadeng", "Sekaran", "Sukorejo", "Sumurrejo",
  ],
  Mijen: [
    "Bubakan", "Cangkiran", "Jatibarang", "Jatisari", "Karangmalang",
    "Kedungpane", "Mijen", "Ngadirgo", "Pesantren", "Polaman",
    "Purwosari", "Tambangan", "Wonolopo", "Wonoplumbon",
  ],
  Ngaliyan: [
    "Bambankerep", "Bringin", "Gondoriyo", "Kalipancur", "Ngaliyan",
    "Podorejo", "Purwoyoso", "Tambakaji", "Wonosari", "Wates",
  ],
  Pedurungan: [
    "Gemah", "Kalicari", "Muktiharjo Kidul", "Palebon", "Pedurungan Kidul",
    "Pedurungan Lor", "Pedurungan Tengah", "Penggaron Kidul", "Plamongan Sari",
    "Tlogomulyo", "Tlogosari Kulon", "Tlogosari Wetan",
  ],
  "Semarang Barat": [
    "Bojongsalaman", "Bongsari", "Cabean", "Gisikdrono", "Kalibanteng Kidul",
    "Kalibanteng Kulon", "Karangayu", "Kembangarum", "Krapyak", "Krobokan",
    "Manyaran", "Ngemplak Simongan", "Salaman Mloyo", "Tambakharjo",
    "Tawangmas", "Tawangsari",
  ],
  "Semarang Selatan": [
    "Barusari", "Bulustalan", "Lamper Kidul", "Lamper Lor", "Lamper Tengah",
    "Mugassari", "Peterongan", "Pleburan", "Randusari", "Wonodri",
  ],
  "Semarang Tengah": [
    "Bangunharjo", "Brumbungan", "Gabahan", "Jagalan", "Karangkidul",
    "Kauman", "Kembangsari", "Kranggan", "Miroto", "Pandansari",
    "Pekunden", "Pendrikan Kidul", "Pendrikan Lor", "Purwodinatan", "Sekayu",
  ],
  "Semarang Timur": [
    "Bugangan", "Karangtempel", "Karangturi", "Kebonagung", "Kemijen",
    "Mlatibaru", "Mlatiharjo", "Rejomulyo", "Rejosari", "Sarirejo",
  ],
  "Semarang Utara": [
    "Bandarharjo", "Bulu Lor", "Dadapsari", "Kuningan", "Panggung Kidul",
    "Panggung Lor", "Plombokan", "Purwosari", "Tanjung Mas",
  ],
  Tembalang: [
    "Bulusan", "Jangli", "Kedungmundu", "Kramas", "Mangunharjo",
    "Meteseh", "Rowosari", "Sambiroto", "Sendangguwo", "Sendangmulyo",
    "Tandang", "Tembalang",
  ],
  Tugu: [
    "Jerakah", "Karanganyar", "Mangkang Kulon", "Mangkang Wetan",
    "Mangunharjo", "Randugarut", "Tugurejo",
  ],
};
