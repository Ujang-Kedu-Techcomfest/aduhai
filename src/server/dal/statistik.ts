import "server-only";
import { sql, type SQL } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { listAduanPublik, listAduanPublikTanpaCache, type AduanPublik } from "@/server/dal/publik";

/*
 * Statistik publik, titik rawan, dan peringkat wilayah. Dihitung langsung dengan satu query teragregasi per
 * fungsi (tanpa tabel ringkasan), lalu di-cache Next (tag `aduan-publik`, `cacheLife("minutes")`). Setiap
 * fungsi publik punya varian `TanpaCache` untuk test. Tidak ada id/nama/kontak orang di keluaran mana pun.
 */

/** Radius klaster titik rawan (meter, bidang EPSG:32749) dan minimal aduan per klaster. */
export const KLASTER_EPS_M = 50;
export const KLASTER_MIN_ADUAN = 3;
const LIMIT_BAWAAN = 50;
const LIMIT_MAKS = 10000;

function batasi(limit: number | undefined): number {
  if (limit === undefined || !Number.isFinite(limit)) return LIMIT_BAWAAN;
  return Math.min(LIMIT_MAKS, Math.max(1, Math.trunc(limit)));
}

/** Persen bilangan bulat; penyebut 0 (belum ada data) menghasilkan `null`, bukan 0. */
export function persenBulat(pembilang: number, penyebut: number): number | null {
  if (!(penyebut > 0)) return null;
  return Math.round((100 * pembilang) / penyebut);
}

/** Satu desimal; `null`/NaN (tanpa data) tetap `null`. */
export function rataSatuDesimal(nilai: number | null): number | null {
  if (nilai === null || !Number.isFinite(nilai)) return null;
  return Math.round(nilai * 10) / 10;
}

// ---------------------------------------------------------------------------------------------------------
// Potongan SQL bersama (dipakai Task 5-7: kinerja OPD, dashboard, riwayat). Setiap fungsi mengembalikan
// subquery bertanda kurung yang dipakai sebagai tabel turunan, mis. `sql`select ... from ${responsSql()} r``.
// ---------------------------------------------------------------------------------------------------------

/**
 * Waktu penerimaan PERTAMA operator atas aduan (skalar, `null` bila belum pernah): riwayat `dari='didisposisikan'`,
 * `ke='dikerjakan'` dengan `(dibuat_pada, id)` terkecil. Satu-satunya definisi "diterima"; dipakai `responsSql`
 * dan hitungan waktu pengerjaan.
 */
export function penerimaanPertamaSql(aduanIdSql: SQL): SQL {
  return sql`(select rs.dibuat_pada from riwayat_status rs
    where rs.aduan_id = ${aduanIdSql} and rs.ke = 'dikerjakan' and rs.dari = 'didisposisikan'
    order by rs.dibuat_pada asc, rs.id asc limit 1)`;
}

/**
 * RESPONS: satu baris per aduan (bukan `ditolak`) yang pernah diterima operator.
 * Kolom: `aduan_id`, `opd_id` (OPD aduan saat ini), `diterima_pada` (riwayat penerimaan pertama), `detik`
 * (selisih detik penerimaan dengan riwayat `ke='didisposisikan'` TERAKHIR sebelum/pada penerimaan itu).
 *
 * Penerimaan = riwayat `dari='didisposisikan'` dan `ke='dikerjakan'`; yang dipakai hanya yang PERTAMA
 * (`dibuat_pada, id`), jadi aduan yang dikembalikan lalu didisposisikan ulang hanya menghitung pasangan yang
 * mengarah ke penerimaan pertama, dan penerimaan susulan tidak menambah baris. Baris historis
 * `menunggu_cek_bukti -> dikerjakan` bukan penerimaan. Aduan tanpa pasangan tidak muncul (tanpa data).
 *
 * Pengelompokan per OPD dan bulan Jakarta:
 * `group by r.opd_id, date_trunc('month', r.diterima_pada at time zone 'Asia/Jakarta')`, rata-rata `avg(r.detik)`.
 */
