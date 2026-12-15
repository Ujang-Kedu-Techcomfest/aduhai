import type { KodeKategori } from "@/domain/kategori";
import { pisahJenisKerusakan } from "@/lib/jenis-kerusakan";
import type { LokasiPeta } from "@/server/dal/admin-kelola";
import type { DetailVerifikasiPerbaikan } from "@/server/dal/tanggapan";
import { CONTOH_SEMUA_ADUAN } from "./data-contoh-aduan";
import {
  ekstrakKecamatan,
  formatWaktuIndonesia,
  koordinatUntukId,
} from "./detail-aduan-helper";

export interface OpsiKategoriLaporan {
  kode: KodeKategori;
  nama: string;
  jenisKerusakan: string[];
  contohDeskripsi: string;
}

export const DAFTAR_KATEGORI_LAPORAN: OpsiKategoriLaporan[] = [
  {
    kode: "jalan_jembatan",
    nama: "Jalan & Jembatan",
    jenisKerusakan: [
      "Jalan Berlubang",
      "Jalan berlubang & retak buaya",
      "Aspal Amblas",
      "Jembatan Retak",
    ],
    contohDeskripsi:
      "Lubang aspal berdiameter sekitar 60 cm dengan tepi pecah di lajur kiri jalan. Berisiko membahayakan pengendara motor saat hujan atau malam hari.",
  },
  {
    kode: "drainase",
    nama: "Drainase & Saluran",
    jenisKerusakan: [
      "Saluran Tersumbat",
      "Penutup Gorong-Gorong Hilang",
      "Drainase Rusak",
    ],
    contohDeskripsi:
      "Saluran air tersumbat endapan lumpur dan sampah sehingga air meluap ke badan jalan saat hujan turun.",
  },
  {
    kode: "trotoar",
    nama: "Trotoar",
    jenisKerusakan: [
      "Ubin Trotoar Terangkat & Pecah",
      "Akses Trotoar Terhalang",
      "Kerb Trotoar Rusak",
    ],
    contohDeskripsi:
      "Paving dan ubin pemandu trotoar terangkat serta pecah, menyulitkan akses pejalan kaki dan pengguna kursi roda.",
  },
  {
    kode: "lampu_penerangan",
    nama: "Lampu Penerangan",
    jenisKerusakan: [
      "Lampu PJU Padam",
      "Tiang Lampu Jalan Miring",
      "Jaringan PJU Mati Berurutan",
    ],
    contohDeskripsi:
      "Lampu penerangan jalan umum padam di sepanjang sekitar 100 meter sehingga kondisi ruas jalan gelap saat malam hari.",
  },
  {
    kode: "rambu_marka",
    nama: "Rambu & Marka",
    jenisKerusakan: [
      "Marka Zebra Cross Pudar",
      "Rambu Lalu Lintas Roboh",
      "Cermin Tikungan Rusak",
    ],
    contohDeskripsi:
      "Marka penyeberangan jalan sudah memudar dan sulit terlihat pengendara, berisiko bagi pejalan kaki.",
  },
  {
    kode: "pohon_taman",
    nama: "Pohon & Taman",
    jenisKerusakan: [
      "Pohon Tumbang",
      "Dahan Pohon Rawan Patah",
      "Akar Pohon Merusak Jalan",
    ],
    contohDeskripsi:
      "Dahan pohon berukuran besar patah dan menjuntai rendah di atas jalur kendaraan serta trotoar.",
  },
  {
    kode: "halte",
    nama: "Halte",
    jenisKerusakan: [
      "Atap Halte Bocor & Kursi Rusak",
      "Kaca Pelindung Halte Pecah",
      "Lantai Halte Berlubang",
    ],
    contohDeskripsi:
      "Atap pelindung halte bocor dan sebagian tempat duduk penumpang rusak sehingga kurang nyaman digunakan warga.",
  },
  {
    kode: "taman_bermain",
    nama: "Taman Bermain",
    jenisKerusakan: [
      "Ayunan Anak Patah & Berkarat",
      "Perosotan Taman Rusak",
      "Lantai Area Bermain Retak",
    ],
    contohDeskripsi:
      "Peralatan permainan anak mengalami karat berat dan sambungan patah sehingga tidak aman digunakan.",
  },
];

export type FolderGaleri = "kamera" | "unduhan" | "semua";

export interface ItemGaleriContoh {
  id: string;
  nama: string;
  folder: Exclude<FolderGaleri, "semua">;
  kategoriKode: KodeKategori;
  jenisKerusakan: string;
  tingkatKeparahan: 1 | 2 | 3 | 4 | 5;
  deskripsiAi: string;
  lokasiDefault: string;
  lat: number;
  lng: number;
  dataUrl: string;
}

/**
 * Menghasilkan ilustrasi foto lapangan SVG data URL agar pratinjau galeri dan kamera
 * tampil realistis tanpa bergantung aset eksternal atau jaringan.
 */
