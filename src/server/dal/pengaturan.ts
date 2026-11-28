import "server-only";
import { db } from "@/db";
import { pengaturan } from "@/db/schema";
import { BOBOT_BAWAAN, type BobotPrioritas } from "@/domain/prioritas";

export type PengaturanSistem = {
  radiusDuplikatM: number;
  bobot: BobotPrioritas;
};

const RADIUS_DUPLIKAT_BAWAAN_M = 20;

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
      bobot: { ...BOBOT_BAWAAN },
    };
  return {
    radiusDuplikatM: p.radiusDuplikatM,
    bobot: {
      keparahan: p.bobotKeparahan,
      lokasiPenting: p.bobotLokasiPenting,
      pelapor: p.bobotPelapor,
      umur: p.bobotUmur,
    },
  };
}