export function responsSql(): SQL {
  return sql`(
    select a.id as aduan_id, a.opd_id, t.dibuat_pada as diterima_pada,
           extract(epoch from (t.dibuat_pada - d.dibuat_pada))::float8 as detik
    from aduan a
    join lateral (select ${penerimaanPertamaSql(sql`a.id`)} as dibuat_pada) t on t.dibuat_pada is not null
    join lateral (
      select rs.dibuat_pada from riwayat_status rs
      where rs.aduan_id = a.id and rs.ke = 'didisposisikan' and rs.dibuat_pada <= t.dibuat_pada
      order by rs.dibuat_pada desc, rs.id desc limit 1
    ) d on true
    where a.status <> 'ditolak'
  )`;
}

/**
 * BUKTI PERTAMA: satu baris per aduan (bukan `ditolak`) yang punya bukti, yaitu bukti dengan
 * `(diambil_pada, id)` terkecil. Kolom: `aduan_id`, `opd_id` (OPD aduan saat ini), `petugas_id`, `diambil_pada`,
 * `keputusan` (`lolos|perlu_tinjau|gagal`, `null` = menunggu AI). Persen lolos pertama dihitung lewat
 * `lolosPertamaSql` (satu-satunya rumus pembilang dan penyebut).
 */
export function buktiPertamaSql(): SQL {
  return sql`(
    select distinct on (b.aduan_id) b.aduan_id, a.opd_id, b.petugas_id, b.diambil_pada, b.keputusan
    from bukti b join aduan a on a.id = b.aduan_id
    where a.status <> 'ditolak'
    order by b.aduan_id, b.diambil_pada asc, b.id asc
  )`;
}

/**
 * LOLOS PERTAMA, rumus tunggal: dua agregat `lolos` dan `diputuskan` atas kolom `keputusan` dari `buktiPertamaSql`.
 * Diputuskan = `lolos` atau `gagal`. `perlu_tinjau` (menunggu admin) dan `null` (menunggu AI) BELUM diputuskan, jadi
 * bukan pembilang maupun penyebut. Keputusan admin menulis `bukti.keputusan` (`sahkan` = `lolos`, `foto_ulang` =
 * `gagal`), jadi bukti ragu ikut dihitung begitu admin memutuskan. Pakai `persenBulat(lolos, diputuskan)`.
 */
export function lolosPertamaSql(keputusan: SQL): SQL {
  return sql`(count(*) filter (where ${keputusan} = 'lolos'))::int as lolos,
    (count(*) filter (where ${keputusan} in ('lolos', 'gagal')))::int as diputuskan`;
}

/**
 * KLASTER titik rawan: aduan bukan `ditolak`, 12 bulan terakhir, dikelompokkan per kategori memakai
 * `ST_ClusterDBSCAN` (window function, `partition by kategori_id`) pada EPSG:32749 (meter), eps 50 m, minimal 3
 * aduan; titik noise (cid null) dibuang. Kolom: `kategori_id`, `kategori_nama`, `kecamatan_nama` (paling
 * banyak yang non-null, `null` bila tak ada), `lat`/`lng` (centroid anggota, kembali ke 4326), `jumlah_aduan`,
 * `jumlah_ulang` (anggota ber-`aduan_asal_id`), `aduan_terakhir_pada`. Sumber tunggal untuk daftar titik rawan
 * dan angka `titikRawan`.
 */
export function klasterRawanSql(): SQL {
  return sql`(
    select k.kategori_id, kat.nama as kategori_nama,
           (mode() within group (order by kc.nama) filter (where kc.nama is not null)) as kecamatan_nama,
           ST_Y(ST_Transform(ST_Centroid(ST_Collect(k.g)), 4326)) as lat,
           ST_X(ST_Transform(ST_Centroid(ST_Collect(k.g)), 4326)) as lng,
           count(*)::int as jumlah_aduan,
           count(k.asal_id)::int as jumlah_ulang,
           max(k.dibuat_pada) as aduan_terakhir_pada
    from (
      select a.kategori_id, a.kecamatan_id, asal.id as asal_id, a.dibuat_pada, ST_Transform(a.lokasi, 32749) as g,
             ST_ClusterDBSCAN(ST_Transform(a.lokasi, 32749), eps => ${sql.raw(String(KLASTER_EPS_M))}, minpoints => ${sql.raw(String(KLASTER_MIN_ADUAN))})
               over (partition by a.kategori_id) as cid
      from aduan a
      left join aduan asal on asal.id = a.aduan_asal_id and asal.status <> 'ditolak' -- asal ditolak: bukan laporan ulang
      where a.status <> 'ditolak' and a.dibuat_pada >= now() - interval '12 months'
    ) k
    join kategori kat on kat.id = k.kategori_id
    left join kecamatan kc on kc.id = k.kecamatan_id
    where k.cid is not null
    group by k.kategori_id, kat.nama, k.cid
  )`;
}