function buatSvgFotoLapangan({
  judul,
  warnaLangit,
  warnaPermukaan,
  aksen,
  varian,
}: {
  judul: string;
  warnaLangit: string;
  warnaPermukaan: string;
  aksen: string;
  varian: "lubang" | "lampu" | "drainase" | "pohon" | "trotoar" | "halte";
}): string {
  let detailSvg = "";
  if (varian === "lubang") {
    detailSvg = `
      <ellipse cx="320" cy="240" rx="145" ry="68" fill="#3B3A38"/>
      <ellipse cx="322" cy="244" rx="122" ry="52" fill="#262523"/>
      <path d="M190 232 Q250 198 330 205 Q410 212 446 246 Q390 278 300 282 Q216 276 190 232Z" fill="#57534E" opacity="0.72"/>
      <path d="M120 210 L186 226 M442 248 L525 270 M270 176 L290 198" stroke="#1C1917" stroke-width="3" stroke-linecap="round"/>
      <circle cx="285" cy="242" r="8" fill="#78716C"/>
      <circle cx="348" cy="250" r="11" fill="#78716C"/>
      <circle cx="315" cy="226" r="6" fill="#A8A29E"/>
    `;
  } else if (varian === "lampu") {
    detailSvg = `
      <rect x="0" y="210" width="640" height="190" fill="#334155"/>
      <rect x="308" y="45" width="14" height="240" fill="#64748B"/>
      <path d="M315 55 Q375 45 405 78" fill="none" stroke="#64748B" stroke-width="10" stroke-linecap="round"/>
      <ellipse cx="408" cy="84" rx="26" ry="12" fill="#1E293B"/>
      <circle cx="408" cy="90" r="10" fill="#475569"/>
      <path d="M90 360 L260 220 M550 360 L380 220" stroke="#94A3B8" stroke-width="4" stroke-dasharray="14 12" opacity="0.55"/>
    `;
  } else if (varian === "drainase") {
    detailSvg = `
      <rect x="0" y="210" width="640" height="190" fill="#475569"/>
      <rect x="135" y="190" width="370" height="120" rx="8" fill="#1E293B"/>
      <rect x="148" y="205" width="344" height="90" rx="4" fill="#0F172A"/>
      <path d="M160 265 Q240 245 320 268 Q400 288 480 260 L480 295 L160 295 Z" fill="#92400E" opacity="0.75"/>
      <rect x="180" y="205" width="14" height="90" fill="#64748B"/>
      <rect x="240" y="205" width="14" height="90" fill="#64748B"/>
      <rect x="360" y="205" width="14" height="90" fill="#64748B"/>
    `;
  } else if (varian === "pohon") {
    detailSvg = `
      <rect x="0" y="240" width="640" height="160" fill="#52525B"/>
      <path d="M110 260 L460 155 L475 186 L125 292 Z" fill="#5C4033"/>
      <circle cx="455" cy="145" r="58" fill="#15803D"/>
      <circle cx="510" cy="168" r="46" fill="#166534"/>
      <circle cx="405" cy="165" r="42" fill="#22C55E" opacity="0.85"/>
    `;
  } else if (varian === "trotoar") {
    detailSvg = `
      <rect x="0" y="160" width="640" height="240" fill="#CBD5E1"/>
      <path d="M0 240 L640 240 M0 310 L640 310 M160 160 L160 400 M320 160 L320 400 M480 160 L480 400" stroke="#94A3B8" stroke-width="3"/>
      <polygon points="180,235 310,220 326,298 175,305" fill="#94A3B8" stroke="#475569" stroke-width="3"/>
      <polygon points="325,245 462,258 450,315 322,302" fill="#EAB308" opacity="0.8"/>
    `;
  } else {
    detailSvg = `
      <rect x="0" y="255" width="640" height="145" fill="#64748B"/>
      <rect x="135" y="110" width="370" height="16" rx="4" fill="#0F2C59"/>
      <rect x="165" y="126" width="14" height="140" fill="#334155"/>
      <rect x="460" y="126" width="14" height="140" fill="#334155"/>
      <rect x="200" y="218" width="240" height="14" rx="4" fill="#B45309"/>
      <path d="M210 126 L265 182 L225 220" stroke="#94A3B8" stroke-width="3" fill="none"/>
    `;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400" width="640" height="400">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${warnaLangit}"/>
        <stop offset="52%" stop-color="${warnaPermukaan}"/>
        <stop offset="100%" stop-color="#4B5563"/>
      </linearGradient>
    </defs>
    <rect width="640" height="400" fill="url(#bg)"/>
    <ellipse cx="320" cy="215" rx="340" ry="180" fill="${aksen}" opacity="0.16"/>
    ${detailSvg}
    <rect x="16" y="16" width="${Math.min(280, judul.length * 8 + 36)}" height="28" rx="6" fill="rgba(15,44,89,0.72)"/>
    <text x="28" y="34" font-family="sans-serif" font-size="13" font-weight="600" fill="#F8FAFC">${judul}</text>
  </svg>`;

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

export const CONTOH_GALERI_PERANGKAT: ItemGaleriContoh[] = [
  {
    id: "gal-1",
    nama: "Jalan Berlubang Pandanaran",
    folder: "kamera",
    kategoriKode: "jalan_jembatan",
    jenisKerusakan: "Jalan berlubang & retak buaya",
    tingkatKeparahan: 4,
    deskripsiAi:
      "Lubang aspal berdiameter sekitar 60 cm dengan tepi pecah di lajur kiri Jl. Pandanaran. Berisiko membahayakan pengendara motor saat hujan atau malam hari.",
    lokasiDefault: "Jl. Pandanaran No.45, Pekunden, Kec. Semarang Tengah",
    lat: -7.0014,
    lng: 110.4281,
    dataUrl: buatSvgFotoLapangan({
      judul: "IMG_20261120_1424.jpg",
      warnaLangit: "#9CA3AF",
      warnaPermukaan: "#6B7280",
      aksen: "#1F2937",
      varian: "lubang",
    }),
  },
  {
    id: "gal-2",
    nama: "Lampu PJU Padam Tembalang",
    folder: "kamera",
    kategoriKode: "lampu_penerangan",
    jenisKerusakan: "Lampu PJU Padam",
    tingkatKeparahan: 3,
    deskripsiAi:
      "Lampu PJU mati sepanjang sekitar 100 meter di ruas Jl. Prof. Soedarto, menyebabkan jalan gelap pada malam hari.",
    lokasiDefault: "Jl. Prof. Soedarto, Tembalang, Kota Semarang",
    lat: -7.0528,
    lng: 110.4352,
    dataUrl: buatSvgFotoLapangan({
      judul: "IMG_20261120_1905.jpg",
      warnaLangit: "#0F172A",
      warnaPermukaan: "#1E293B",
      aksen: "#CA8A04",
      varian: "lampu",
    }),
  },
  {
    id: "gal-3",
    nama: "Drainase Tersumbat Pedurungan",
    folder: "kamera",
    kategoriKode: "drainase",
    jenisKerusakan: "Saluran Tersumbat",
    tingkatKeparahan: 4,
    deskripsiAi:
      "Grating saluran air tersumbat endapan dan sampah di tepi jalan sehingga berpotensi menyebabkan genangan saat hujan.",
    lokasiDefault: "Jl. Pedurungan Tengah, Pedurungan, Kota Semarang",
    lat: -7.0116,
    lng: 110.4648,
    dataUrl: buatSvgFotoLapangan({
      judul: "IMG_20261119_1015.jpg",
      warnaLangit: "#94A3B8",
      warnaPermukaan: "#64748B",
      aksen: "#B45309",
      varian: "drainase",
    }),
  },
  {
    id: "gal-4",
    nama: "Dahan Pohon Patah Pandanaran",
    folder: "unduhan",
    kategoriKode: "pohon_taman",
    jenisKerusakan: "Dahan Pohon Rawan Patah",
    tingkatKeparahan: 4,
    deskripsiAi:
      "Dahan pohon besar patah dan menjuntai di atas trotoar serta tepi jalan, berisiko menimpa pejalan kaki atau pengendara.",
    lokasiDefault: "Jl. Pandanaran, Semarang Selatan, Kota Semarang",
    lat: -6.9935,
    lng: 110.4218,
    dataUrl: buatSvgFotoLapangan({
      judul: "WA_IMG_20261118_0930.jpg",
      warnaLangit: "#BAE6FD",
      warnaPermukaan: "#6B7280",
      aksen: "#15803D",
      varian: "pohon",
    }),
  },
  {
    id: "gal-5",
    nama: "Ubin Trotoar Terangkat",
    folder: "unduhan",
    kategoriKode: "trotoar",
    jenisKerusakan: "Ubin Trotoar Terangkat & Pecah",
    tingkatKeparahan: 3,
    deskripsiAi:
      "Ubin trotoar dan ubin pemandu terangkat serta pecah, mengganggu kenyamanan dan keselamatan pejalan kaki.",
    lokasiDefault: "Jl. Imam Barjo, Semarang Selatan, Kota Semarang",
    lat: -6.9951,
    lng: 110.4274,
    dataUrl: buatSvgFotoLapangan({
      judul: "DL_Trotoar_ImamBarjo.jpg",
      warnaLangit: "#CBD5E1",
      warnaPermukaan: "#94A3B8",
      aksen: "#0F2C59",
      varian: "trotoar",
    }),
  },
  {
    id: "gal-6",
    nama: "Atap Halte Rusak",
    folder: "unduhan",
    kategoriKode: "halte",
    jenisKerusakan: "Atap Halte Bocor & Kursi Rusak",
    tingkatKeparahan: 3,
    deskripsiAi:
      "Atap shelter halte bocor dan bangku tunggu penumpang mengalami kerusakan pada sambungan penopang.",
    lokasiDefault: "Jl. Dr. Sutomo, Semarang Selatan, Kota Semarang",
    lat: -6.9904,
    lng: 110.4092,
    dataUrl: buatSvgFotoLapangan({
      judul: "DL_Halte_Sutomo.jpg",
      warnaLangit: "#93C5FD",
      warnaPermukaan: "#64748B",
      aksen: "#0F2C59",
      varian: "halte",
    }),
  },
];

export interface KandidatDuplikat {
  aduanId: string;
  kode: string;
  kategori: string;
  alamat: string;
  jarakMeter: number;
  jumlahPelapor: number;
  dilaporkanPada: string;
  fotoPreviewUrl: string;
}

/** Label keparahan skala 1..5 untuk tampilan badge & sinkronisasi dengan Step 2. */
export function labelTingkatKeparahan(nilai: 1 | 2 | 3 | 4 | 5): string {
  if (nilai <= 2) return "Ringan";
  if (nilai === 3) return "Sedang";
  if (nilai === 4) return "Berat";
  return "Kritis";
}

export function keparahanDariPreset(preset: "ringan" | "sedang" | "berat"): 2 | 3 | 4 {
  if (preset === "ringan") return 2;
  if (preset === "berat") return 4;
  return 3;
}

export function presetDariKeparahan(
  nilai: 1 | 2 | 3 | 4 | 5,
): "ringan" | "sedang" | "berat" {
  if (nilai <= 2) return "ringan";
  if (nilai === 3) return "sedang";
  return "berat";
}

/**
 * Kategori laporan dari database (yang aktif, diatur admin di Pengaturan). Jenis kerusakan = `kategori.deskripsi`
 * (teks dipisah koma, sumber yang sama dengan AI & admin). Daftar bawaan hanya cadangan & sumber contoh deskripsi.
 */
export function susunKategoriLaporan(
  baris: { kode: string; nama: string; deskripsi: string | null }[],
): OpsiKategoriLaporan[] {
  const hasil = baris.map((b) => {
    const bawaan = DAFTAR_KATEGORI_LAPORAN.find((k) => k.kode === b.kode);
    const dariDb = pisahJenisKerusakan(b.deskripsi);
    return {
      kode: b.kode as KodeKategori,
      nama: b.nama,
      jenisKerusakan: dariDb.length ? dariDb : (bawaan?.jenisKerusakan ?? ["Lainnya"]),
      contohDeskripsi: bawaan?.contohDeskripsi ?? "",
    };
  });
  return hasil.length ? hasil : DAFTAR_KATEGORI_LAPORAN;
}

export function cariKategoriByKode(kode: KodeKategori): OpsiKategoriLaporan {
  return (
    DAFTAR_KATEGORI_LAPORAN.find((k) => k.kode === kode) ??
    DAFTAR_KATEGORI_LAPORAN[0]
  );
}

export function cariKategoriByNama(nama: string): OpsiKategoriLaporan {
  const n = nama.trim().toLowerCase();
  return (
    DAFTAR_KATEGORI_LAPORAN.find((k) => k.nama.toLowerCase() === n) ??
    DAFTAR_KATEGORI_LAPORAN[0]
  );
}

export interface DataAwalLaporUlang {
  aduanIdAsal: string;
  kodeAsal: string;
  kategoriKode: KodeKategori;
  kategoriNama: string;
  jenisKerusakan: string;
  alamat: string;
  lat: number;
  lng: number;
  keparahan: 1 | 2 | 3 | 4 | 5;
  deskripsiLama: string;
  fotoUrl: string | null;
  fotoSesudahUrl: string | null;
  opdNama: string | null;
  sisaHari: number;
}

/**
 * Menyusun data awal Step 3 dari database saat warga memilih "Belum beres"
 * di halaman Verifikasi Perbaikan agar seluruh informasi aduan asal otomatis terisi.
 */
export function buatDataLaporUlangAwalDariDb(
  detail: DetailVerifikasiPerbaikan,
  publik?: {
    titik?: { lat: number; lng: number } | null;
    deskripsi?: string | null;
    fotoSebelumUrl?: string | null;
    fotoSesudahUrl?: string | null;
  } | null,
): DataAwalLaporUlang {
  const kat = cariKategoriByNama(detail.kategoriNama);
  const alamat = detail.alamat?.trim() || "Kota Semarang";
  const kec = ekstrakKecamatan(alamat);
  const titikFallback = koordinatUntukId(detail.aduanId, kec);
  const lat = publik?.titik?.lat ?? titikFallback.lat;
  const lng = publik?.titik?.lng ?? titikFallback.lng;
  const keparahan = Math.min(5, Math.max(1, Math.round(detail.keparahan))) as
    | 1
    | 2
    | 3
    | 4
    | 5;

  const sisaHari = detail.batasTanggapan
    ? Math.max(
        0,
        Math.ceil(
          (new Date(detail.batasTanggapan).getTime() - Date.now()) /
            (24 * 60 * 60 * 1000),
        ),
      )
    : 0;

  return {
    aduanIdAsal: detail.aduanId,
    kodeAsal: detail.kode,
    kategoriKode: kat.kode,
    kategoriNama: kat.nama,
    jenisKerusakan: kat.jenisKerusakan[0],
    alamat,
    lat,
    lng,
    keparahan,
    deskripsiLama: publik?.deskripsi?.trim() || "",
    fotoUrl: detail.fotoSebelumUrl ?? publik?.fotoSebelumUrl ?? null,
    fotoSesudahUrl: detail.fotoSesudahUrl ?? publik?.fotoSesudahUrl ?? null,
    opdNama: detail.opdNama,
    sisaHari,
  };
}

export interface TitikLokasiSemarang {
  id: string;
  nama: string;
  alamat: string;
  kecamatan: string;
  lat: number;
  lng: number;
  kategoriLabel?: string;
}

export const LOKASI_PENTING_SEMARANG_FALLBACK: LokasiPeta[] = [
  // Rumah sakit & puskesmas (koordinat OpenStreetMap Semarang)
  { nama: "RSUP Dr. Kariadi", jenis: "rumah_sakit", lat: -6.99331, lng: 110.40664, radiusM: 200 },
  { nama: "RS Telogorejo", jenis: "rumah_sakit", lat: -6.98759, lng: 110.4265, radiusM: 200 },
  { nama: "RS Roemani Muhammadiyah", jenis: "rumah_sakit", lat: -7.001, lng: 110.4283, radiusM: 200 },
  { nama: "RS Nasional Diponegoro", jenis: "rumah_sakit", lat: -7.04759, lng: 110.44362, radiusM: 220 },
  { nama: "RS St. Elisabeth Semarang", jenis: "rumah_sakit", lat: -7.00761, lng: 110.4196, radiusM: 200 },
  { nama: "Puskesmas Pandanaran", jenis: "rumah_sakit", lat: -6.98699, lng: 110.41467, radiusM: 150 },
  { nama: "Puskesmas Halmahera", jenis: "rumah_sakit", lat: -6.99488, lng: 110.43776, radiusM: 150 },
  { nama: "Puskesmas Ngesrep", jenis: "rumah_sakit", lat: -7.03361, lng: 110.41856, radiusM: 150 },
  { nama: "Puskesmas Tlogosari Kulon", jenis: "rumah_sakit", lat: -6.98092, lng: 110.45743, radiusM: 150 },
  { nama: "Puskesmas Ngaliyan", jenis: "rumah_sakit", lat: -6.9979, lng: 110.34737, radiusM: 150 },
  { nama: "Puskesmas Srondol", jenis: "rumah_sakit", lat: -7.05884, lng: 110.4141, radiusM: 150 },

  // SMK, SMA, SMP, SD & Kampus / Universitas
  { nama: "SMK Negeri 7 Semarang", jenis: "sekolah", lat: -6.99139, lng: 110.42089, radiusM: 150 },
  { nama: "SMK Negeri 1 Semarang", jenis: "sekolah", lat: -6.9806, lng: 110.43447, radiusM: 150 },
  { nama: "SMK Negeri 2 Semarang", jenis: "sekolah", lat: -6.98634, lng: 110.43392, radiusM: 150 },
  { nama: "SMK Negeri 4 Semarang", jenis: "sekolah", lat: -6.99054, lng: 110.41947, radiusM: 150 },
  { nama: "SMK Negeri 5 Semarang", jenis: "sekolah", lat: -6.98693, lng: 110.43394, radiusM: 150 },
  { nama: "SMK Negeri 8 Semarang", jenis: "sekolah", lat: -6.9903, lng: 110.4203, radiusM: 150 },
  { nama: "SMA Negeri 1 Semarang", jenis: "sekolah", lat: -6.99216, lng: 110.41873, radiusM: 150 },
  { nama: "SMA Negeri 2 Semarang", jenis: "sekolah", lat: -7.00884, lng: 110.46067, radiusM: 150 },
  { nama: "SMA Negeri 3 Semarang", jenis: "sekolah", lat: -6.98049, lng: 110.41165, radiusM: 150 },
  { nama: "SMA Negeri 5 Semarang", jenis: "sekolah", lat: -6.98018, lng: 110.41264, radiusM: 150 },
  { nama: "SMP Negeri 2 Semarang", jenis: "sekolah", lat: -6.99466, lng: 110.43435, radiusM: 150 },
  { nama: "SMP Negeri 3 Semarang", jenis: "sekolah", lat: -6.9852, lng: 110.42657, radiusM: 150 },
  { nama: "SMP Negeri 5 Semarang", jenis: "sekolah", lat: -7.01093, lng: 110.41713, radiusM: 150 },
  { nama: "SMP Negeri 21 Semarang", jenis: "sekolah", lat: -7.07352, lng: 110.41424, radiusM: 150 },
  { nama: "SD Negeri Pekunden", jenis: "sekolah", lat: -6.98665, lng: 110.41874, radiusM: 120 },
  { nama: "SD Negeri Pleburan 04", jenis: "sekolah", lat: -6.9969, lng: 110.42318, radiusM: 120 },
  { nama: "SD Negeri Kalicari 01", jenis: "sekolah", lat: -6.99153, lng: 110.45812, radiusM: 120 },
  { nama: "SD Negeri Tembalang", jenis: "sekolah", lat: -7.05792, lng: 110.4349, radiusM: 120 },
  { nama: "Universitas Diponegoro (Tembalang)", jenis: "sekolah", lat: -7.04837, lng: 110.44011, radiusM: 300 },
  { nama: "Sekolah Vokasi Undip (Pleburan)", jenis: "sekolah", lat: -6.99712, lng: 110.4273, radiusM: 220 },
  { nama: "Universitas Negeri Semarang", jenis: "sekolah", lat: -7.0502, lng: 110.39899, radiusM: 300 },
  { nama: "Universitas Dian Nuswantoro", jenis: "sekolah", lat: -6.9827, lng: 110.40903, radiusM: 200 },
  { nama: "Universitas Semarang (USM)", jenis: "sekolah", lat: -6.98169, lng: 110.45217, radiusM: 250 },
  { nama: "Unika Soegijapranata", jenis: "sekolah", lat: -7.02481, lng: 110.40436, radiusM: 250 },
  { nama: "Universitas PGRI Semarang (UPGRIS)", jenis: "sekolah", lat: -6.98825, lng: 110.43558, radiusM: 220 },

  // Kantor pemerintah, taman kota, landmark & terminal
  { nama: "Balai Kota Semarang", jenis: "lainnya", lat: -6.97975, lng: 110.41426, radiusM: 200 },
  { nama: "Kantor Gubernur Jawa Tengah", jenis: "lainnya", lat: -6.99412, lng: 110.41995, radiusM: 200 },
  { nama: "Gedung DPRD Jawa Tengah", jenis: "lainnya", lat: -6.99336, lng: 110.42051, radiusM: 180 },
  { nama: "Kantor Kecamatan Tembalang", jenis: "lainnya", lat: -7.05965, lng: 110.44754, radiusM: 150 },
  { nama: "Taman Indonesia Kaya (Taman KB)", jenis: "lainnya", lat: -6.99209, lng: 110.42002, radiusM: 180 },
  { nama: "Taman Srigunting Kota Lama", jenis: "lainnya", lat: -6.96794, lng: 110.4277, radiusM: 150 },
  { nama: "Taman Tabanas Gombel", jenis: "lainnya", lat: -7.03874, lng: 110.42116, radiusM: 150 },
  { nama: "Simpang Lima", jenis: "lainnya", lat: -6.98932, lng: 110.42358, radiusM: 200 },
  { nama: "Lawang Sewu", jenis: "lainnya", lat: -6.98398, lng: 110.41079, radiusM: 180 },
  { nama: "Masjid Agung Jawa Tengah (MAJT)", jenis: "lainnya", lat: -6.98365, lng: 110.44559, radiusM: 250 },
  { nama: "Klenteng Sam Poo Kong", jenis: "lainnya", lat: -6.99587, lng: 110.39838, radiusM: 200 },
  { nama: "Stasiun Semarang Tawang", jenis: "lainnya", lat: -6.96545, lng: 110.42705, radiusM: 200 },
  { nama: "Stasiun Semarang Poncol", jenis: "lainnya", lat: -6.97301, lng: 110.41476, radiusM: 200 },
  { nama: "Terminal Banyumanik", jenis: "lainnya", lat: -7.0736, lng: 110.41072, radiusM: 180 },
  { nama: "Terminal Terboyo", jenis: "lainnya", lat: -6.95175, lng: 110.46255, radiusM: 200 },
  { nama: "Pasar Johar", jenis: "lainnya", lat: -6.97211, lng: 110.42476, radiusM: 200 },
];

/**
 * Lokasi penting untuk peta warga/tamu = data database saja (sama dengan admin & perhitungan skor).
 * Dulu digabung dengan daftar cadangan di kode, sehingga publik menampilkan lokasi yang tidak ikut
 * menambah skor; daftar itu sudah diimpor ke database (10 Des 2026). Nama fungsi dipertahankan agar
 * pemanggil tidak perlu diubah.
 */
export function gabungLokasiPentingWarga(dariDb: LokasiPeta[]): LokasiPeta[] {
  return [...dariDb];
}

const LABEL_JENIS_LOKASI_PETA: Record<LokasiPeta["jenis"], string> = {
  rumah_sakit: "Rumah Sakit",
  sekolah: "Sekolah / Kampus",
  jalan_utama: "Jalan Utama",
  lainnya: "Landmark / Fasilitas",
};

function jarakMeterSederhana(
  aLat: number,
  aLng: number,
  bLat: number,
  bLng: number,
): number {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export const LOKASI_SEMARANG_POPULER: TitikLokasiSemarang[] = [
  {
    id: "pandanaran",
    nama: "Jl. Pandanaran No. 45",
    alamat: "Jl. Pandanaran No.45, Pekunden, Kec. Semarang Tengah",
    kecamatan: "Semarang Tengah",
    lat: -7.0014,
    lng: 110.4281,
  },
  {
    id: "simpang-lima",
    nama: "Kawasan Simpang Lima Semarang",
    alamat: "Jl. Pahlawan / Simpang Lima, Pleburan, Kec. Semarang Selatan",
    kecamatan: "Semarang Selatan",
    lat: -6.9904,
    lng: 110.4229,
  },
  {
    id: "tugu-muda",
    nama: "Tugu Muda & Lawang Sewu",
    alamat: "Jl. Pemuda No. 160, Sekayu, Kec. Semarang Tengah",
    kecamatan: "Semarang Tengah",
    lat: -6.9844,
    lng: 110.4094,
  },
  {
    id: "kota-lama",
    nama: "Kawasan Kota Lama",
    alamat: "Jl. Letjen Suprapto, Tanjung Mas, Kec. Semarang Utara",
    kecamatan: "Semarang Utara",
    lat: -6.9682,
    lng: 110.4278,
  },
  {
    id: "soedarto-tembalang",
    nama: "Jl. Prof. Soedarto (Tembalang / Undip)",
    alamat: "Jl. Prof. H. Soedarto, S.H., Tembalang, Kec. Tembalang",
    kecamatan: "Tembalang",
    lat: -7.0528,
    lng: 110.4352,
  },
  {
    id: "mulawarman",
    nama: "Jl. Mulawarman Raya, Tembalang",
    alamat: "Jl. Mulawarman Raya, Kramas, Kec. Tembalang",
    kecamatan: "Tembalang",
    lat: -7.0615,
    lng: 110.4289,
  },
  {
    id: "brigjen-sudiarto",
    nama: "Jl. Brigjen Sudiarto (Majapahit), Pedurungan",
    alamat: "Jl. Brigjen Sudiarto No. 88, Palebon, Kec. Pedurungan",
    kecamatan: "Pedurungan",
    lat: -7.0116,
    lng: 110.4648,
  },
  {
    id: "pedurungan-tengah",
    nama: "Jl. Pedurungan Tengah",
    alamat: "Jl. Pedurungan Tengah, Tlogomulyo, Kec. Pedurungan",
    kecamatan: "Pedurungan",
    lat: -7.0188,
    lng: 110.4742,
  },
  {
    id: "dr-sutomo",
    nama: "Jl. Dr. Sutomo (RSUP Kariadi)",
    alamat: "Jl. Dr. Sutomo No. 16, Randusari, Kec. Semarang Selatan",
    kecamatan: "Semarang Selatan",
    lat: -6.9939,
    lng: 110.4084,
  },
  {
    id: "imam-barjo",
    nama: "Jl. Imam Barjo, Pleburan",
    alamat: "Jl. Imam Barjo S.H., Pleburan, Kec. Semarang Selatan",
    kecamatan: "Semarang Selatan",
    lat: -6.9951,
    lng: 110.4274,
  },
  {
    id: "setiabudi-banyumanik",
    nama: "Jl. Setiabudi, Banyumanik",
    alamat: "Jl. Setiabudi No. 112, Srondol Kulon, Kec. Banyumanik",
    kecamatan: "Banyumanik",
    lat: -7.0596,
    lng: 110.4146,
  },
  {
    id: "ngaliyan",
    nama: "Jl. Prof. Dr. Hamka, Ngaliyan",
    alamat: "Jl. Prof. Dr. Hamka, Tambakaji, Kec. Ngaliyan",
    kecamatan: "Ngaliyan",
    lat: -6.9985,
    lng: 110.3484,
  },
];

export function gabungDaftarLokasiSemarang(
  lokasiPenting?: LokasiPeta[],
): TitikLokasiSemarang[] {
  const sumberPenting =
    lokasiPenting && lokasiPenting.length > 0
      ? lokasiPenting
      : LOKASI_PENTING_SEMARANG_FALLBACK;

  const hasil: TitikLokasiSemarang[] = sumberPenting.map((l, idx) => ({
    id: `lp-${idx}-${l.nama.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    nama: l.nama,
    alamat: `${l.nama}, Kota Semarang`,
    kecamatan: "Semarang",
    lat: Number(l.lat.toFixed(4)),
    lng: Number(l.lng.toFixed(4)),
    kategoriLabel: LABEL_JENIS_LOKASI_PETA[l.jenis],
  }));

  for (const item of LOKASI_SEMARANG_POPULER) {
    const kunciItem = item.nama.toLowerCase().replace(/^jl\.\s*/i, "");
    const sudahAda = hasil.some(
      (x) =>
        x.nama.toLowerCase().includes(kunciItem) ||
        jarakMeterSederhana(x.lat, x.lng, item.lat, item.lng) < 90,
    );
    if (!sudahAda) {
      hasil.push({ ...item, kategoriLabel: "Jalan / Kawasan" });
    }
  }
  return hasil;
}

