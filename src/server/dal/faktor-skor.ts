import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import type { FaktorSkor } from "@/domain/prioritas";
import { bacaPengaturan } from "@/server/dal/pengaturan";

/** Faktor penyusun skor prioritas satu aduan (sama dengan hitung ulang di server/dal/laporan.ts). */
export async function bacaFaktorSkor(aduanId: string): Promise<FaktorSkor | null> {
  const [[a], pengaturan] = await Promise.all([
    db.execute(sql`
      select a.keparahan,
             (select count(distinct l.pelapor_id) from laporan l where l.aduan_id = a.id) as pelapor,
             extract(epoch from (now() - a.dibuat_pada)) / 86400 as umur_hari,
             lp.nama as lp_nama, lp.tambahan_skor as lp_skor,
             ST_Distance(a.lokasi::geography, lp.lokasi::geography) as lp_jarak
      from aduan a
      left join lateral (
        select x.nama, x.tambahan_skor, x.lokasi from lokasi_penting x
        where ST_DWithin(a.lokasi::geography, x.lokasi::geography, x.radius_m)
        order by x.tambahan_skor desc, ST_Distance(a.lokasi::geography, x.lokasi::geography) asc limit 1
      ) lp on true
      where a.id = ${aduanId}::uuid`) as unknown as Promise<
      Array<{ keparahan: number; pelapor: number; umur_hari: number; lp_nama: string | null; lp_skor: number | null; lp_jarak: number | null }>
    >,
    bacaPengaturan(),
  ]);
  if (!a) return null;
  return {
    keparahan: Number(a.keparahan),
    jumlahPelapor: Math.max(Number(a.pelapor), 1),
    umurHari: Math.max(Math.floor(Number(a.umur_hari)), 0),
    lokasiPenting: a.lp_nama
      ? { nama: a.lp_nama, jarakM: Math.round(Number(a.lp_jarak)), faktor: Math.min(Number(a.lp_skor) / 30, 1) }
      : null,
    bobot: pengaturan.bobot,
  };
}