// ---------------------------------------------------------------------------------------------------------
// Statistik publik
// ---------------------------------------------------------------------------------------------------------

export type StatistikMentah = {
  totalLaporan: number;
  totalAduan: number;
  selesai: number;
  terverifikasi: number;
  laporanDigabung: number;
  /** Aduan bukan ditolak yang punya riwayat `ke='selesai'`. */
  pernahSelesai: number;
  /** Di antara `pernahSelesai`, yang berstatus `selesai_terverifikasi`. */
  terverifikasiPernahSelesai: number;
  jumlahRespons: number;
  detikRespons: number;
  titikRawan: number;
};

export type StatistikPublik = {
  totalLaporan: number;
  totalAduan: number;
  selesai: number;
  terverifikasi: number;
  /** % bulat terverifikasi / pernah selesai; `null` bila belum ada aduan yang pernah selesai. */
  persenTerverifikasi: number | null;
  laporanDigabung: number;
  /** Rata-rata jam disposisi terakhir sampai diterima operator (satu desimal); `null` tanpa data. */
  responsJam: number | null;
  titikRawan: number;
};

/** Pemetaan murni mentah -> publik (diuji langsung untuk perilaku data kosong). */
export function petakanStatistik(m: StatistikMentah): StatistikPublik {
  return {
    totalLaporan: m.totalLaporan,
    totalAduan: m.totalAduan,
    selesai: m.selesai,
    terverifikasi: m.terverifikasi,
    persenTerverifikasi: persenBulat(m.terverifikasiPernahSelesai, m.pernahSelesai),
    laporanDigabung: m.laporanDigabung,
    responsJam: m.jumlahRespons > 0 ? rataSatuDesimal(m.detikRespons / m.jumlahRespons / 3600) : null,
    titikRawan: m.titikRawan,
  };
}

/**
 * Hitungan mentah dalam satu query. Definisi:
 * - `totalLaporan`: laporan bukan `ditolak` dan tidak menempel pada aduan `ditolak`.
 * - `laporanDigabung`: laporan `digabung` (dukungan atau hasil gabung admin) pada aduan bukan `ditolak`.
 * - `totalAduan`: aduan bukan `ditolak`; `selesai`: `selesai` + `selesai_terverifikasi`; `terverifikasi`: `selesai_terverifikasi`.
 */
export async function bacaStatistikMentah(): Promise<StatistikMentah> {
  const [r] = await db.execute<{
    total_laporan: number;
    laporan_digabung: number;
    total_aduan: number;
    selesai: number;
    terverifikasi: number;
    pernah_selesai: number;
    terverifikasi_pernah_selesai: number;
    jumlah_respons: number;
    detik_respons: number;
    titik_rawan: number;
  }>(sql`
    select
      (select count(*)::int from laporan l left join aduan a on a.id = l.aduan_id
        where l.status_laporan <> 'ditolak' and (l.aduan_id is null or a.status <> 'ditolak')) as total_laporan,
      (select count(*)::int from laporan l join aduan a on a.id = l.aduan_id
        where l.status_laporan = 'digabung' and a.status <> 'ditolak') as laporan_digabung,
      ag.total_aduan, ag.selesai, ag.terverifikasi, ag.pernah_selesai, ag.terverifikasi_pernah_selesai,
      rs.jumlah_respons, rs.detik_respons,
      (select count(*)::int from ${klasterRawanSql()} kl) as titik_rawan
    from (
      select count(*) filter (where a.status <> 'ditolak')::int as total_aduan,
             count(*) filter (where a.status in ('selesai', 'selesai_terverifikasi'))::int as selesai,
             count(*) filter (where a.status = 'selesai_terverifikasi')::int as terverifikasi,
             count(*) filter (where a.status <> 'ditolak' and ps.aduan_id is not null)::int as pernah_selesai,
             count(*) filter (where a.status = 'selesai_terverifikasi' and ps.aduan_id is not null)::int as terverifikasi_pernah_selesai
      from aduan a
      left join (select distinct aduan_id from riwayat_status where ke = 'selesai') ps on ps.aduan_id = a.id
    ) ag,
    (select count(*)::int as jumlah_respons, coalesce(sum(r.detik), 0)::float8 as detik_respons
       from ${responsSql()} r) rs`);
  return {
    totalLaporan: r.total_laporan,
    totalAduan: r.total_aduan,
    selesai: r.selesai,
    terverifikasi: r.terverifikasi,
    laporanDigabung: r.laporan_digabung,
    pernahSelesai: r.pernah_selesai,
    terverifikasiPernahSelesai: r.terverifikasi_pernah_selesai,
    jumlahRespons: r.jumlah_respons,
    detikRespons: Number(r.detik_respons),
    titikRawan: r.titik_rawan,
  };
}