export function cariLokasiSemarang(
  kueri: string,
  lokasiPenting?: LokasiPeta[],
): TitikLokasiSemarang[] {
  const daftar = gabungDaftarLokasiSemarang(lokasiPenting);
  const q = kueri.trim().toLowerCase();
  if (!q) {
    // Tampilkan kombinasi landmark penting dan ruas jalan populer Semarang.
    return [...LOKASI_SEMARANG_POPULER.slice(0, 4), ...daftar.slice(0, 6)].slice(0, 8);
  }

  const kata = q.split(/\s+/).filter(Boolean);
  const cocok = daftar
    .map((item) => {
      const gabung =
        `${item.nama} ${item.alamat} ${item.kecamatan} ${item.kategoriLabel ?? ""}`.toLowerCase();
      if (!kata.every((k) => gabung.includes(k))) return null;
      const namaLower = item.nama.toLowerCase();
      const skor = namaLower.startsWith(q)
        ? 3
        : namaLower.includes(q)
          ? 2
          : 1;
      return { item, skor };
    })
    .filter((x): x is { item: TitikLokasiSemarang; skor: number } => x !== null)
    .sort((a, b) => b.skor - a.skor || a.item.nama.localeCompare(b.item.nama));

  return cocok.slice(0, 8).map((c) => c.item);
}

