import { hitungSkorPrioritas } from "@/domain/prioritas";
import type { StatusAduan } from "@/domain/status";
import type { LangkahTimeline, LaporanSaya, StatusLaporan } from "@/server/dal/laporan";
import type { AduanRingkas } from "@/server/dal/aduan";
import type { DetailAduanPublik } from "@/server/dal/publik";
import { CONTOH_SEMUA_ADUAN } from "./data-contoh-aduan";
import {
  ekstrakKecamatan,
  formatWaktuIndonesia,
  koordinatUntukId,
  parseTanggalContoh,
  petakanJenisKerusakan,
  petakanOpdDariKategori,
} from "./detail-aduan-helper";

export interface LangkahTimelineLaporanku {
  nomor: number;
  judul: string;
  waktu: string | null;
  deskripsi: string;
  state: "selesai" | "aktif" | "menunggu";
}

export interface ItemLaporanku {
  id: string;
  kodeLaporan: string;
  aduanId: string | null;
  aduanKode: string;
  peran: "utama" | "pendukung";
  statusLaporan: StatusLaporan;
  status: StatusAduan;
  kategori: string;
  jenisKerusakan: string;
  alamat: string;
  kecamatan: string;
  opdNama: string;
  opdSingkatan: string;
  keparahan: 1 | 2 | 3 | 4 | 5;
  skorPrioritas: number;
  jumlahPelapor: number;
  koordinat: { lat: number; lng: number };
  ringkasan: string;
  tanggalMasuk: string;
  alasanTolak: string | null;
  fotoSebelumUrl?: string | null;
  fotoSesudahUrl?: string | null;
  detailDimuat?: boolean;
  timelineSteps: LangkahTimelineLaporanku[];
  pendukungList: Array<{ label: string; waktu: string; tag: string }>;
}

const PENjelasan_STATUS: Record<StatusAduan, number> = {
  menunggu_verifikasi: 2,
  ditolak: 2,
  didisposisikan: 3,
  dikerjakan: 4,
  menunggu_cek_bukti: 5,
  perlu_tinjau_bukti: 5,
  foto_ulang: 4,
  dibuka_kembali: 4,
  selesai: 5,
  selesai_terverifikasi: 6,
};

