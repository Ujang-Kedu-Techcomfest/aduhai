import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { pengaturan } from "@/db/schema";
import { AMBANG_BAWAAN, BOBOT_BAWAAN, type AmbangTingkat, type BobotPrioritas } from "@/domain/prioritas";

export type PengaturanSistem = {
  radiusDuplikatM: number;
  radiusBuktiM: number;
  akurasiGpsMaksM: number;
  ambangKeyakinanAi: number;
  masaTanggapanHari: number;
  batasFotoUlangHari: number;
  bobot: BobotPrioritas;
  ambang: AmbangTingkat;
  maksPerpanjangan: number;
  maksTambahanHari: number;
  jamBerhentiSaatCek: boolean;
  pengingatHari: number;
  izinGaleriWarga: boolean;
  tolakOtomatisTidakRelevan: boolean;
  notifPelaporSelesai: boolean;
};

const SAKLAR_BAWAAN = {
  maksPerpanjangan: 1,
  maksTambahanHari: 7,
  jamBerhentiSaatCek: true,
  pengingatHari: 1,
  izinGaleriWarga: true,
  tolakOtomatisTidakRelevan: true,
  notifPelaporSelesai: true,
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
      ambang: { ...AMBANG_BAWAAN },
      ...SAKLAR_BAWAAN,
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
    ambang: { kritis: p.ambangKritis, tinggi: p.ambangTinggi, sedang: p.ambangSedang },
    maksPerpanjangan: p.maksPerpanjangan,
    maksTambahanHari: p.maksTambahanHari,
    jamBerhentiSaatCek: p.jamBerhentiSaatCek,
    pengingatHari: p.pengingatHari,
    izinGaleriWarga: p.izinGaleriWarga,
    tolakOtomatisTidakRelevan: p.tolakOtomatisTidakRelevan,
    notifPelaporSelesai: p.notifPelaporSelesai,
  };
}

export type PengaturanTransparansiPublik = Pick<
  PengaturanSistem,
  "radiusDuplikatM" | "radiusBuktiM" | "masaTanggapanHari" | "bobot" | "ambang"
>;

/** Parameter transparansi sistem untuk halaman publik (bobot prioritas, ambang, radius, masa tanggapan). Ter-cache. */
export async function bacaPengaturanPublik(): Promise<PengaturanTransparansiPublik> {
  "use cache";
  cacheTag("pengaturan");
  cacheLife("minutes");
  const p = await bacaPengaturan();
  return {
    radiusDuplikatM: p.radiusDuplikatM,
    radiusBuktiM: p.radiusBuktiM,
    masaTanggapanHari: p.masaTanggapanHari,
    bobot: p.bobot,
    ambang: p.ambang,
  };
}
