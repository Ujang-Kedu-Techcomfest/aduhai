import "server-only";
import { sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { CARI_MAKS_PANJANG, escapeLike, normalisasiHalaman } from "@/domain/publik";
import { tambahHari } from "@/lib/tanggal";
import type { SesiPengguna } from "@/server/auth";
import { AksesDitolakError } from "@/server/dal/aduan";
import { buktiMenangSql, pengerjaanDetikSql } from "@/server/dal/kinerja";
import { penerimaanPertamaSql, rataSatuDesimal } from "@/server/dal/statistik";
import { selesaiPadaSql } from "@/server/dal/tanggapan";

/*
 * Riwayat pekerjaan operator (seluruh OPD) dan petugas (aduan dengan bukti lolos TERAKHIR miliknya).
 * Baris = aduan berstatus `selesai|selesai_terverifikasi` dengan minimal satu riwayat `selesai` (`ditolak` dan
 * `dibuka_kembali` tidak muncul). Semua filter dan paginasi di SQL; `total` memakai CTE `dasar` yang sama.
 * Tanpa identitas pelapor.
 */

export const HASIL_RIWAYAT = ["lolos", "lolos_setelah_foto_ulang", "laporan_ulang"] as const;
export type HasilRiwayat = (typeof HASIL_RIWAYAT)[number];
/** Batas baris ekspor CSV (Task 8) lewat `bacaRiwayatPekerjaan`. */
export const LIMIT_CSV_RIWAYAT = 10_000;
const DETIK_HARI = 86_400;

/** Filter tanggal atau hasil tidak sah. */
export class RiwayatFilterTidakSahError extends Error {
  constructor(pesan = "Filter riwayat tidak sah") {
    super(pesan);
    this.name = "RiwayatFilterTidakSahError";
  }
}

export type FilterRiwayat = {
  cari?: string | null;
  hasil?: HasilRiwayat;
  /** `YYYY-MM-DD` Asia/Jakarta, inklusif, pada waktu selesai. */
  dari?: string;
  sampai?: string;
};
export type InputRiwayat = FilterRiwayat & { halaman?: number; ukuran?: number };

export type ItemRiwayatPekerjaan = {
  aduanId: string;
  kode: string;
  kategoriNama: string;
  alamat: string | null;
  /** Riwayat `selesai` terakhir. */
  selesaiPada: Date;
  /** Hari (satu desimal) dari mulai/diterima sampai bukti lolos terakhir diambil; `null` bila tidak diketahui. */
  pengerjaanHari: number | null;
  /** `null` bila aduan tidak punya bukti lolos (data lama). */
  hasil: HasilRiwayat | null;
  tanggapan: { beres: number; belumBeres: number; rataBintang: number | null };
  /** Pemilik bukti lolos terakhir (cadangan: petugas yang ditugaskan); hanya untuk operator (`null` untuk petugas). */
  petugasNama: string | null;
  /** Hari utuh dari selesai sampai laporan ulang sah pertama; `null` tanpa laporan ulang. */
  laporanUlangHari: number | null;
};
export type HasilRiwayatPekerjaan = { item: ItemRiwayatPekerjaan[]; total: number };

function tanggalSah(s: unknown): string | undefined {
  if (s === undefined || s === null || s === "") return undefined;
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new RiwayatFilterTidakSahError("Tanggal harus berformat YYYY-MM-DD");
  const d = new Date(`${s}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) throw new RiwayatFilterTidakSahError("Tanggal tidak ada di kalender");
  return s;
}

type Cakupan = { operatorOpdId: string } | { petugasId: string };
function cakupanSesi(sesi: SesiPengguna): Cakupan {
  if (sesi.role === "operator" && sesi.opdId) return { operatorOpdId: sesi.opdId };
  if (sesi.role === "petugas") return { petugasId: sesi.id };
  throw new AksesDitolakError("Riwayat pekerjaan hanya untuk operator dan petugas");
}

/** CTE `dasar` (satu baris per aduan yang cocok) dan kondisi `hasil`. */
function susunDasar(c: Cakupan, f: FilterRiwayat): { dasar: SQL; hasil: SQL } {
  const dari = tanggalSah(f.dari);
  const sampai = tanggalSah(f.sampai);
  if (dari && sampai && dari > sampai) throw new RiwayatFilterTidakSahError("Tanggal awal setelah tanggal akhir");
  if (f.hasil !== undefined && !(HASIL_RIWAYAT as readonly unknown[]).includes(f.hasil)) throw new RiwayatFilterTidakSahError("Hasil tidak dikenal");
  const teks = typeof f.cari === "string" ? f.cari.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, CARI_MAKS_PANJANG) : "";

  const operator = "operatorOpdId" in c;
  const menang = operator
    ? buktiMenangSql(sql`a.opd_id = ${c.operatorOpdId}`)
    : buktiMenangSql(sql`a.id in (select m.aduan_id from bukti m where m.petugas_id = ${c.petugasId} and m.keputusan = 'lolos')`);
  const kondisi: SQL[] = [
    sql`a.status in ('selesai', 'selesai_terverifikasi')`,
    sql`sp.selesai_pada is not null`,
    operator ? sql`a.opd_id = ${c.operatorOpdId}` : sql`pm.petugas_id = ${c.petugasId}`,
  ];
  if (dari) kondisi.push(sql`sp.selesai_pada >= ${`${dari}T00:00:00+07:00`}::timestamptz`);
  if (sampai) kondisi.push(sql`sp.selesai_pada < ${`${tambahHari(sampai, 1)}T00:00:00+07:00`}::timestamptz`);
  if (teks) {
    const pola = `%${escapeLike(teks)}%`;
    kondisi.push(sql`(a.kode ilike ${pola} or a.alamat ilike ${pola})`);
  }
  const dasar = sql`dasar as (
    select a.id, a.kode, kat.nama as kategori_nama, a.alamat, sp.selesai_pada, pm.petugas_id as pemilik, a.petugas_id as ditugaskan,
           ${pengerjaanDetikSql(sql`a.mulai_dikerjakan_pada`, sql`tm.diterima`, sql`pm.diambil_pada`)} as detik,
           ul.pertama as ulang_pertama,
           case when pm.aduan_id is null then null
                when ul.pertama is not null then 'laporan_ulang'
                when exists (select 1 from bukti g where g.aduan_id = a.id and g.keputusan = 'gagal'
                             and (g.diambil_pada, g.id) < (pm.diambil_pada, pm.id))
                  or exists (select 1 from riwayat_status f where f.aduan_id = a.id and f.ke = 'foto_ulang')
                  then 'lolos_setelah_foto_ulang'
                else 'lolos' end as hasil
    from aduan a
    join kategori kat on kat.id = a.kategori_id
    cross join lateral (select ${selesaiPadaSql(sql`a.id`)} as selesai_pada) sp
    ${operator ? sql`left join` : sql`join`} ${menang} pm on pm.aduan_id = a.id
    cross join lateral (select ${penerimaanPertamaSql(sql`a.id`)} as diterima) tm
    cross join lateral (
      select min(u.dibuat_pada) as pertama from aduan u where u.aduan_asal_id = a.id and u.status <> 'ditolak'
    ) ul
    where ${sql.join(kondisi, sql` and `)}
  )`;
  return { dasar, hasil: f.hasil ? sql`d.hasil = ${f.hasil}` : sql`true` };
}

type Baris = {
  id: string; kode: string; kategori_nama: string; alamat: string | null; selesai_pada: Date | string; detik: number | null;
  hasil: HasilRiwayat | null; beres: number; belum: number; rata: number | null; petugas_nama: string | null; hari_ulang: number | null;
};

/**
 * Inti query riwayat (dipakai daftar dan ekspor CSV). `limit`/`offset` dipasang di SQL; `total` = jumlah baris
 * dengan filter yang sama. Operator: aduan OPD sendiri; petugas: aduan dengan bukti lolos terakhir miliknya.
 * Filter tidak sah melempar `RiwayatFilterTidakSahError`; role lain `AksesDitolakError`.
 */
export async function bacaRiwayatPekerjaan(
  sesi: SesiPengguna,
  filter: FilterRiwayat,
  halaman: { limit: number; offset: number },
): Promise<HasilRiwayatPekerjaan> {
  const c = cakupanSesi(sesi);
  const { dasar, hasil } = susunDasar(c, filter);
  const operator = "operatorOpdId" in c;
  const limit = Math.max(1, Math.min(LIMIT_CSV_RIWAYAT, Math.trunc(halaman.limit)));
  const offset = Math.max(0, Math.trunc(halaman.offset));
  const [rows, [hitung]] = await Promise.all([
    db.execute<Baris>(sql`
      with ${dasar}
      select d.id, d.kode, d.kategori_nama, d.alamat, d.selesai_pada, d.detik, d.hasil,
             tg.beres, tg.belum, tg.rata,
             ${operator ? sql`p.nama` : sql`null::text`} as petugas_nama,
             case when d.ulang_pertama is not null
               then greatest(0, floor(extract(epoch from (d.ulang_pertama - d.selesai_pada)) / ${sql.raw(String(DETIK_HARI))}))::int end as hari_ulang
      from (select * from dasar d where ${hasil} order by d.selesai_pada desc, d.id desc limit ${limit} offset ${offset}) d
      ${operator ? sql`left join profil p on p.id = coalesce(d.pemilik, d.ditugaskan)` : sql``}
      cross join lateral (
        select (count(*) filter (where t.nilai = 'beres'))::int as beres,
               (count(*) filter (where t.nilai = 'belum_beres'))::int as belum,
               round(avg(t.bintang)::numeric, 1)::float8 as rata
        from tanggapan t where t.aduan_id = d.id
      ) tg
      order by d.selesai_pada desc, d.id desc`),
    db.execute<{ n: number }>(sql`with ${dasar} select count(*)::int as n from dasar d where ${hasil}`),
  ]);
  return {
    total: hitung?.n ?? 0,
    item: rows.map((b) => ({
      aduanId: b.id,
      kode: b.kode,
      kategoriNama: b.kategori_nama,
      alamat: b.alamat,
      selesaiPada: new Date(b.selesai_pada),
      pengerjaanHari: b.detik === null ? null : rataSatuDesimal(Number(b.detik) / 86_400),
      hasil: b.hasil,
      tanggapan: { beres: b.beres, belumBeres: b.belum, rataBintang: b.rata === null ? null : Number(b.rata) },
      petugasNama: b.petugas_nama,
      laporanUlangHari: b.hari_ulang,
    })),
  };
}

/** Riwayat pekerjaan berhalaman (`ukuran` 10/25/50/100, selain itu 10; `halaman` 1..1000). */
export async function listRiwayatPekerjaan(sesi: SesiPengguna, input: InputRiwayat): Promise<HasilRiwayatPekerjaan> {
  const { halaman, ukuran } = normalisasiHalaman(input.halaman, input.ukuran);
  const { halaman: _h, ukuran: _u, ...filter } = input;
  void _h;
  void _u;
  return bacaRiwayatPekerjaan(sesi, filter, { limit: ukuran, offset: (halaman - 1) * ukuran });
}