/** Inti tanpa cache (diuji). */
export async function getStatistikPublikTanpaCache(): Promise<StatistikPublik> {
  return petakanStatistik(await bacaStatistikMentah());
}

/** Statistik untuk beranda publik. Ter-cache; disegarkan oleh `revalidateTag("aduan-publik", "max")`. */
export async function getStatistikPublik(): Promise<StatistikPublik> {
  "use cache";
  cacheTag("aduan-publik");
  cacheLife("minutes");
  return getStatistikPublikTanpaCache();
}

// ---------------------------------------------------------------------------------------------------------
// Beranda publik
// ---------------------------------------------------------------------------------------------------------

export type BerandaPublik = {
  /** Aduan berstatus `selesai` + `selesai_terverifikasi` ("Laporan Tuntas" di Figma), bukan "pernah selesai". */
  tuntas: number;
  persenTerverifikasi: number | null;
  responsJam: number | null;
  titikRawan: number;
  terbaru: AduanPublik[];
};

const TERBARU_BAWAAN = 6;

/** Pemetaan murni statistik + daftar terbaru -> beranda. Tanpa data: tuntas 0, persen/respons `null`, daftar `[]`. */
export function rakitBeranda(s: StatistikPublik, terbaru: AduanPublik[]): BerandaPublik {
  return {
    tuntas: s.selesai,
    persenTerverifikasi: s.persenTerverifikasi,
    responsJam: s.responsJam,
    titikRawan: s.titikRawan,
    terbaru,
  };
}

/** Tanpa cache (diuji); tidak ada SQL baru, hanya komposisi dua fungsi yang sudah ada, paralel. */
export async function getBerandaPublikTanpaCache(terbaru: number = TERBARU_BAWAAN): Promise<BerandaPublik> {
  const [s, t] = await Promise.all([getStatistikPublikTanpaCache(), listAduanPublikTanpaCache(terbaru)]);
  return rakitBeranda(s, t);
}

/**
 * Ringkasan beranda publik: menyusun `getStatistikPublik` dan `listAduanPublik` (keduanya ter-cache dengan
 * tag `aduan-publik`) secara paralel. Galat database dilempar apa adanya (tidak disamarkan jadi data kosong).
 */
export async function getBerandaPublik(o: { terbaru?: number } = {}): Promise<BerandaPublik> {
  const n = Math.min(50, Math.max(1, Math.trunc(o.terbaru ?? TERBARU_BAWAAN) || TERBARU_BAWAAN));
  const [s, t] = await Promise.all([getStatistikPublik(), listAduanPublik(n)]);
  return rakitBeranda(s, t);
}

// ---------------------------------------------------------------------------------------------------------
// Titik rawan
// ---------------------------------------------------------------------------------------------------------

export type TitikRawan = {
  kategoriNama: string;
  kecamatanNama: string | null;
  pusat: { lat: number; lng: number };
  jumlahAduan: number;
  jumlahUlang: number;
  aduanTerakhirPada: Date;
};