/**
 * Perkirakan alamat Semarang berdasarkan koordinat pin peta terdekat secara instan (0 ms)
 * dengan memprioritaskan lokasi penting terdekat lalu ruas jalan populer.
 */
export function perkirakanAlamatDariKoordinat(
  lat: number,
  lng: number,
  lokasiPenting?: LokasiPeta[],
): {
  alamat: string;
  kecamatan: string;
} {
  let terdekatPopuler = LOKASI_SEMARANG_POPULER[0];
  let jarakPopuler = Number.POSITIVE_INFINITY;

  for (const titik of LOKASI_SEMARANG_POPULER) {
    const d = jarakMeterSederhana(lat, lng, titik.lat, titik.lng);
    if (d < jarakPopuler) {
      jarakPopuler = d;
      terdekatPopuler = titik;
    }
  }

  const daftarPenting =
    lokasiPenting && lokasiPenting.length > 0
      ? lokasiPenting
      : LOKASI_PENTING_SEMARANG_FALLBACK;

  let dekatPenting: { nama: string; jarak: number } | null = null;
  for (const l of daftarPenting) {
    const d = jarakMeterSederhana(lat, lng, l.lat, l.lng);
    if (d <= Math.max(l.radiusM * 1.5, 450) && (!dekatPenting || d < dekatPenting.jarak)) {
      dekatPenting = { nama: l.nama, jarak: d };
    }
  }

  if (dekatPenting) {
    return {
      alamat: `Dekat ${dekatPenting.nama}, Kec. ${terdekatPopuler.kecamatan}`,
      kecamatan: terdekatPopuler.kecamatan,
    };
  }

  return {
    alamat: `Sekitar ${terdekatPopuler.nama}, Kec. ${terdekatPopuler.kecamatan}`,
    kecamatan: terdekatPopuler.kecamatan,
  };
}

