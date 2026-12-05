import "server-only";
import { sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { tingkatPrioritas, type TingkatPrioritas } from "@/domain/prioritas";
import { escapeLike } from "@/domain/publik";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { LIMIT_CSV, rentangSkor, type FilterAduanUnduh } from "@/domain/unduh";
import { tambahHari } from "@/lib/tanggal";
import { getTampilanStatus } from "@/lib/status-tampilan";
import type { SelCsv } from "@/lib/csv";
import type { StatusAduan } from "@/domain/status";
import type { SesiPengguna } from "@/server/auth";
import { AksesDitolakError } from "./aduan";

const LABEL_TINGKAT: Record<TingkatPrioritas, string> = { kritis: "Kritis", tinggi: "Tinggi", sedang: "Sedang", rendah: "Rendah" };

type Baris = {
  kode: string; kategori: string; alamat: string | null; kecamatan: string | null; opd: string | null;
  status: StatusAduan; skor: number; jumlah_laporan: number; masuk: string; total: number;
};

/**
 * Baris CSV Daftar Aduan (admin): satu query dengan filter di SQL, urut skor menurun lalu tertua, maksimal
 * `LIMIT_CSV`. `total` = jumlah yang cocok (bisa melebihi baris). Tanpa identitas pelapor dan tanpa URL foto.
 */
export async function bacaAduanCsv(sesi: SesiPengguna, f: FilterAduanUnduh): Promise<{ baris: SelCsv[][]; total: number }> {
  if (sesi.role !== "admin") throw new AksesDitolakError("Hanya admin.");
  const { ambang } = await bacaPengaturan();
  const w: SQL[] = [];
  if (f.status) w.push(sql`a.status::text = ${f.status}`);
  if (f.opd === "belum") w.push(sql`a.opd_id is null`);
  else if (f.opd) w.push(sql`a.opd_id = ${f.opd}::uuid`);
  if (f.kategori) w.push(sql`k.nama = ${f.kategori}`);
  if (f.kecamatan) w.push(sql`kc.nama = ${f.kecamatan}`);
  if (f.prioritas) {
    const { min, max } = rentangSkor(f.prioritas, ambang);
    if (min !== null) w.push(sql`a.skor_prioritas >= ${min}`);
    if (max !== null) w.push(sql`a.skor_prioritas <= ${max}`);
  }
  if (f.hari) w.push(sql`a.dibuat_pada >= now() - make_interval(secs => ${f.hari * 86_400})`);
  if (f.dari) w.push(sql`a.dibuat_pada >= ${`${f.dari}T00:00:00+07:00`}::timestamptz`);
  if (f.sampai) w.push(sql`a.dibuat_pada < ${`${tambahHari(f.sampai, 1)}T00:00:00+07:00`}::timestamptz`);
  if (f.cari) {
    const pola = `%${escapeLike(f.cari)}%`;
    w.push(sql`(a.kode ilike ${pola} or k.nama ilike ${pola} or a.alamat ilike ${pola})`);
  }
  const rows = await db.execute<Baris>(sql`
    select a.kode, k.nama as kategori, a.alamat, kc.nama as kecamatan, o.singkatan as opd, a.status,
           a.skor_prioritas::int as skor,
           (select count(*)::int from laporan l where l.aduan_id = a.id) as jumlah_laporan,
           to_char(a.dibuat_pada at time zone 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI') as masuk,
           (count(*) over ())::int as total
    from aduan a
    join kategori k on k.id = a.kategori_id
    left join kecamatan kc on kc.id = a.kecamatan_id
    left join opd o on o.id = a.opd_id
    ${w.length ? sql`where ${sql.join(w, sql` and `)}` : sql``}
    order by a.skor_prioritas desc, a.dibuat_pada asc, a.id asc
    limit ${LIMIT_CSV}`);
  return {
    total: rows[0]?.total ?? 0,
    baris: rows.map((b) => [
      b.kode, b.kategori, b.alamat ?? "", b.kecamatan ?? "", b.opd ?? "", getTampilanStatus(b.status).label,
      b.skor, LABEL_TINGKAT[tingkatPrioritas(b.skor, ambang)], b.jumlah_laporan, b.masuk,
    ]),
  };
}