/** Klaster aduan per kategori (lihat `klasterRawanSql`), terbanyak dulu, lalu terbaru. Bawaan 50, maksimal 10.000. */
export async function listTitikRawanTanpaCache(o: { limit?: number } = {}): Promise<TitikRawan[]> {
  const rows = await db.execute<{
    kategori_nama: string;
    kecamatan_nama: string | null;
    lat: number;
    lng: number;
    jumlah_aduan: number;
    jumlah_ulang: number;
    aduan_terakhir_pada: Date | string;
  }>(sql`
    select kl.kategori_nama, kl.kecamatan_nama, kl.lat, kl.lng, kl.jumlah_aduan, kl.jumlah_ulang, kl.aduan_terakhir_pada
    from ${klasterRawanSql()} kl
    order by kl.jumlah_aduan desc, kl.aduan_terakhir_pada desc, kl.kategori_nama asc, kl.lat asc, kl.lng asc
    limit ${batasi(o.limit)}`);
  return rows.map((r) => ({
    kategoriNama: r.kategori_nama,
    kecamatanNama: r.kecamatan_nama,
    pusat: { lat: Number(r.lat), lng: Number(r.lng) },
    jumlahAduan: r.jumlah_aduan,
    jumlahUlang: r.jumlah_ulang,
    aduanTerakhirPada: new Date(r.aduan_terakhir_pada),
  }));
}

/** Titik rawan untuk publik. Ter-cache (tag `aduan-publik`). */
export async function listTitikRawan(o: { limit?: number } = {}): Promise<TitikRawan[]> {
  // Batas dinormalisasi di luar cache: kunci cache hanya bilangan bulat 1..10.000.
  return listTitikRawanCache(batasi(o.limit));
}

async function listTitikRawanCache(limit: number): Promise<TitikRawan[]> {
  "use cache";
  cacheTag("aduan-publik");
  cacheLife("minutes");
  return listTitikRawanTanpaCache({ limit });
}

// ---------------------------------------------------------------------------------------------------------
// Peringkat wilayah
// ---------------------------------------------------------------------------------------------------------

export type PeringkatWilayah = {
  kecamatanNama: string;
  /** Kategori yang paling banyak dilaporkan di kecamatan itu (seri: urut abjad). */
  kategoriNama: string;
  /** Aduan bukan ditolak, 12 bulan terakhir, di kecamatan itu. */
  jumlah: number;
  /** Di antaranya yang belum `selesai`/`selesai_terverifikasi`. */
  aktif: number;
};

/** Kecamatan dengan aduan terbanyak (12 bulan terakhir, bukan ditolak). Aduan tanpa kecamatan tidak ikut. */
export async function listPeringkatWilayahTanpaCache(o: { limit?: number } = {}): Promise<PeringkatWilayah[]> {
  const rows = await db.execute<{ kecamatan_nama: string; kategori_nama: string; jumlah: number; aktif: number }>(sql`
    select kc.nama as kecamatan_nama,
           (mode() within group (order by kat.nama)) as kategori_nama,
           count(*)::int as jumlah,
           (count(*) filter (where a.status not in ('selesai', 'selesai_terverifikasi')))::int as aktif
    from aduan a
    join kecamatan kc on kc.id = a.kecamatan_id
    join kategori kat on kat.id = a.kategori_id
    where a.status <> 'ditolak' and a.dibuat_pada >= now() - interval '12 months'
    group by kc.id, kc.nama
    order by jumlah desc, kc.nama asc, kc.id asc
    limit ${batasi(o.limit)}`);
  return rows.map((r) => ({
    kecamatanNama: r.kecamatan_nama,
    kategoriNama: r.kategori_nama,
    jumlah: r.jumlah,
    aktif: r.aktif,
  }));
}

/** Peringkat wilayah untuk publik. Ter-cache (tag `aduan-publik`). */
export async function listPeringkatWilayah(o: { limit?: number } = {}): Promise<PeringkatWilayah[]> {
  // Batas dinormalisasi di luar cache: kunci cache hanya bilangan bulat 1..10.000.
  return listPeringkatWilayahCache(batasi(o.limit));
}

async function listPeringkatWilayahCache(limit: number): Promise<PeringkatWilayah[]> {
  "use cache";
  cacheTag("aduan-publik");
  cacheLife("minutes");
  return listPeringkatWilayahTanpaCache({ limit });
}

/** Jumlah aduan ulang aktif (bukan `ditolak`) yang menaut ke aduan sebelumnya. Ter-cache. */
export async function getJumlahLaporanUlangPublik(): Promise<number> {
  "use cache";
  cacheTag("aduan-publik");
  cacheLife("minutes");
  const rows = await db.execute<{ n: number }>(sql`
    select count(*)::int as n
    from aduan
    where aduan_asal_id is not null and status <> 'ditolak'`);
  return Number(rows[0]?.n ?? 0);
}
