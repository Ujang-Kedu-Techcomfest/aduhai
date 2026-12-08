import {
  hitungSkorPrioritas,
  tingkatPrioritas,
  type AmbangTingkat,
  type TingkatPrioritas,
} from "@/domain/prioritas";
import { type StatusAduan } from "@/domain/status";
import { STATUS_TAMPILAN } from "@/lib/status-tampilan";
import type { LangkahTimeline } from "@/server/dal/laporan";
import { CONTOH_SEMUA_ADUAN } from "./data-contoh-aduan";

export interface DetailAduanData {
  id: string;
  kode: string;
  judul: string;
  kategori: string;
  jenisKerusakan: string;
  status: StatusAduan;
  tanggalDilaporkan: string;
  alamatLengkap: string;
  kecamatan: string;
  koordinat: { lat: number; lng: number };
  deskripsi: string;
  keparahan: 1 | 2 | 3 | 4 | 5;
  dekatLokasiPenting: boolean;
  lokasiPentingTerdekat: string;
  jumlahPelapor: number;
  umurHari: number;
  skorPrioritas: number;
  tingkatPrioritas: TingkatPrioritas;
  opd: {
    nama: string;
    singkatan: string;
  };
  analisisAi: {
    ringkasan: string;
    dampak: string;
    rekomendasi: string;
    keyakinanPersen: number;
    namaFileFoto: string;
  };
  timeline: Array<{
    judul: string;
    waktu: string;
    aktorLabel: string;
    catatan: string;
    statusKode: StatusAduan;
    aktif: boolean;
  }>;
  fotoSebelumUrl?: string | null;
  fotoSesudahUrl?: string | null;
  adaBuktiSesudah: boolean;
  statusNonAktif: boolean;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(nilai: string): boolean {
  return UUID_REGEX.test(nilai);
}

const STATUS_AKHIR: StatusAduan[] = [
  "ditolak",
  "selesai",
  "selesai_terverifikasi",
];

export function petakanOpdDariKategori(kategoriNama: string): {
  nama: string;
  singkatan: string;
} {
  const k = kategoriNama.toLowerCase();
  if (k.includes("lampu") || k.includes("rambu") || k.includes("halte")) {
    return { nama: "Dinas Perhubungan Kota Semarang", singkatan: "Dishub" };
  }
  if (k.includes("pohon")) {
    return { nama: "Dinas Lingkungan Hidup Kota Semarang", singkatan: "DLH" };
  }
  if (k.includes("bermain")) {
    return {
      nama: "Dinas Perumahan dan Kawasan Permukiman",
      singkatan: "Disperkim",
    };
  }
  return { nama: "Dinas Pekerjaan Umum Kota Semarang", singkatan: "DPU" };
}

export function petakanJenisKerusakan(kategoriNama: string, deskripsi: string): string {
  const d = deskripsi.toLowerCase();
  const k = kategoriNama.toLowerCase();

  if (k.includes("jalan")) {
    if (d.includes("amblas")) return "Aspal Amblas / Retak";
    if (d.includes("jembatan")) return "Kerusakan Struktur Jembatan";
    return "Jalan Berlubang";
  }
  if (k.includes("drainase")) {
    if (d.includes("grating") || d.includes("penutup"))
      return "Penutup Gorong-gorong Rusak";
    return "Saluran Tersumbat";
  }
  if (k.includes("trotoar")) {
    if (d.includes("bollard")) return "Bollard Trotoar Patah";
    return "Ubin / Paving Trotoar Rusak";
  }
  if (k.includes("lampu")) {
    if (d.includes("miring")) return "Tiang Lampu PJU Miring";
    return "Lampu PJU Padam";
  }
  if (k.includes("rambu")) {
    if (d.includes("marka")) return "Marka Jalan Pudar";
    return "Rambu Lalu Lintas Rusak";
  }
  if (k.includes("pohon")) {
    if (d.includes("akar")) return "Akar Pohon Merusak Utilitas";
    if (d.includes("pemangkasan") || d.includes("dahan"))
      return "Dahan Pohon Rawan Patah";
    return "Pohon Tumbang";
  }
  if (k.includes("halte")) return "Kerusakan Fasilitas Halte";
  if (k.includes("bermain")) return "Kerusakan Sarana Bermain";
  return "Kerusakan Fasilitas Umum";
}

export function ekstrakKecamatan(alamat: string): string {
  const bagian = alamat.split(",");
  if (bagian.length > 1) {
    return bagian[bagian.length - 1].trim();
  }
  return "Semarang Tengah";
}

export function koordinatUntukId(idStr: string, kecamatan: string): {
  lat: number;
  lng: number;
} {
  const seed = idStr
    .split("")
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const k = kecamatan.toLowerCase();
  let baseLat = -6.9932;
  let baseLng = 110.4203;
  if (k.includes("tembalang") || k.includes("banyumanik")) {
    baseLat = -7.0518;
    baseLng = 110.4391;
  } else if (k.includes("pedurungan") || k.includes("timur")) {
    baseLat = -7.0011;
    baseLng = 110.4716;
  } else if (k.includes("selatan")) {
    baseLat = -6.9868;
    baseLng = 110.4214;
  }
  const offsetLat = ((seed % 19) - 9) * 0.0006;
  const offsetLng = ((seed % 23) - 11) * 0.0007;
  return {
    lat: Number((baseLat + offsetLat).toFixed(4)),
    lng: Number((baseLng + offsetLng).toFixed(4)),
  };
}

function normalisasiStatus(status: string): StatusAduan {
  if (status in STATUS_TAMPILAN) {
    return status as StatusAduan;
  }
  return "menunggu_verifikasi";
}

/**
 * Bangun timeline resmi sesuai diagram transisi `src/domain/status.ts`
 * dan alur aplikasi di `docs/arsitektur.md`.
 */
function bangunTimelineContoh(
  status: StatusAduan,
  opdNama: string,
  jenisKerusakan: string,
  jumlahPelapor: number,
  tanggalDilaporkan: string,
): DetailAduanData["timeline"] {
  const urutan: StatusAduan[] = [
    "menunggu_verifikasi",
    "didisposisikan",
    "dikerjakan",
    "menunggu_cek_bukti",
    "selesai",
  ];

  const langkah: DetailAduanData["timeline"] = [
    {
      judul: "Laporan Masuk & Analisis AI",
      waktu: tanggalDilaporkan,
      aktorLabel: "Sistem AI · Gemini Vision",
      catatan: `Foto terverifikasi relevan (${jenisKerusakan}). Cek duplikat radius 20 m ${jumlahPelapor > 1 ? `menyatukan ${jumlahPelapor} laporan warga` : "tidak menemukan duplikat aktif"}.`,
      statusKode: "menunggu_verifikasi",
      aktif: status === "menunggu_verifikasi",
    },
  ];

  if (status === "ditolak") {
    langkah.push({
      judul: "Laporan Ditolak Admin",
      waktu: "17 Okt 2026, 14.10",
      aktorLabel: "Admin Kota",
      catatan:
        "Laporan tidak memenuhi kriteria fasilitas umum atau foto tidak menunjukkan kerusakan yang valid.",
      statusKode: "ditolak",
      aktif: true,
    });
    return langkah;
  }

  const indeksSaatIni =
    status === "perlu_tinjau_bukti" || status === "foto_ulang"
      ? 3
      : status === "selesai_terverifikasi" || status === "dibuka_kembali"
        ? 4
        : Math.max(0, urutan.indexOf(status));

  if (indeksSaatIni >= 1) {
    langkah.push({
      judul: "Didisposisikan oleh Admin Kota",
      waktu: "17 Okt 2026, 14.20",
      aktorLabel: "Admin Kota",
      catatan: `Laporan diverifikasi dan diteruskan ke ${opdNama} untuk penjadwalan penanganan.`,
      statusKode: "didisposisikan",
      aktif: status === "didisposisikan",
    });
  }

  if (indeksSaatIni >= 2) {
    langkah.push({
      judul: "Diterima Operator & Ditugaskan ke Petugas",
      waktu: "18 Okt 2026, 08.15",
      aktorLabel: "Operator OPD",
      catatan:
        "Operator OPD menerima disposisi dan menugaskan petugas lapangan menuju titik koordinat aduan.",
      statusKode: "dikerjakan",
      aktif: status === "dikerjakan",
    });
  }

  if (indeksSaatIni >= 3) {
    langkah.push({
      judul: "Bukti Lapangan Dikirim & Diperiksa AI",
      waktu: "19 Okt 2026, 15.30",
      aktorLabel: "Petugas Lapangan & Sistem AI",
      catatan:
        "Petugas mengunggah foto kamera langsung (jarak ≤ 30 m dari titik aduan) untuk perbandingan Vision AI sebelum–sesudah.",
      statusKode: "menunggu_cek_bukti",
      aktif:
        status === "menunggu_cek_bukti" ||
        status === "perlu_tinjau_bukti" ||
        status === "foto_ulang",
    });
  }

  if (indeksSaatIni >= 4) {
    langkah.push({
      judul:
        status === "selesai_terverifikasi"
          ? "Perbaikan Terverifikasi Tuntas"
          : "Perbaikan Selesai · Masa Penilaian Warga (14 Hari)",
      waktu: "19 Okt 2026, 16.00",
      aktorLabel: "Sistem · Verifikasi Bukti Lolos",
      catatan:
        status === "selesai_terverifikasi"
          ? "Hasil perbaikan dinyatakan tuntas dan terverifikasi tanpa sengketa terbuka."
          : "Bukti sesudah dinyatakan lolos. Warga memiliki waktu 14 hari untuk menilai apakah perbaikan sudah beres.",
      statusKode: status === "selesai_terverifikasi" ? "selesai_terverifikasi" : "selesai",
      aktif:
        status === "selesai" ||
        status === "selesai_terverifikasi" ||
        status === "dibuka_kembali",
    });
  }

  return langkah;
}

const BULAN_ID: Record<string, string> = {
  jan: "01",
  feb: "02",
  mar: "03",
  apr: "04",
  mei: "05",
  jun: "06",
  jul: "07",
  agu: "08",
  agt: "08",
  sep: "09",
  okt: "10",
  nov: "11",
  des: "12",
};

/** Konversi format contoh "17 Okt 2026, 12.55" menjadi objek Date yang konsisten. */
export function parseTanggalContoh(tanggal: string): Date {
  const m = tanggal.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4}),\s*(\d{2})\.(\d{2})$/);
  if (!m) return new Date("2026-10-17T12:55:00+07:00");
  const hari = m[1].padStart(2, "0");
  const bulan = BULAN_ID[m[2].toLowerCase().slice(0, 3)] ?? "10";
  return new Date(`${m[3]}-${bulan}-${hari}T${m[4]}:${m[5]}:00+07:00`);
}

