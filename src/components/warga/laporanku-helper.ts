import type { ItemPendukung } from "@/components/aduan/daftar-pendukung";
import type { FaktorSkor } from "@/domain/prioritas";
import { hitungSkorPrioritas } from "@/domain/prioritas";
import type { StatusAduan } from "@/domain/status";
import type { LangkahTimeline, LaporanSaya, StatusLaporan } from "@/server/dal/laporan";
import type { AduanRingkas } from "@/server/dal/aduan";
import type { DetailAduanPublik } from "@/server/dal/publik";
import { CONTOH_SEMUA_ADUAN } from "./data-contoh-aduan";
import {
  susunRiwayatWarga,
  type ItemTimelineResmi,
  laporanUlangAktif,
} from "./timeline-status-penanganan";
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

export interface ItemPendukungLaporanku {
  kode: string;
  peran: "utama" | "pendukung";
  label: string;
  tag: string;
  waktu: string;
  deskripsi: string | null;
  alamat: string | null;
  fotoUrl: string | null;
  /** Kode aduan asal bila `fotoUrl` dipinjam dari aduan asal (laporan ulang tanpa foto baru). */
  fotoAsalKode?: string | null;
  milikSaya: boolean;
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
  /** Jenis kerusakan dari AI/pelapor; null bila tidak tercatat (judul memakai kategori). */
  jenisKerusakan: string | null;
  alamat: string;
  kecamatan: string;
  /** OPD yang ditugaskan; null bila aduan belum didisposisikan. */
  opdNama: string | null;
  opdSingkatan: string | null;
  keparahan: 1 | 2 | 3 | 4 | 5;
  skorPrioritas: number;
  jumlahPelapor: number;
  koordinat: { lat: number; lng: number };
  /** Deskripsi laporan warga ini (atau laporan utama); null bila tidak diisi. */
  ringkasan: string | null;
  tanggalMasuk: string;
  dibuatPadaIso: string;
  alasanTolak: string | null;
  fotoSebelumUrl?: string | null;
  fotoSesudahUrl?: string | null;
  detailDimuat?: boolean;
  /** Aduan hasil laporan ulang dari aduan yang pernah selesai. */
  laporanUlang?: boolean;
  /** Rincian faktor skor prioritas; hanya ada setelah detail dimuat. */
  faktorSkor?: FaktorSkor | null;
  timelineRiwayat: ItemTimelineResmi[];
  /** Laporan ulang terbaru yang dibuat dari aduan ini (lihat `laporanUlangAktif`); beda dengan `laporanUlang` di atas. */
  laporanUlangBaru?: { id: string; kode: string; dibuatPada: string } | null;
  pendukungList: ItemPendukungLaporanku[];
}

function buatPendukungContoh(jumlahPelapor: number): ItemPendukungLaporanku[] {
  if (jumlahPelapor <= 1) return [];
  return Array.from({ length: Math.min(jumlahPelapor - 1, 3) }, (_, i) => ({
    kode: `ADU-2026-${String(410 + i).padStart(4, "0")}`,
    peran: "pendukung",
    label: `Warga Sekitar #${i + 2}`,
    tag: `Pendukung #${i + 2}`,
    waktu: `17 Nov 2026, 08.${50 + i * 3} WIB`,
    deskripsi: null,
    alamat: null,
    fotoUrl: null,
    milikSaya: false,
  }));
}

export interface RingkasanBatchLaporanku {
  skorPrioritas: number;
  keparahan: 1 | 2 | 3 | 4 | 5;
  jumlahPelapor: number;
  jenisKerusakan: string | null;
  opd?: { nama: string; singkatan: string } | null;
  adaFoto: boolean;
  fotoUrl?: string | null;
  laporanUlang?: { id: string; kode: string; dibuatPada: string } | null;
}

