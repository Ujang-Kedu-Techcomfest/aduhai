import "server-only";
import { db } from "@/db";
import { pengaturan } from "@/db/schema";
import { BOBOT_BAWAAN, type BobotPrioritas } from "@/domain/prioritas";

export type PengaturanSistem = {
  radiusDuplikatM: number;
  radiusBuktiM: number;
  akurasiGpsMaksM: number;
  ambangKeyakinanAi: number;
  masaTanggapanHari: number;
  batasFotoUlangHari: number;
  bobot: BobotPrioritas;
};

const RADIUS_DUPLIKAT_BAWAAN_M = 20;
const RADIUS_BUKTI_BAWAAN_M = 30;
const AKURASI_GPS_MAKS_BAWAAN_M = 50;
const AMBANG_KEYAKINAN_AI_BAWAAN = 0.75;
const MASA_TANGGAPAN_BAWAAN_HARI = 14;
const BATAS_FOTO_ULANG_BAWAAN_HARI = 3;

/** Klien Drizzle: `db` atau `tx` dari `db.transaction`. */
export type DbAtauTx = Pick<typeof db, "select">;

/** Baca pengaturan (satu baris). Baris hilang: pakai bawaan 20 m dan `BOBOT_BAWAAN`. */
export async function bacaPengaturan(
  klien: DbAtauTx = db,
): Promise<PengaturanSistem> {
  const [p] = await klien.select().from(pengaturan).limit(1);
  if (!p)
    return {
      radiusDuplikatM: RADIUS_DUPLIKAT_BAWAAN_M,
      radiusBuktiM: RADIUS_BUKTI_BAWAAN_M,
      akurasiGpsMaksM: AKURASI_GPS_MAKS_BAWAAN_M,
      ambangKeyakinanAi: AMBANG_KEYAKINAN_AI_BAWAAN,
      masaTanggapanHari: MASA_TANGGAPAN_BAWAAN_HARI,
      batasFotoUlangHari: BATAS_FOTO_ULANG_BAWAAN_HARI,
      bobot: { ...BOBOT_BAWAAN },
    };
  return {
    radiusDuplikatM: p.radiusDuplikatM,
    radiusBuktiM: p.radiusBuktiM,
    akurasiGpsMaksM: p.akurasiGpsMaksM,
    ambangKeyakinanAi: p.ambangKeyakinanAi,
    masaTanggapanHari: p.masaTanggapanHari,
    batasFotoUlangHari: p.batasFotoUlangHari,
    bobot: {
      keparahan: p.bobotKeparahan,
      lokasiPenting: p.bobotLokasiPenting,
      pelapor: p.bobotPelapor,
      umur: p.bobotUmur,
    },
  };
}