interface NominatimReversePayload {
  display_name?: string;
  address?: {
    road?: string;
    pedestrian?: string;
    footway?: string;
    residential?: string;
    house_number?: string;
    neighbourhood?: string;
    hamlet?: string;
    village?: string;
    suburb?: string;
    quarter?: string;
    city_district?: string;
    district?: string;
    town?: string;
    city?: string;
  };
}

interface NominatimSearchItem {
  display_name: string;
  lat: string;
  lon: string;
}

const cacheCariAlamat = new Map<string, TitikLokasiSemarang[]>();
const cacheReverseGeocode = new Map<
  string,
  { alamat: string; kecamatan: string }
>();

async function fetchDenganBatasWaktu(
  url: string,
  batasMs: number,
  parentSignal?: AbortSignal,
): Promise<Response | null> {
  if (parentSignal?.aborted) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), batasMs);
  const onParentAbort = () => controller.abort();
  parentSignal?.addEventListener("abort", onParentAbort, { once: true });

  try {
    return await fetch(url, { signal: controller.signal });
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    parentSignal?.removeEventListener("abort", onParentAbort);
  }
}

/**
 * Pencarian alamat cepat via OpenStreetMap Nominatim (viewbox Kota Semarang + cache memori).
 */
export async function cariAlamatOnlineCepat(
  kueri: string,
  signal?: AbortSignal,
): Promise<TitikLokasiSemarang[]> {
  const q = kueri.trim();
  if (q.length < 2) return [];
  const cacheKey = q.toLowerCase();
  const cached = cacheCariAlamat.get(cacheKey);
  if (cached) return cached;

  const qDenganKota = /semarang/i.test(q) ? q : `${q} Semarang`;
  const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&limit=6&countrycodes=id&accept-language=id&viewbox=110.22,-7.15,110.55,-6.92&q=${encodeURIComponent(
    qDenganKota,
  )}`;
  const resNom = await fetchDenganBatasWaktu(nomUrl, 2500, signal);
  if (signal?.aborted || !resNom?.ok) return [];

  try {
    const data = (await resNom.json()) as NominatimSearchItem[];
    const dipetakan: TitikLokasiSemarang[] = data
      .filter((d) => {
        const lat = Number(d.lat);
        const lon = Number(d.lon);
        return lat >= -7.35 && lat <= -6.8 && lon >= 110.05 && lon <= 110.75;
      })
      .map((d, idx) => ({
        id: `nom-${idx}-${d.lat}`,
        nama: d.display_name.split(",")[0] ?? q,
        alamat: d.display_name.split(",").slice(0, 3).join(",").trim(),
        kecamatan: "Semarang",
        lat: Number(Number(d.lat).toFixed(4)),
        lng: Number(Number(d.lon).toFixed(4)),
        kategoriLabel: "Hasil Peta",
      }));
    if (dipetakan.length > 0) {
      cacheCariAlamat.set(cacheKey, dipetakan);
    }
    return dipetakan;
  } catch {
    return [];
  }
}

/**
 * Mengubah koordinat (lat, lng) menjadi nama jalan dan kecamatan nyata secara cepat
 * menggunakan cache memori + OpenStreetMap Nominatim reverse (batas 2.5s).
 */
export async function reverseGeocodeKoordinat(
  lat: number,
  lng: number,
  signal?: AbortSignal,
): Promise<{ alamat: string; kecamatan: string } | null> {
  const cacheKey = `${lat.toFixed(4)},${lng.toFixed(4)}`;
  const cached = cacheReverseGeocode.get(cacheKey);
  if (cached) return cached;

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1&accept-language=id`;
    const res = await fetchDenganBatasWaktu(url, 2500, signal);
    if (!res?.ok || signal?.aborted) return null;

    const data = (await res.json()) as NominatimReversePayload;
    const addr = data.address;
    if (!addr) {
      if (!data.display_name) return null;
      const hasil = {
        alamat: data.display_name.split(",").slice(0, 3).join(",").trim(),
        kecamatan: "Semarang",
      };
      cacheReverseGeocode.set(cacheKey, hasil);
      return hasil;
    }

    const jalanUtama =
      addr.road ??
      addr.pedestrian ??
      addr.footway ??
      addr.residential ??
      addr.neighbourhood ??
      addr.hamlet;
    const jalanLengkap =
      jalanUtama && addr.house_number
        ? `${jalanUtama} No. ${addr.house_number}`
        : jalanUtama;
    const kelurahan = addr.village ?? addr.quarter ?? addr.suburb;
    const kecamatan =
      addr.city_district ?? addr.district ?? addr.town ?? addr.city ?? "Semarang";

    const bagian = [jalanLengkap, kelurahan, kecamatan]
      .filter((x): x is string => Boolean(x && x.trim()))
      .filter((x, idx, arr) => arr.indexOf(x) === idx);

    if (bagian.length > 0) {
      const hasil = {
        alamat: bagian.join(", "),
        kecamatan,
      };
      cacheReverseGeocode.set(cacheKey, hasil);
      return hasil;
    }

    if (data.display_name) {
      const hasil = {
        alamat: data.display_name.split(",").slice(0, 3).join(",").trim(),
        kecamatan,
      };
      cacheReverseGeocode.set(cacheKey, hasil);
      return hasil;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Mencari aduan serupa di sekitar lokasi untuk pratinjau alert duplikat Step 3.
 * Di mode UI/UX preview, kategori yang memiliki contoh aktif di area sekitar akan
 * menampilkan kandidat laporan induk agar warga bisa menguji alur Dukung vs Laporan Baru.
 */
export function cariKandidatLaporanSerupa({
  kategoriKode,
  alamat,
  lat,
  lng,
}: {
  kategoriKode: KodeKategori;
  alamat: string;
  lat: number;
  lng: number;
}): KandidatDuplikat | null {
  const kat = cariKategoriByKode(kategoriKode);
  if (kategoriKode === "taman_bermain" || kategoriKode === "halte") {
    return null;
  }

  const cocok =
    CONTOH_SEMUA_ADUAN.find(
      (c) =>
        c.kategori.toLowerCase() === kat.nama.toLowerCase() &&
        c.status !== "selesai" &&
        c.status !== "selesai_terverifikasi",
    ) ?? CONTOH_SEMUA_ADUAN[0];

  const kec = ekstrakKecamatan(alamat || cocok.lokasi);
  const k = koordinatUntukId(cocok.id, kec);
  const jarakKasus = Math.max(
    8,
    Math.min(
      24,
      Math.round(Math.hypot(lat - k.lat, lng - k.lng) * 200) || 12,
    ),
  );

  const previewGaleri =
    CONTOH_GALERI_PERANGKAT.find((g) => g.kategoriKode === kategoriKode) ??
    CONTOH_GALERI_PERANGKAT[0];

  return {
    aduanId: cocok.id,
    kode: cocok.kode === "ADH-000001" ? "ADH-20260412" : cocok.kode,
    kategori: kat.nama,
    alamat: alamat.trim() || cocok.lokasi,
    jarakMeter: jarakKasus,
    jumlahPelapor: 7,
    dilaporkanPada: "18 Nov 2026, 08:15 WIB",
    fotoPreviewUrl: previewGaleri.dataUrl,
  };
}

export function formatTimestampSekarang(): string {
  return formatWaktuIndonesia(new Date());
}