export function petakanLaporanSayaKeItem(
  lap: LaporanSaya,
  aduanRingkas: AduanRingkas | null,
  timelineDb: LangkahTimeline[],
  publikDetail?: DetailAduanPublik | null,
  pendukungList: ItemPendukungLaporanku[] = [],
  ringkasanBatch?: RingkasanBatchLaporanku | null,
): ItemLaporanku {
  const status: StatusAduan = lap.aduan?.status ?? (lap.statusLaporan === "ditolak" ? "ditolak" : "menunggu_verifikasi");
  const kategori = lap.aduan?.kategoriNama ?? "Jalan & Jembatan";
  const alamat = publikDetail?.alamat ?? lap.aduan?.alamat ?? "Kota Semarang";
  const kecamatan = ekstrakKecamatan(alamat);
  // Hanya data asli: tanpa tebakan OPD/jenis dari kategori (dulu tampil seolah fakta sebelum disposisi).
  const opdAsli = publikDetail?.opd ?? ringkasanBatch?.opd ?? null;
  const opdNama = opdAsli?.nama ?? null;
  const opdSingkatan = opdAsli ? opdAsli.singkatan || opdAsli.nama : null;
  const aduanKode = lap.aduan?.kode ?? lap.kode;

  const deskripsiAsli = lap.deskripsi ?? publikDetail?.deskripsi ?? null;
  const jenisKerusakan =
    publikDetail?.jenisKerusakan ?? ringkasanBatch?.jenisKerusakan ?? null;
  const koordinat = publikDetail?.titik ?? koordinatUntukId(lap.aduan?.id ?? aduanKode, kecamatan);
  const skorPrioritas =
    publikDetail?.skorPrioritas ??
    aduanRingkas?.skorPrioritas ??
    ringkasanBatch?.skorPrioritas ??
    50;
  const keparahan = (
    publikDetail?.keparahan
      ? Math.min(5, Math.max(1, Math.round(publikDetail.keparahan)))
      : ringkasanBatch?.keparahan
        ? ringkasanBatch.keparahan
        : skorPrioritas >= 80
          ? 5
          : skorPrioritas >= 60
            ? 4
            : 3
  ) as 1 | 2 | 3 | 4 | 5;
  const jumlahPelapor =
    publikDetail?.jumlahPelapor ?? ringkasanBatch?.jumlahPelapor ?? 1;
  const dibuatDate = new Date(lap.dibuatPada);
  const tanggalMasuk = formatWaktuIndonesia(dibuatDate);
  const dibuatPadaIso = dibuatDate.toISOString();
  const fotoSebelumUrl =
    publikDetail?.fotoSebelumUrl ??
    ringkasanBatch?.fotoUrl ??
    (lap.aduan?.kode && ringkasanBatch?.adaFoto && status !== "ditolak"
      ? `/api/foto-publik/${encodeURIComponent(lap.aduan.kode)}/sebelum`
      : null);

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
    dibuatPadaIso,
    alasanTolak: lap.alasanTolak,
    fotoSebelumUrl,
    fotoSesudahUrl: publikDetail?.fotoSesudahUrl ?? null,
    faktorSkor: publikDetail?.faktorSkor ?? null,
    laporanUlang: lap.aduan?.laporanUlang ?? false,
    detailDimuat: Boolean(aduanRingkas || publikDetail || timelineDb.length > 0 || !lap.aduan),
    laporanUlangBaru: ringkasanBatch?.laporanUlang ?? null,
    timelineRiwayat: tambahLangkahLaporanUlang(
      susunRiwayatWarga(status, lap.statusLaporan, lap.dibuatPada, timelineDb, lap.alasanTolak),
      status,
      ringkasanBatch?.laporanUlang ?? null,
    ),
    pendukungList,
  };
}

/** Langkah penutup timeline (urutan lama → baru) untuk aduan selesai yang dilaporkan ulang. */
function tambahLangkahLaporanUlang(
  riwayat: ItemTimelineResmi[],
  status: StatusAduan,
  ulang: { id: string; kode: string; dibuatPada: string } | null,
): ItemTimelineResmi[] {
  if (!laporanUlangAktif({ status, laporanUlangBaru: ulang }) || !ulang) return riwayat;
  return [
    ...riwayat,
    {
      ke: status,
      dibuatPada: ulang.dibuatPada,
      olehRole: "warga",
      laporanUlangKode: ulang.kode,
      catatan: `Warga menilai perbaikan belum beres. Laporan ulang ${ulang.kode} dibuat dan menunggu verifikasi admin.`,
    },
  ];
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
    const tanggalContoh = parseTanggalContoh(c.tanggal);
    const tanggalMasuk = formatWaktuIndonesia(tanggalContoh);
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
      dibuatPadaIso: tanggalContoh.toISOString(),
      alasanTolak: null,
      timelineRiwayat: susunRiwayatWarga(
        status,
        statusLaporan,
        tanggalContoh,
        [],
      ),
      pendukungList: buatPendukungContoh(jumlahPelapor),
    };
  });
}

/**
 * Daftar "Laporan Terkait & Pendukung" di Laporanku: induk menuju detail aduan, pendukung menuju halamannya sendiri.
 * Aduan ditolak tidak punya halaman pendukung, jadi barisnya tanpa tautan.
 */
export function keItemPendukung(
  item: Pick<ItemLaporanku, "aduanKode" | "pendukungList">,
  ditolak: boolean,
): ItemPendukung[] {
  const dasar = `/warga/aduan/${encodeURIComponent(item.aduanKode)}`;
  let nomor = 0;
  return item.pendukungList.map((p) => {
    const href = p.peran === "utama" ? dasar : `${dasar}/pendukung/${++nomor}`;
    return {
      kunci: p.kode,
      judul: p.label,
      meta: [p.waktu, p.kode],
      deskripsi: p.deskripsi,
      fotoUrl: p.fotoUrl,
      milikSaya: p.milikSaya,
      href: ditolak ? undefined : href,
    };
  });
}