export function formatWaktuIndonesia(d: Date): string {
  const tgl = d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const jam = d
    .toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    })
    .replace(":", ".");
  return `${tgl}, ${jam} WIB`;
}

/**
 * Ambil detail aduan contoh berdasarkan `id` ("1".."28") atau `kode` ("ADH-000001").
 */
export function cariDetailContohAduan(idAtauKode: string, ambang: AmbangTingkat): DetailAduanData | null {
  const bersih = decodeURIComponent(idAtauKode).trim();
  const item = CONTOH_SEMUA_ADUAN.find(
    (a) =>
      a.id === bersih ||
      a.kode.toLowerCase() === bersih.toLowerCase(),
  );
  if (!item) return null;

  const idAngka = Number(item.id) || 1;
  const status = normalisasiStatus(item.status);
  const opd = petakanOpdDariKategori(item.kategori);
  const jenisKerusakan = petakanJenisKerusakan(item.kategori, item.deskripsi);
  const kecamatan = ekstrakKecamatan(item.lokasi);
  const koordinat = koordinatUntukId(item.id, kecamatan);
  const keparahan = (((idAngka + 1) % 3) + 3) as 1 | 2 | 3 | 4 | 5; // 3..5 realistis
  const dekatLokasiPenting = idAngka % 2 === 0;
  const jumlahPelapor = (idAngka % 6) + 2; // 2..7 pelapor gabungan
  const umurHari = (idAngka % 10) + 2;
  const skor = hitungSkorPrioritas({
    keparahan,
    dekatLokasiPenting,
    jumlahPelapor,
    umurHari,
  });

  return {
    id: item.id,
    kode: item.kode,
    judul: item.kategori,
    kategori: item.kategori,
    jenisKerusakan,
    status,
    tanggalDilaporkan: `${item.tanggal} WIB`,
    alamatLengkap: `${item.lokasi}, Kota Semarang, Jawa Tengah`,
    kecamatan,
    koordinat,
    deskripsi: item.deskripsi,
    keparahan,
    dekatLokasiPenting,
    lokasiPentingTerdekat: dekatLokasiPenting
      ? "Sekolah & Jalur Utama (< 150 m)"
      : "Kawasan Permukiman Warga",
    jumlahPelapor,
    umurHari,
    skorPrioritas: skor,
    tingkatPrioritas: tingkatPrioritas(skor, ambang),
    opd,
    analisisAi: {
      ringkasan: `Vision AI mengidentifikasi indikasi ${jenisKerusakan.toLowerCase()} pada kategori ${item.kategori} dengan tingkat keparahan ${keparahan}/5 berdasarkan foto lokasi warga.`,
      dampak:
        keparahan >= 4
          ? "Menghambat kelancaran akses & berisiko membahayakan pengguna jalan"
          : "Mengganggu kenyamanan & fungsi fasilitas umum sekitar",
      rekomendasi: `Penanganan teknis terjadwal oleh tim lapangan ${opd.singkatan} dengan verifikasi foto kamera langsung (≤ 30 m).`,
      keyakinanPersen: 89 + (idAngka % 9),
      namaFileFoto: `${item.kode.toLowerCase()}_bukti_warga.jpg`,
    },
    timeline: bangunTimelineContoh(
      status,
      opd.nama,
      jenisKerusakan,
      jumlahPelapor,
      `${item.tanggal} WIB`,
    ),
    adaBuktiSesudah:
      status === "menunggu_cek_bukti" ||
      status === "perlu_tinjau_bukti" ||
      status === "selesai" ||
      status === "selesai_terverifikasi",
    statusNonAktif: STATUS_AKHIR.includes(status),
  };
}