function bangunSixStepTimeline(
  status: StatusAduan,
  statusLaporan: StatusLaporan,
  tanggalMasuk: string,
  timelineDb: LangkahTimeline[],
): LangkahTimelineLaporanku[] {
  if (statusLaporan === "menunggu_ai") {
    return [
      {
        nomor: 1,
        judul: "Menunggu Analisis AI",
        waktu: tanggalMasuk,
        deskripsi:
          "Sistem sedang memeriksa foto, lokasi GPS, dan kemungkinan laporan serupa di radius 20 m.",
        state: "aktif",
      },
      {
        nomor: 2,
        judul: "Menunggu Verifikasi",
        waktu: null,
        deskripsi:
          "Laporan akan diperiksa oleh admin kota untuk memastikan kelengkapan dan keabsahannya.",
        state: "menunggu",
      },
      {
        nomor: 3,
        judul: "Didisposisikan",
        waktu: null,
        deskripsi:
          "Laporan diteruskan kepada dinas teknis yang bertanggung jawab untuk ditindaklanjuti.",
        state: "menunggu",
      },
      {
        nomor: 4,
        judul: "Dalam Pengerjaan",
        waktu: null,
        deskripsi: "Petugas lapangan melakukan penanganan kerusakan di lokasi.",
        state: "menunggu",
      },
      {
        nomor: 5,
        judul: "Selesai",
        waktu: null,
        deskripsi:
          "Petugas menyelesaikan perbaikan, mengunggah bukti kamera langsung, dan siap dinilai warga.",
        state: "menunggu",
      },
      {
        nomor: 6,
        judul: "Selesai Terverifikasi",
        waktu: null,
        deskripsi: "Hasil perbaikan telah diperiksa dan dinyatakan tuntas.",
        state: "menunggu",
      },
    ];
  }

  const tahapSekarang = PENjelasan_STATUS[status] ?? 2;
  const waktuUntuk = (k: StatusAduan[]): string | null => {
    const cocok = timelineDb.find((t) => k.includes(t.ke));
    return cocok ? formatWaktuIndonesia(new Date(cocok.dibuatPada)) : null;
  };
  const catatanUntuk = (k: StatusAduan[]): string | null => {
    const cocok = timelineDb.find((t) => k.includes(t.ke));
    return cocok?.catatan ?? null;
  };

  const langkahDasar: Array<{
    nomor: number;
    judul: string;
    waktu: string | null;
    deskripsi: string;
  }> = [
    {
      nomor: 1,
      judul: "Menunggu Analisis AI",
      waktu: tanggalMasuk,
      deskripsi:
        "Sistem memeriksa foto, koordinat GPS, dan mencocokkan laporan serupa dalam radius 20 m.",
    },
    {
      nomor: 2,
      judul: status === "ditolak" ? "Ditolak pada Verifikasi" : "Menunggu Verifikasi",
      waktu: waktuUntuk(["menunggu_verifikasi", "ditolak"]) ?? tanggalMasuk,
      deskripsi:
        catatanUntuk(["ditolak"]) ??
        (status === "ditolak"
          ? "Laporan tidak memenuhi kriteria fasilitas umum atau bukti foto belum relevan."
          : "Laporan diperiksa oleh admin kota untuk memastikan kelengkapan dan keabsahannya."),
    },
    {
      nomor: 3,
      judul: "Didisposisikan",
      waktu: waktuUntuk(["didisposisikan"]),
      deskripsi:
        catatanUntuk(["didisposisikan"]) ??
        "Laporan telah diteruskan kepada dinas yang bertanggung jawab untuk ditindaklanjuti.",
    },
    {
      nomor: 4,
      judul:
        status === "foto_ulang"
          ? "Foto Ulang Bukti Lapangan"
          : status === "dibuka_kembali"
            ? "Dibuka Kembali"
            : "Dalam Pengerjaan",
      waktu: waktuUntuk(["dikerjakan", "foto_ulang", "dibuka_kembali"]),
      deskripsi:
        catatanUntuk(["dikerjakan", "foto_ulang", "dibuka_kembali"]) ??
        "Petugas dinas sedang melakukan penanganan kerusakan di lokasi.",
    },
    {
      nomor: 5,
      judul:
        status === "perlu_tinjau_bukti" || status === "menunggu_cek_bukti"
          ? "Pemeriksaan Bukti Perbaikan"
          : "Selesai",
      waktu: waktuUntuk(["menunggu_cek_bukti", "perlu_tinjau_bukti", "selesai"]),
      deskripsi:
        catatanUntuk(["selesai", "perlu_tinjau_bukti"]) ??
        "Petugas telah mengunggah bukti perbaikan dari lokasi (≤ 30 m) dan menunggu atau siap dinilai warga.",
    },
    {
      nomor: 6,
      judul: "Selesai Terverifikasi",
      waktu: waktuUntuk(["selesai_terverifikasi"]),
      deskripsi:
        catatanUntuk(["selesai_terverifikasi"]) ??
        "Hasil perbaikan telah diperiksa dan dinyatakan tuntas.",
    },
  ];

  return langkahDasar.map((item) => {
    let state: "selesai" | "aktif" | "menunggu" = "menunggu";
    if (status === "selesai_terverifikasi") {
      state = "selesai";
    } else if (item.nomor < tahapSekarang) {
      state = "selesai";
    } else if (item.nomor === tahapSekarang) {
      state = "aktif";
    }
    return { ...item, state };
  });
}

function buatPendukungContoh(jumlahPelapor: number): ItemLaporanku["pendukungList"] {
  if (jumlahPelapor <= 1) return [];
  return Array.from({ length: Math.min(jumlahPelapor - 1, 3) }, (_, i) => ({
    label: `Warga Sekitar #${i + 2}`,
    waktu: `17 Nov 2026, 08.${50 + i * 3} WIB`,
    tag: `Pendukung #${i + 2}`,
  }));
}

