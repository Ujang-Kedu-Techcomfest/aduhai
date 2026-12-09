import type { KodeKategori } from "@/domain/kategori";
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

export function cariLokasiSemarang(kueri: string): TitikLokasiSemarang[] {
  const q = kueri.trim().toLowerCase();
  if (!q) return LOKASI_SEMARANG_POPULER.slice(0, 6);
  return LOKASI_SEMARANG_POPULER.filter(
    (item) =>
      item.nama.toLowerCase().includes(q) ||
      item.alamat.toLowerCase().includes(q) ||
      item.kecamatan.toLowerCase().includes(q),
  );
}

/**
 * Perkirakan alamat Semarang berdasarkan koordinat pin peta terdekat
 * ketika pengguna menggeser pin atau baru mengambil foto.
 */
export function perkirakanAlamatDariKoordinat(lat: number, lng: number): {
  alamat: string;
  kecamatan: string;
} {
  let terdekat = LOKASI_SEMARANG_POPULER[0];
  let jarakMin = Number.POSITIVE_INFINITY;

  for (const titik of LOKASI_SEMARANG_POPULER) {
    const d = Math.hypot(lat - titik.lat, lng - titik.lng);
    if (d < jarakMin) {
      jarakMin = d;
      terdekat = titik;
    }
  }

  return {
    alamat: terdekat.alamat,
    kecamatan: terdekat.kecamatan,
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

/**
 * Mengubah koordinat (lat, lng) menjadi nama jalan dan kecamatan nyata menggunakan
 * OpenStreetMap Nominatim (reverse geocoding langsung di browser).
 */
export async function reverseGeocodeKoordinat(
  lat: number,
  lng: number,
  signal?: AbortSignal,
): Promise<{ alamat: string; kecamatan: string } | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1&accept-language=id`;
    const res = await fetch(url, { signal });
    if (!res.ok) return null;

    const data = (await res.json()) as NominatimReversePayload;
    const addr = data.address;
    if (!addr) {
      return data.display_name
        ? {
            alamat: data.display_name.split(",").slice(0, 3).join(",").trim(),
            kecamatan: "Semarang",
          }
        : null;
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
      return {
        alamat: bagian.join(", "),
        kecamatan,
      };
    }

    if (data.display_name) {
      return {
        alamat: data.display_name.split(",").slice(0, 3).join(",").trim(),
        kecamatan,
      };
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