/**
 * Konversi hasil DAL asli (`getAduan` + `getTimelineAduan` atau `DetailAduanPublik`) menjadi `DetailAduanData`.
 */
export function petakanDetailDariDb(
  aduanDb: {
    id?: string;
    kode: string;
    status: StatusAduan;
    kategoriNama: string;
    alamat: string | null;
    skorPrioritas?: number;
    dibuatPada: Date;
    keparahan?: number;
    jumlahPelapor?: number;
    deskripsi?: string | null;
    titik?: { lat: number; lng: number };
    opd?: { nama: string; singkatan: string } | null;
    fotoSebelumUrl?: string | null;
    fotoSesudahUrl?: string | null;
    skorAi?: number | null;
  },
  timelineDb: LangkahTimeline[],
  ambang: AmbangTingkat,
): DetailAduanData {
  const alamat = aduanDb.alamat ?? "Kota Semarang";
  const kecamatan = ekstrakKecamatan(alamat);
  const opdFallback = petakanOpdDariKategori(aduanDb.kategoriNama);
  const opd = aduanDb.opd
    ? {
        nama: aduanDb.opd.nama,
        singkatan: aduanDb.opd.singkatan || opdFallback.singkatan,
      }
    : opdFallback;
  const jenisKerusakan = petakanJenisKerusakan(aduanDb.kategoriNama, alamat);
  const skor = aduanDb.skorPrioritas ?? 50;
  const labelRole: Record<string, string> = {
    admin: "Admin Kota",
    operator: "Operator OPD",
    petugas: "Petugas Lapangan",
    warga: "Warga",
  };

  const timelineTerformat: DetailAduanData["timeline"] =
    timelineDb.length > 0
      ? timelineDb.map((step, idx) => ({
          judul: STATUS_TAMPILAN[step.ke]?.label ?? step.ke,
          waktu: formatWaktuIndonesia(new Date(step.dibuatPada)),
          aktorLabel: step.olehRole
            ? labelRole[step.olehRole] ?? step.olehRole
            : "Sistem ADUHAI",
          catatan:
            step.catatan ??
            (step.dari === null
              ? "Laporan warga masuk ke sistem dan menunggu verifikasi admin."
              : `Status aduan diperbarui menjadi ${STATUS_TAMPILAN[step.ke]?.label ?? step.ke}.`),
          statusKode: step.ke,
          aktif: idx === timelineDb.length - 1,
        }))
      : [
          {
            judul: STATUS_TAMPILAN[aduanDb.status]?.label ?? aduanDb.status,
            waktu: formatWaktuIndonesia(new Date(aduanDb.dibuatPada)),
            aktorLabel: "Sistem ADUHAI",
            catatan: "Laporan warga tercatat di sistem ADUHAI.",
            statusKode: aduanDb.status,
            aktif: true,
          },
        ];

  const keparahan = (
    aduanDb.keparahan
      ? Math.min(5, Math.max(1, Math.round(aduanDb.keparahan)))
      : skor >= 75
        ? 4
        : 3
  ) as 1 | 2 | 3 | 4 | 5;

  return {
    id: aduanDb.id ?? aduanDb.kode,
    kode: aduanDb.kode,
    judul: aduanDb.kategoriNama,
    kategori: aduanDb.kategoriNama,
    jenisKerusakan,
    status: aduanDb.status,
    tanggalDilaporkan: formatWaktuIndonesia(new Date(aduanDb.dibuatPada)),
    alamatLengkap: `${alamat}, Kota Semarang, Jawa Tengah`,
    kecamatan,
    koordinat: aduanDb.titik ?? koordinatUntukId(aduanDb.id ?? aduanDb.kode, kecamatan),
    deskripsi:
      aduanDb.deskripsi ??
      `Laporan kerusakan fasilitas umum kategori ${aduanDb.kategoriNama} di ${alamat}. Tercatat di sistem ADUHAI untuk ditindaklanjuti oleh ${opd.nama}.`,
    keparahan,
    dekatLokasiPenting: skor >= 60,
    lokasiPentingTerdekat:
      skor >= 60
        ? "Dekat lokasi prioritas kota"
        : "Kawasan permukiman warga",
    jumlahPelapor: aduanDb.jumlahPelapor ?? 1,
    umurHari: Math.max(
      1,
      Math.floor(
        (Date.now() - new Date(aduanDb.dibuatPada).getTime()) / 86_400_000,
      ),
    ),
    skorPrioritas: skor,
    tingkatPrioritas: tingkatPrioritas(skor, ambang),
    opd,
    analisisAi: {
      ringkasan: `Laporan terklasifikasi pada kategori ${aduanDb.kategoriNama} dengan skor prioritas ${skor}/100 untuk penanganan ${opd.singkatan}.`,
      dampak: "Memerlukan pengecekan dan penanganan lapangan sesuai SLA kategori.",
      rekomendasi: `Ditugaskan melalui alur verifikasi ${opd.nama}.`,
      keyakinanPersen: aduanDb.skorAi ?? 92,
      namaFileFoto: `${aduanDb.kode.toLowerCase()}_bukti_warga.jpg`,
    },
    timeline: timelineTerformat,
    fotoSebelumUrl: aduanDb.fotoSebelumUrl ?? null,
    fotoSesudahUrl: aduanDb.fotoSesudahUrl ?? null,
    adaBuktiSesudah:
      Boolean(aduanDb.fotoSesudahUrl) ||
      aduanDb.status === "menunggu_cek_bukti" ||
      aduanDb.status === "perlu_tinjau_bukti" ||
      aduanDb.status === "selesai" ||
      aduanDb.status === "selesai_terverifikasi",
    statusNonAktif: STATUS_AKHIR.includes(aduanDb.status),
  };
}
