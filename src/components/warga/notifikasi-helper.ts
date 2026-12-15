import type { NotifWargaItem } from "@/server/dal/notifikasi-warga";

const JAM = new Intl.DateTimeFormat("id-ID", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});
const TGL = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  timeZone: "Asia/Jakarta",
});
const HARI = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" });

export function formatRelatifWarga(iso: string, sekarang: number): string {
  const d = new Date(iso);
  const menit = Math.max(0, Math.round((sekarang - d.getTime()) / 60000));
  const hariIni = HARI.format(sekarang) === HARI.format(d);
  const kemarin = HARI.format(sekarang - 86400000) === HARI.format(d);
  if (hariIni && menit < 60) return `${Math.max(1, menit)} menit lalu`;
  if (hariIni) return `${Math.floor(menit / 60)} jam lalu`;
  if (kemarin) return `Kemarin ${JAM.format(d)}`;
  return `${TGL.format(d)} ${JAM.format(d)}`;
}

export function kelompokWaktuWarga(
  iso: string,
  sekarang: number,
): "Hari ini" | "Kemarin" | "Sebelumnya" {
  const h = HARI.format(new Date(iso));
  if (h === HARI.format(sekarang)) return "Hari ini";
  if (h === HARI.format(sekarang - 86400000)) return "Kemarin";
  return "Sebelumnya";
}

/** Fallback data notifikasi contoh bila database belum terkoneksi saat pratinjau lokal. */
export function buatContohNotifikasiWarga(sekarangMs: number): NotifWargaItem[] {
  return [
    {
      id: "contoh-notif-1",
      jenis: "aduan_selesai",
      judul: "Aduan Anda selesai diperbaiki: Drainase & Saluran (ADH-000010)",
      isi: "Cek hasil perbaikan before–after dan beri penilaian dalam 14 hari: sudah beres atau belum.",
      tautan: "/warga/laporanku?tab=nilai&kode=ADH-000010",
      kodeAduan: "ADH-000010",
      dibaca: false,
      waktu: new Date(sekarangMs - 25 * 60_000).toISOString(),
      tersimpanDb: false,
    },
    {
      id: "contoh-notif-2",
      jenis: "aduan_dikerjakan",
      judul: "Aduan Anda sedang dikerjakan: Jalan & Jembatan (ADH-000006)",
      isi: "Petugas Dinas Pekerjaan Umum sedang melakukan penanganan perbaikan di Jl. Mulawarman Raya, Tembalang.",
      tautan: "/warga/aduan/ADH-000006",
      kodeAduan: "ADH-000006",
      dibaca: false,
      waktu: new Date(sekarangMs - 3 * 3600_000).toISOString(),
      tersimpanDb: false,
    },
    {
      id: "contoh-notif-3",
      jenis: "laporan_diteruskan",
      judul: "Laporan Anda diteruskan ke OPD: Drainase & Saluran (ADH-000004)",
      isi: "Admin kota telah memverifikasi laporan dan mendisposisikan ke Dinas Pekerjaan Umum.",
      tautan: "/warga/aduan/ADH-000004",
      kodeAduan: "ADH-000004",
      dibaca: true,
      waktu: new Date(sekarangMs - 26 * 3600_000).toISOString(),
      tersimpanDb: false,
    },
    {
      id: "contoh-notif-4",
      jenis: "selesai_terverifikasi",
      judul: "Perbaikan terverifikasi tuntas: Lampu Penerangan (ADH-000014)",
      isi: "Terima kasih atas partisipasi Anda. Laporan ini telah dinyatakan selesai terverifikasi.",
      tautan: "/warga/laporanku?tab=nilai&kode=ADH-000014",
      kodeAduan: "ADH-000014",
      dibaca: true,
      waktu: new Date(sekarangMs - 4 * 86400_000).toISOString(),
      tersimpanDb: false,
    },
  ];
}
