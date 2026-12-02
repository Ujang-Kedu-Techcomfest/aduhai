import "server-only";
import type { SelCsv } from "@/lib/csv";
import type { SesiPengguna } from "@/server/auth";
import { bacaRiwayatPekerjaan, LIMIT_CSV_RIWAYAT, type HasilRiwayat } from "./riwayat-pekerjaan";

const LABEL_HASIL: Record<HasilRiwayat, string> = {
  lolos: "Lolos pertama",
  lolos_setelah_foto_ulang: "Lolos setelah foto ulang",
  laporan_ulang: "Ada laporan ulang",
};

/** Baris CSV riwayat pekerjaan: query dan cakupan sama dengan halaman (`bacaRiwayatPekerjaan`), maksimal 10.000 baris. */
export async function bacaRiwayatCsv(
  sesi: SesiPengguna,
  f: { cari?: string; hasil?: string; dari?: string; sampai?: string },
): Promise<{ baris: SelCsv[][]; total: number }> {
  const r = await bacaRiwayatPekerjaan(sesi, f as Parameters<typeof bacaRiwayatPekerjaan>[1], { limit: LIMIT_CSV_RIWAYAT, offset: 0 });
  const wib = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta", dateStyle: "short", timeStyle: "short" });
  return {
    total: r.total,
    baris: r.item.map((i) => [
      i.kode, i.kategoriNama, i.alamat ?? "", wib.format(i.selesaiPada), i.pengerjaanHari, i.hasil ? LABEL_HASIL[i.hasil] : "",
      i.tanggapan.beres, i.tanggapan.belumBeres, i.tanggapan.rataBintang, i.petugasNama ?? "", i.laporanUlangHari,
    ]),
  };
}