export function petakanLaporanSayaKeItem(
  lap: LaporanSaya,
  aduanRingkas: AduanRingkas | null,
  timelineDb: LangkahTimeline[],
  publikDetail?: DetailAduanPublik | null,
): ItemLaporanku {
  const status: StatusAduan = lap.aduan?.status ?? (lap.statusLaporan === "ditolak" ? "ditolak" : "menunggu_verifikasi");
  const kategori = lap.aduan?.kategoriNama ?? "Jalan & Jembatan";
  const alamat = publikDetail?.alamat ?? lap.aduan?.alamat ?? "Kota Semarang";
  const kecamatan = ekstrakKecamatan(alamat);
  const opdFallback = petakanOpdDariKategori(kategori);
  const opdNama = publikDetail?.opd?.nama ?? opdFallback.nama;
  const opdSingkatan = publikDetail?.opd?.singkatan || opdFallback.singkatan;
  const aduanKode = lap.aduan?.kode ?? lap.kode;

  const deskripsiAsli =
    publikDetail?.deskripsi ??
    `Laporan ${kategori.toLowerCase()} di ${alamat}. Tercatat di sistem ADUHAI untuk ditangani oleh ${opdNama}.`;
  const jenisKerusakan = petakanJenisKerusakan(kategori, deskripsiAsli);
  const koordinat = publikDetail?.titik ?? koordinatUntukId(lap.aduan?.id ?? aduanKode, kecamatan);
  const skorPrioritas = publikDetail?.skorPrioritas ?? aduanRingkas?.skorPrioritas ?? 50;
  const keparahan = (
    publikDetail?.keparahan
      ? Math.min(5, Math.max(1, Math.round(publikDetail.keparahan)))
      : skorPrioritas >= 80
        ? 5
        : skorPrioritas >= 60
          ? 4
          : 3
  ) as 1 | 2 | 3 | 4 | 5;
  const jumlahPelapor = publikDetail?.jumlahPelapor ?? 1;
  const tanggalMasuk = formatWaktuIndonesia(new Date(lap.dibuatPada));

  return {
    id: lap.kode,
    kodeLaporan: lap.kode,
    aduanId: lap.aduan?.id ?? null,
    aduanKode,
    peran: lap.peran,
    statusLaporan: lap.statusLaporan,
    status,
    kategori,
    jenisKerusakan,
    alamat,
    kecamatan,
    opdNama,
    opdSingkatan,
    keparahan,
    skorPrioritas,
    jumlahPelapor,
    koordinat,
    ringkasan: deskripsiAsli,
    tanggalMasuk,
    alasanTolak: lap.alasanTolak,
    fotoSebelumUrl: publikDetail?.fotoSebelumUrl ?? null,
    fotoSesudahUrl: publikDetail?.fotoSesudahUrl ?? null,
    detailDimuat: Boolean(aduanRingkas || publikDetail || timelineDb.length > 0 || !lap.aduan),
    timelineSteps: bangunSixStepTimeline(
      status,
      lap.statusLaporan,
      tanggalMasuk,
      timelineDb,
    ),
    pendukungList: [],
  };
}

/** Fallback data contoh bila database belum terkoneksi saat pratinjau lokal. */
export function buatContohLaporanku(): ItemLaporanku[] {
  return CONTOH_SEMUA_ADUAN.slice(0, 11).map((c, idx) => {
    const status = c.status as StatusAduan;
    const opd = petakanOpdDariKategori(c.kategori);
    const kecamatan = ekstrakKecamatan(c.lokasi);
    const koordinat = koordinatUntukId(c.id, kecamatan);
    const keparahan = (((idx + 2) % 3) + 3) as 1 | 2 | 3 | 4 | 5;
    const jumlahPelapor = (idx % 5) + 3;
    const skorPrioritas = hitungSkorPrioritas({
      keparahan,
      dekatLokasiPenting: idx % 2 === 0,
      jumlahPelapor,
      umurHari: idx + 3,
    });
    const tanggalMasuk = formatWaktuIndonesia(parseTanggalContoh(c.tanggal));
    const statusLaporan: StatusLaporan =
      idx % 3 === 1 ? "digabung" : "jadi_aduan";

    return {
      id: c.id,
      kodeLaporan: `ADU-2026-${String(391 + idx).padStart(4, "0")}`,
      aduanId: null,
      aduanKode: c.kode,
      peran: idx % 3 === 1 ? "pendukung" : "utama",
      statusLaporan,
      status,
      kategori: c.kategori,
      jenisKerusakan: petakanJenisKerusakan(c.kategori, c.deskripsi),
      alamat: c.lokasi,
      kecamatan,
      opdNama: opd.nama,
      opdSingkatan: opd.singkatan,
      keparahan,
      skorPrioritas,
      jumlahPelapor,
      koordinat,
      ringkasan: `${c.deskripsi} Digabung dari ${jumlahPelapor} pelapor warga dalam radius 20 m. GPS: ${koordinat.lat}, ${koordinat.lng}.`,
      tanggalMasuk,
      alasanTolak: null,
      timelineSteps: bangunSixStepTimeline(status, statusLaporan, tanggalMasuk, []),
      pendukungList: buatPendukungContoh(jumlahPelapor),
    };
  });
}
