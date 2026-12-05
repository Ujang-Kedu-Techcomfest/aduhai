import "server-only";
import { sql, type SQL } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { sqlStatusTanpaSisa } from "@/server/dal/batas-waktu";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { hariIniJakarta } from "@/lib/tanggal";
import type { SesiPengguna } from "@/server/auth";
import { AksesDitolakError } from "@/server/dal/aduan";
import { buktiPertamaSql, lolosPertamaSql, persenBulat, rataSatuDesimal, responsSql } from "@/server/dal/statistik";
import { selesaiPadaSql } from "@/server/dal/tanggapan";

/*
 * Kinerja OPD dan papan transparansi. SATU perhitungan (`bacaKinerjaMentah` + `susunKinerja`) dipakai admin,
 * publik, dan peringkat OPD, jadi angka dan peringkatnya tidak bisa berbeda. Aduan `ditolak` tidak pernah dihitung.
 * Periode N = bulan Jakarta berjalan dan N-1 bulan sebelumnya. Tanpa data: `null`, bukan 0.
 */

export const PERIODE_BULAN = [1, 3, 6, 12] as const;
export type PeriodeBulan = (typeof PERIODE_BULAN)[number];
/** Minimal aduan selesai dalam periode agar OPD diperingkat. */
export const MIN_SELESAI_PERINGKAT = 3;
/** Target % lolos verifikasi pertama. */
export const TARGET_LOLOS_PERTAMA = 75;
const BULAN_TREN = 6;
const LIMIT_ULANG = 200;
const MS_HARI = 86_400_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Periode bukan 1, 3, 6, atau 12. */
export class PeriodeTidakSahError extends Error {
  constructor() {
    super("Periode harus 1, 3, 6, atau 12 bulan");
    this.name = "PeriodeTidakSahError";
  }
}

export function adalahPeriodeBulan(x: unknown): x is PeriodeBulan {
  return (PERIODE_BULAN as readonly unknown[]).includes(x);
}
function pastikanPeriode(x: unknown): asserts x is PeriodeBulan {
  if (!adalahPeriodeBulan(x)) throw new PeriodeTidakSahError();
}

/** `YYYY-MM` bulan Jakarta dari `sekarang`, digeser `n` bulan. */
function bulanJakarta(sekarang: Date, n = 0): string {
  const [y, m] = hariIniJakarta(sekarang).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}
const awalBulan = (bulan: string) => `${bulan}-01T00:00:00+07:00`; // Asia/Jakarta = UTC+7 tanpa DST

type Rentang = { dari: string; sampai: string };

/** Rentang setengah terbuka `[dari, sampai)` untuk `n` bulan Jakarta terakhir, termasuk bulan berjalan. */
export function rentangPeriode(n: number, sekarang: Date): Rentang {
  return { dari: awalBulan(bulanJakarta(sekarang, 1 - n)), sampai: awalBulan(bulanJakarta(sekarang, 1)) };
}
const dalam = (kolom: SQL, r: Rentang): SQL =>
  sql`(${kolom} >= ${r.dari}::timestamptz and ${kolom} < ${r.sampai}::timestamptz)`;

// ---------------------------------------------------------------------------------------------------------
// Potongan SQL bersama ringkasan OPD dan per petugas
// ---------------------------------------------------------------------------------------------------------

/**
 * Aduan (bukan `ditolak`) yang riwayat `ke='selesai'` TERAKHIR-nya dalam rentang. `in (...)` hanya penyaring
 * lewat indeks `(ke, dibuat_pada)`; aturan waktunya tetap `selesaiPadaSql`.
 */
function selesaiPeriodeSql(r: Rentang): SQL {
  return sql`(
    select s.* from (
      select a.id as aduan_id, a.opd_id, a.mulai_dikerjakan_pada, ${selesaiPadaSql(sql`a.id`)} as selesai_pada
      from aduan a
      where a.status <> 'ditolak' and a.opd_id is not null
        and a.id in (select rs.aduan_id from riwayat_status rs where rs.ke = 'selesai' and rs.dibuat_pada >= ${r.dari}::timestamptz)
    ) s where ${dalam(sql`s.selesai_pada`, r)}
  )`;
}

/** Laporan ulang (anak bukan `ditolak`) yang dibuat dalam rentang; `opd_id` = OPD aduan ASAL (bukan `ditolak`). */
function ulangPeriodeSql(r: Rentang): SQL {
  return sql`(
    select u.id, u.kode, u.kategori_id, u.alamat, u.jenis_ulang, u.dibuat_pada, asal.id as asal_id, asal.opd_id
    from aduan u join aduan asal on asal.id = u.aduan_asal_id
    where u.status <> 'ditolak' and asal.status <> 'ditolak' and asal.opd_id is not null and ${dalam(sql`u.dibuat_pada`, r)}
  )`;
}

/** Penilaian warga dalam rentang atas aduan bukan `ditolak`; `opd_id` = OPD aduan. */
function tanggapanPeriodeSql(r: Rentang): SQL {
  return sql`(
    select t.aduan_id, a.opd_id, t.bintang::int as bintang
    from tanggapan t join aduan a on a.id = t.aduan_id
    where a.status <> 'ditolak' and a.opd_id is not null and ${dalam(sql`t.dibuat_pada`, r)}
  )`;
}

/**
 * BUKTI MENANG: satu baris per aduan (bukan `ditolak`) dengan bukti `lolos` TERAKHIR `(diambil_pada, id)`; pemiliknya
 * (`petugas_id`) dianggap menyelesaikan aduan. Kolom: `aduan_id`, `petugas_id`, `diambil_pada`, `id`.
 * `kondisi` (opsional, alias `a` = aduan, `b` = bukti) mempersempit kandidat SEBELUM `distinct on`, mis. satu OPD.
 */
export function buktiMenangSql(kondisi?: SQL): SQL {
  return sql`(
    select distinct on (b.aduan_id) b.aduan_id, b.petugas_id, b.diambil_pada, b.id
    from bukti b join aduan a on a.id = b.aduan_id
    where a.status <> 'ditolak' and b.keputusan = 'lolos' ${kondisi ? sql`and ${kondisi}` : sql``}
    order by b.aduan_id, b.diambil_pada desc, b.id desc
  )`;
}

/**
 * WAKTU PENGERJAAN dalam detik: dari `mulai_dikerjakan_pada` (bila kosong, waktu diterima operator) sampai
 * `diambil_pada` bukti menang. `null` bila awal tidak diketahui atau setelah bukti diambil (menunggu AI/admin
 * bukan waktu kerja). Rumus tunggal untuk kinerja per petugas dan riwayat pekerjaan.
 */
export function pengerjaanDetikSql(mulai: SQL, diterima: SQL, diambil: SQL): SQL {
  return sql`(case when coalesce(${mulai}, ${diterima}) <= ${diambil}
    then extract(epoch from (${diambil} - coalesce(${mulai}, ${diterima}))) end)`;
}

// ---------------------------------------------------------------------------------------------------------
// Perhitungan tunggal
// ---------------------------------------------------------------------------------------------------------

/** Jumlah mentah satu OPD dalam satu periode (`lewatBatas` = saat ini, bukan per periode). */
export type KinerjaMentah = {
  id: string;
  nama: string;
  singkatan: string;
  aktif: boolean;
  ditangani: number;
  selesai: number;
  jumlahRespons: number;
  /** Jumlah respons dalam milidetik bulat (bulat supaya rata-rata seri tetap persis seri). */
  msRespons: number;
  lolos: number;
  diputuskan: number;
  jumlahTanggapan: number;
  jumlahPenilaian: number;
  totalBintang: number;
  ulangBelumBeres: number;
  ulangOtomatis: number;
  lewatBatas: number;
};

export type AngkaKinerja = {
  /** Aduan yang disposisi terakhirnya dalam periode. */
  ditangani: number;
  /** Rata-rata hari disposisi sampai diterima operator (satu desimal). */
  responsHari: number | null;
  /** % bulat bukti pertama yang lolos, dari yang sudah diputuskan. */
  lolosPertama: number | null;
  /** Rata-rata bintang (satu desimal). */
  kepuasan: number | null;
  /** Semua penilaian warga, termasuk "belum beres" tanpa bintang. */
  jumlahTanggapan: number;
  /** Penilaian berbintang, dasar `kepuasan`. */
  jumlahPenilaian: number;
  laporanUlang: number;
  laporanUlangBelumBeres: number;
  laporanUlangOtomatis: number;
  /** Aduan lewat batas saat ini. */
  lewatBatas: number;
  /** `true` bila minimal 3 aduan selesai dalam periode. */
  cukupData: boolean;
};

export type BarisTransparansi = AngkaKinerja & { peringkat: number | null; opd: { nama: string; singkatan: string } };
export type BarisKinerjaOpd = AngkaKinerja & {
  peringkat: number | null;
  selesai: number;
  opd: { id: string; nama: string; singkatan: string; aktif: boolean };
};

/** `opdId` (opsional) membatasi perhitungan ke satu OPD (hasil baris itu identik dengan perhitungan penuh). */
async function bacaKinerjaMentah(periode: PeriodeBulan, sekarang: Date, opdId?: string): Promise<KinerjaMentah[]> {
  const r = rentangPeriode(periode, sekarang);
  const hanya = (kolom: SQL) => (opdId ? sql`${kolom} = ${opdId}::uuid` : sql`true`);
  const beku = sqlStatusTanpaSisa((await bacaPengaturan()).jamBerhentiSaatCek);
  const rows = await db.execute<{
    id: string; nama: string; singkatan: string; aktif: boolean; ditangani: number; selesai: number;
    jumlah_respons: number; ms_respons: number; lolos: number; diputuskan: number; jumlah_tanggapan: number;
    jumlah_penilaian: number; total_bintang: number; ulang_belum_beres: number; ulang_otomatis: number; lewat_batas: number;
  }>(sql`
    select o.id, o.nama, o.singkatan, o.aktif,
           coalesce(d.n, 0) as ditangani, coalesce(s.n, 0) as selesai,
           coalesce(rp.n, 0) as jumlah_respons, coalesce(rp.ms, 0) as ms_respons,
           coalesce(bp.lolos, 0) as lolos, coalesce(bp.diputuskan, 0) as diputuskan,
           coalesce(tg.n, 0) as jumlah_tanggapan, coalesce(tg.berbintang, 0) as jumlah_penilaian, coalesce(tg.total, 0) as total_bintang,
           coalesce(ul.belum_beres, 0) as ulang_belum_beres, coalesce(ul.otomatis, 0) as ulang_otomatis,
           coalesce(lb.n, 0) as lewat_batas
    from opd o
    left join (
      select a.opd_id, count(*)::int as n
      from (
        select rs.aduan_id from riwayat_status rs
        where rs.ke = 'didisposisikan' and rs.dibuat_pada >= ${r.dari}::timestamptz
        group by rs.aduan_id having max(rs.dibuat_pada) < ${r.sampai}::timestamptz
      ) x join aduan a on a.id = x.aduan_id
      where a.status <> 'ditolak' and ${hanya(sql`a.opd_id`)} group by a.opd_id
    ) d on d.opd_id = o.id
    left join (select x.opd_id, count(*)::int as n from ${selesaiPeriodeSql(r)} x where ${hanya(sql`x.opd_id`)} group by x.opd_id) s on s.opd_id = o.id
    left join (
      select x.opd_id, count(*)::int as n, sum(round(x.detik * 1000))::float8 as ms
      from ${responsSql()} x where ${dalam(sql`x.diterima_pada`, r)} and ${hanya(sql`x.opd_id`)} group by x.opd_id
    ) rp on rp.opd_id = o.id
    left join (
      select x.opd_id, ${lolosPertamaSql(sql`x.keputusan`)}
      from ${buktiPertamaSql()} x where ${dalam(sql`x.diambil_pada`, r)} and ${hanya(sql`x.opd_id`)} group by x.opd_id
    ) bp on bp.opd_id = o.id
    left join (
      select x.opd_id, count(*)::int as n, count(x.bintang)::int as berbintang, sum(x.bintang)::int as total
      from ${tanggapanPeriodeSql(r)} x where ${hanya(sql`x.opd_id`)} group by x.opd_id
    ) tg on tg.opd_id = o.id
    left join (
      select x.opd_id, (count(*) filter (where x.jenis_ulang = 'belum_beres'))::int as belum_beres,
             (count(*) filter (where x.jenis_ulang = 'otomatis'))::int as otomatis
      from ${ulangPeriodeSql(r)} x where ${hanya(sql`x.opd_id`)} group by x.opd_id
    ) ul on ul.opd_id = o.id
    left join (
      select a.opd_id, count(*)::int as n from aduan a
      where a.target_selesai < ${hariIniJakarta(sekarang)}::date and a.status::text not in (${beku}) and ${hanya(sql`a.opd_id`)} group by a.opd_id
    ) lb on lb.opd_id = o.id
    where ${hanya(sql`o.id`)}`);
  return rows.map((b) => ({
    id: b.id, nama: b.nama, singkatan: b.singkatan, aktif: b.aktif, ditangani: b.ditangani, selesai: b.selesai,
    jumlahRespons: b.jumlah_respons, msRespons: Number(b.ms_respons), lolos: b.lolos, diputuskan: b.diputuskan,
    jumlahTanggapan: b.jumlah_tanggapan, jumlahPenilaian: b.jumlah_penilaian, totalBintang: b.total_bintang,
    ulangBelumBeres: b.ulang_belum_beres, ulangOtomatis: b.ulang_otomatis, lewatBatas: b.lewat_batas,
  }));
}

function angka(m: Omit<KinerjaMentah, "id" | "nama" | "singkatan" | "aktif">): AngkaKinerja {
  return {
    ditangani: m.ditangani,
    responsHari: m.jumlahRespons > 0 ? rataSatuDesimal(m.msRespons / m.jumlahRespons / MS_HARI) : null,
    lolosPertama: persenBulat(m.lolos, m.diputuskan),
    kepuasan: m.jumlahPenilaian > 0 ? rataSatuDesimal(m.totalBintang / m.jumlahPenilaian) : null,
    jumlahTanggapan: m.jumlahTanggapan,
    jumlahPenilaian: m.jumlahPenilaian,
    laporanUlang: m.ulangBelumBeres + m.ulangOtomatis,
    laporanUlangBelumBeres: m.ulangBelumBeres,
    laporanUlangOtomatis: m.ulangOtomatis,
    lewatBatas: m.lewatBatas,
    cukupData: m.selesai >= MIN_SELESAI_PERINGKAT,
  };
}

const teks = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const urutNama = (a: KinerjaMentah, b: KinerjaMentah) => teks(a.nama, b.nama) || teks(a.id, b.id);
const rataRespons = (m: KinerjaMentah) => (m.jumlahRespons > 0 ? m.msRespons / m.jumlahRespons : Infinity);

/** Rasio lolos (perkalian silang bilangan bulat, tanpa pembulatan) tertinggi, respons tercepat (null terakhir), lalu nama. */
function bandingkan(a: KinerjaMentah, b: KinerjaMentah): number {
  const rasio = b.lolos * a.diputuskan - a.lolos * b.diputuskan;
  if (rasio !== 0) return rasio;
  const [ra, rb] = [rataRespons(a), rataRespons(b)];
  if (ra !== rb) return ra < rb ? -1 : 1;
  return urutNama(a, b);
}

/**
 * Urut dan beri peringkat 1..n tanpa kembar. Berperingkat hanya OPD aktif dengan `cukupData` dan bukti pertama
 * yang sudah diputuskan; sisanya `null` di bawah, urut nama. OPD nonaktif tidak diperingkat supaya nomor di papan
 * admin dan papan publik (yang tidak memuatnya) selalu sama.
 */
export function susunKinerja(mentah: KinerjaMentah[]): BarisKinerjaOpd[] {
  const layak = (m: KinerjaMentah) => m.aktif && m.selesai >= MIN_SELESAI_PERINGKAT && m.diputuskan > 0;
  const baris = (m: KinerjaMentah, peringkat: number | null): BarisKinerjaOpd => ({
    peringkat,
    opd: { id: m.id, nama: m.nama, singkatan: m.singkatan, aktif: m.aktif },
    selesai: m.selesai,
    ...angka(m),
  });
  return [
    ...mentah.filter(layak).sort(bandingkan).map((m, i) => baris(m, i + 1)),
    ...mentah.filter((m) => !layak(m)).sort(urutNama).map((m) => baris(m, null)),
  ];
}

/** Ada peristiwa dalam periode (`lewatBatas` bukan data periode). */
function adaData(m: KinerjaMentah): boolean {
  return m.ditangani + m.selesai + m.jumlahRespons + m.diputuskan + m.jumlahTanggapan + m.ulangBelumBeres + m.ulangOtomatis > 0;
}

/**
 * Baris OPD berperingkat (aktif atau punya data periode) dari perhitungan bersama, tanpa tren dan daftar laporan
 * ulang. Dipakai dashboard admin; urutan dan peringkat identik dengan `getKinerjaSemuaOpd().baris`.
 */
export async function bacaPeringkatOpd(periode: PeriodeBulan, sekarang: Date): Promise<BarisKinerjaOpd[]> {
  const semua = await bacaKinerjaMentah(periode, sekarang);
  return susunKinerja(semua.filter((m) => m.aktif || adaData(m)));
}

// ---------------------------------------------------------------------------------------------------------
// Papan transparansi (publik)
// ---------------------------------------------------------------------------------------------------------

/** Tanpa cache (diuji). Hanya OPD aktif; tanpa id atau data petugas. */
export async function getTransparansiPublikTanpaCache(periode: PeriodeBulan, sekarang: Date = new Date()): Promise<BarisTransparansi[]> {
  pastikanPeriode(periode);
  return susunKinerja(await bacaKinerjaMentah(periode, sekarang))
    .filter((b) => b.opd.aktif)
    .map(({ opd, peringkat, selesai: _selesai, ...a }) => {
      void _selesai;
      return { peringkat, opd: { nama: opd.nama, singkatan: opd.singkatan }, ...a };
    });
}

/** Papan transparansi. Ter-cache (tag `aduan-publik`); periode diperiksa di luar cache, jadi paling banyak 4 kunci. */
export async function getTransparansiPublik(periode: PeriodeBulan): Promise<BarisTransparansi[]> {
  pastikanPeriode(periode);
  return getTransparansiPublikCache(periode);
}

async function getTransparansiPublikCache(periode: PeriodeBulan): Promise<BarisTransparansi[]> {
  "use cache";
  cacheTag("aduan-publik", "pengaturan"); // lewat batas mengikuti saklar jam berhenti (Pengaturan)
  cacheLife("minutes");
  return getTransparansiPublikTanpaCache(periode);
}

// ---------------------------------------------------------------------------------------------------------
// Laporan ulang dan tren
// ---------------------------------------------------------------------------------------------------------

export type ItemLaporanUlang = {
  kode: string;
  kategoriNama: string;
  alamat: string | null;
  /** Hari utuh (24 jam) dari selesai terakhir aduan asal sebelum laporan ulang dibuat; `null` bila asal belum pernah selesai. */
  hariSetelahSelesai: number | null;
  jenis: "belum_beres" | "otomatis";
};
/** `aduanId` = aduan laporan ulangnya (untuk tautan admin); dibuang di `getKinerjaOpd` (operator/petugas). */
export type ItemLaporanUlangOpd = ItemLaporanUlang & { aduanId: string; opd: { nama: string; singkatan: string } };

async function bacaLaporanUlang(r: Rentang, opdId?: string): Promise<ItemLaporanUlangOpd[]> {
  const rows = await db.execute<{
    id: string; kode: string; kategori_nama: string; alamat: string | null; hari: number | null; jenis: "belum_beres" | "otomatis"; nama: string; singkatan: string;
  }>(sql`
    select u.id, u.kode, kat.nama as kategori_nama, u.alamat, u.jenis_ulang as jenis, o.nama, o.singkatan,
           (select floor(extract(epoch from (u.dibuat_pada - max(rs.dibuat_pada))) / 86400)::int
            from riwayat_status rs
            where rs.aduan_id = u.asal_id and rs.ke = 'selesai' and rs.dibuat_pada <= u.dibuat_pada) as hari
    from ${ulangPeriodeSql(r)} u
    join kategori kat on kat.id = u.kategori_id
    join opd o on o.id = u.opd_id
    ${opdId ? sql`where u.opd_id = ${opdId}` : sql``}
    order by u.dibuat_pada desc, u.id desc
    limit ${LIMIT_ULANG}`);
  return rows.map((b) => ({
    aduanId: b.id,
    kode: b.kode,
    kategoriNama: b.kategori_nama,
    alamat: b.alamat,
    hariSetelahSelesai: b.hari,
    jenis: b.jenis,
    opd: { nama: b.nama, singkatan: b.singkatan },
  }));
}

const bulanTren = (sekarang: Date) => Array.from({ length: BULAN_TREN }, (_, i) => bulanJakarta(sekarang, i + 1 - BULAN_TREN));
const bulanSql = (kolom: SQL): SQL => sql`to_char(${kolom} at time zone 'Asia/Jakarta', 'YYYY-MM')`;

export type TrenRespons = {
  /** 6 bulan Jakarta terakhir (`YYYY-MM`), lama ke baru; setiap larik titik sejajar dengan ini. */
  bulan: string[];
  /** Rata-rata hari respons semua OPD (dari jumlah mentah). */
  total: (number | null)[];
  /** Satu garis per OPD pada `baris`, urutan sama; bulan tanpa data `null`. */
  perOpd: { opd: { id: string; singkatan: string }; titik: (number | null)[] }[];
};
export type TitikTrenLolos = { bulan: string; lolosPertama: number | null };

/** Jumlah respons per OPD per bulan (satu query); baris dan garis gabungan disusun dari jumlah mentah ini. */
async function bacaTrenRespons(sekarang: Date): Promise<Array<{ opdId: string; bulan: string; n: number; ms: number }>> {
  const rows = await db.execute<{ opd_id: string; bulan: string; n: number; ms: number }>(sql`
    select x.opd_id, x.bulan, count(*)::int as n, sum(round(x.detik * 1000))::float8 as ms
    from (
      select r.opd_id, ${bulanSql(sql`r.diterima_pada`)} as bulan, r.detik from ${responsSql()} r
      where r.opd_id is not null and ${dalam(sql`r.diterima_pada`, rentangPeriode(BULAN_TREN, sekarang))}
    ) x group by x.opd_id, x.bulan`);
  return rows.map((b) => ({ opdId: b.opd_id, bulan: b.bulan, n: b.n, ms: Number(b.ms) }));
}

function susunTrenRespons(
  mentah: Awaited<ReturnType<typeof bacaTrenRespons>>,
  daftarOpd: Array<{ id: string; singkatan: string }>,
  sekarang: Date,
): TrenRespons {
  const bulan = bulanTren(sekarang);
  const jumlah = new Map<string, { n: number; ms: number }>();
  for (const m of mentah) {
    for (const kunci of [m.bulan, `${m.opdId}|${m.bulan}`]) {
      const j = jumlah.get(kunci) ?? { n: 0, ms: 0 };
      jumlah.set(kunci, { n: j.n + m.n, ms: j.ms + m.ms });
    }
  }
  const titik = (awalan: string) =>
    bulan.map((b) => {
      const j = jumlah.get(awalan + b);
      return j ? rataSatuDesimal(j.ms / j.n / MS_HARI) : null;
    });
  return {
    bulan,
    total: titik(""),
    perOpd: daftarOpd.map((o) => ({ opd: { id: o.id, singkatan: o.singkatan }, titik: titik(`${o.id}|`) })),
  };
}

async function bacaTrenLolos(opdId: string, sekarang: Date): Promise<TitikTrenLolos[]> {
  const rows = await db.execute<{ bulan: string; lolos: number; diputuskan: number }>(sql`
    select x.bulan, ${lolosPertamaSql(sql`x.keputusan`)}
    from (
      select ${bulanSql(sql`b.diambil_pada`)} as bulan, b.keputusan from ${buktiPertamaSql()} b
      where b.opd_id = ${opdId} and ${dalam(sql`b.diambil_pada`, rentangPeriode(BULAN_TREN, sekarang))}
    ) x group by x.bulan`);
  const peta = new Map(rows.map((b) => [b.bulan, persenBulat(b.lolos, b.diputuskan)]));
  return bulanTren(sekarang).map((bulan) => ({ bulan, lolosPertama: peta.get(bulan) ?? null }));
}

// ---------------------------------------------------------------------------------------------------------
// Admin: semua OPD
// ---------------------------------------------------------------------------------------------------------

export type KinerjaSemuaOpd = {
  /** Urutan dan peringkat sama dengan papan publik; OPD nonaktif hanya bila punya data dalam periode. */
  baris: BarisKinerjaOpd[];
  /** Gabungan baris di atas, dihitung dari jumlah mentah. */
  total: Omit<AngkaKinerja, "cukupData"> & { selesai: number };
  /** Hari respons 6 bulan Jakarta terakhir: garis gabungan dan per OPD. */
  trenRespons: TrenRespons;
  /** Terbaru dulu, maksimal 200. `opd` = OPD aduan asal. */
  laporanUlang: ItemLaporanUlangOpd[];
};

export async function getKinerjaSemuaOpd(
  sesi: SesiPengguna,
  periode: PeriodeBulan,
  deps: { sekarang?: Date } = {},
): Promise<KinerjaSemuaOpd> {
  if (sesi.role !== "admin") throw new AksesDitolakError("Hanya admin yang dapat melihat kinerja semua OPD");
  pastikanPeriode(periode);
  const sekarang = deps.sekarang ?? new Date();
  const [semua, tren, laporanUlang] = await Promise.all([
    bacaKinerjaMentah(periode, sekarang),
    bacaTrenRespons(sekarang),
    bacaLaporanUlang(rentangPeriode(periode, sekarang)),
  ]);
  const mentah = semua.filter((m) => m.aktif || adaData(m));
  const jumlah = (f: (m: KinerjaMentah) => number) => mentah.reduce((t, m) => t + f(m), 0);
  const selesai = jumlah((m) => m.selesai);
  const { cukupData: _c, ...total } = angka({
    ditangani: jumlah((m) => m.ditangani),
    selesai,
    jumlahRespons: jumlah((m) => m.jumlahRespons),
    msRespons: jumlah((m) => m.msRespons),
    lolos: jumlah((m) => m.lolos),
    diputuskan: jumlah((m) => m.diputuskan),
    jumlahTanggapan: jumlah((m) => m.jumlahTanggapan),
    jumlahPenilaian: jumlah((m) => m.jumlahPenilaian),
    totalBintang: jumlah((m) => m.totalBintang),
    ulangBelumBeres: jumlah((m) => m.ulangBelumBeres),
    ulangOtomatis: jumlah((m) => m.ulangOtomatis),
    lewatBatas: jumlah((m) => m.lewatBatas),
  });
  void _c;
  const baris = susunKinerja(mentah);
  return {
    baris,
    total: { ...total, selesai },
    trenRespons: susunTrenRespons(tren, baris.map((b) => b.opd), sekarang),
    laporanUlang,
  };
}

// ---------------------------------------------------------------------------------------------------------
// Satu OPD
// ---------------------------------------------------------------------------------------------------------

export type KinerjaPetugas = {
  petugasId: string;
  nama: string;
  /** Aduan selesai dalam periode yang bukti lolos terakhirnya milik petugas ini. */
  selesai: number;
  /** % lolos dari bukti pertama miliknya yang sudah diputuskan. */
  lolosPertama: number | null;
  /** Rata-rata mulai dikerjakan (atau diterima) sampai bukti lolos terakhir diambil; tidak termasuk menunggu pemeriksaan. */
  pengerjaanJam: number | null;
  pengerjaanHari: number | null;
  kepuasan: number | null;
  laporanUlang: number;
};

export type KinerjaOpd = {
  opd: { id: string; nama: string; singkatan: string; aktif: boolean };
  peringkat: number | null;
  ringkasan: AngkaKinerja & { selesai: number };
  /** 6 bulan Jakarta terakhir. */
  trenLolos: TitikTrenLolos[];
  /** Terbaru dulu, maksimal 200. */
  laporanUlang: ItemLaporanUlang[];
  /** Hanya admin dan operator OPD itu; `null` untuk petugas. */
  perPetugas: KinerjaPetugas[] | null;
};

/**
 * Per petugas OPD (petugas aktif, atau nonaktif yang punya data), aduan OPD itu saja. Selesai, penilaian, dan
 * laporan ulang diatribusikan ke petugas pemilik bukti lolos TERAKHIR aduan itu; lolos pertama ke pemilik bukti pertama.
 * Pengerjaan: `mulai_dikerjakan_pada`, bila kosong waktu diterima operator, sampai `diambil_pada` bukti lolos terakhir
 * (menunggu AI/admin bukan waktu kerja petugas). Dua batasan:
 * - `gantiPetugas` mengosongkan `mulai_dikerjakan_pada`. Bila petugas baru tidak menekan "mulai", hitungan jatuh ke
 *   waktu diterima, jadi waktu petugas sebelumnya ikut terhitung.
 * - Petugas yang sudah pindah OPD tidak tampil, sehingga jumlah baris bisa lebih kecil dari angka OPD.
 */
async function bacaPerPetugas(opdId: string, r: Rentang, petugasId?: string): Promise<KinerjaPetugas[]> {
  const rows = await db.execute<{
    id: string; nama: string; selesai: number; n_kerja: number; detik_kerja: number; lolos: number; diputuskan: number;
    berbintang: number; total: number; ulang: number;
  }>(sql`
    with pemilik as (select * from ${buktiMenangSql(sql`a.opd_id = ${opdId}`)} x), s as (
      select x.petugas_id, count(*)::int as n, count(x.detik)::int as n_kerja, sum(x.detik)::float8 as detik
      from (
        select pm.petugas_id,
               ${pengerjaanDetikSql(sql`sp.mulai_dikerjakan_pada`, sql`rp.diterima_pada`, sql`pm.diambil_pada`)} as detik
        from ${selesaiPeriodeSql(r)} sp
        join pemilik pm on pm.aduan_id = sp.aduan_id
        left join ${responsSql()} rp on rp.aduan_id = sp.aduan_id
      ) x group by x.petugas_id
    ), bp as (
      select x.petugas_id, ${lolosPertamaSql(sql`x.keputusan`)}
      from ${buktiPertamaSql()} x where x.opd_id = ${opdId} and ${dalam(sql`x.diambil_pada`, r)} group by x.petugas_id
    ), tg as (
      select pm.petugas_id, count(x.bintang)::int as berbintang, sum(x.bintang)::int as total
      from ${tanggapanPeriodeSql(r)} x join pemilik pm on pm.aduan_id = x.aduan_id group by pm.petugas_id
    ), ul as (
      select pm.petugas_id, count(*)::int as n
      from ${ulangPeriodeSql(r)} x join pemilik pm on pm.aduan_id = x.asal_id group by pm.petugas_id
    )
    select p.id, p.nama, coalesce(s.n, 0) as selesai, coalesce(s.n_kerja, 0) as n_kerja, coalesce(s.detik, 0) as detik_kerja,
           coalesce(bp.lolos, 0) as lolos, coalesce(bp.diputuskan, 0) as diputuskan,
           coalesce(tg.berbintang, 0) as berbintang, coalesce(tg.total, 0) as total, coalesce(ul.n, 0) as ulang
    from profil p
    left join s on s.petugas_id = p.id
    left join bp on bp.petugas_id = p.id
    left join tg on tg.petugas_id = p.id
    left join ul on ul.petugas_id = p.id
    where p.opd_id = ${opdId} and p.role = 'petugas' ${petugasId ? sql`and p.id = ${petugasId}` : sql``}
      and (p.aktif or s.n > 0 or bp.diputuskan > 0 or tg.berbintang > 0 or ul.n > 0)
    order by p.nama, p.id`);
  return rows.map((b) => {
    const detik = b.n_kerja > 0 ? Number(b.detik_kerja) / b.n_kerja : null;
    return {
      petugasId: b.id,
      nama: b.nama,
      selesai: b.selesai,
      lolosPertama: persenBulat(b.lolos, b.diputuskan),
      pengerjaanJam: rataSatuDesimal(detik === null ? null : detik / 3600),
      pengerjaanHari: rataSatuDesimal(detik === null ? null : detik / 86400),
      kepuasan: b.berbintang > 0 ? rataSatuDesimal(b.total / b.berbintang) : null,
      laporanUlang: b.ulang,
    };
  });
}

/**
 * Bulan berjalan (Jakarta) untuk beranda petugas: rumus yang sama dengan `perPetugas` periode 1, hanya baris miliknya.
 * Internal DAL (pemanggil menegakkan role); tanpa OPD atau tanpa data: 0 dan `null`.
 */
export async function kinerjaPetugasBulanIni(
  sesi: SesiPengguna,
  sekarang: Date = new Date(),
): Promise<{ selesai: number; persenLolosPertama: number | null }> {
  if (!sesi.opdId) return { selesai: 0, persenLolosPertama: null };
  const [k] = await bacaPerPetugas(sesi.opdId, rentangPeriode(1, sekarang), sesi.id);
  return { selesai: k?.selesai ?? 0, persenLolosPertama: k?.lolosPertama ?? null };
}

export type KinerjaRingkasOpd = { selesai: number; lolosPertama: number | null; kepuasan: number | null; laporanUlang: number };

/**
 * Bulan berjalan (Jakarta) satu OPD untuk beranda operator, dari perhitungan bersama yang sama dengan papan kinerja
 * (`bacaKinerjaMentah` + `angka`). Internal DAL (pemanggil menegakkan role). OPD tanpa data: 0 dan `null`.
 */
export async function kinerjaOpdBulanIni(opdId: string, sekarang: Date = new Date()): Promise<KinerjaRingkasOpd> {
  const m = (await bacaKinerjaMentah(1, sekarang, opdId))[0];
  if (!m) return { selesai: 0, lolosPertama: null, kepuasan: null, laporanUlang: 0 };
  const a = angka(m);
  return { selesai: m.selesai, lolosPertama: a.lolosPertama, kepuasan: a.kepuasan, laporanUlang: a.laporanUlang };
}

/** OPD yang boleh dilihat: admin wajib menyebut `opdId`; operator/petugas hanya OPD sendiri (fail-closed). */
function opdTujuan(sesi: SesiPengguna, opdId: string | undefined): string {
  if (sesi.role === "admin") {
    if (!opdId) throw new AksesDitolakError("Admin wajib memilih OPD");
    return opdId;
  }
  if (sesi.role !== "operator" && sesi.role !== "petugas") throw new AksesDitolakError("Kinerja OPD hanya untuk admin dan dinas");
  if (!sesi.opdId || (opdId !== undefined && opdId !== sesi.opdId)) throw new AksesDitolakError("Akses ke kinerja OPD lain ditolak");
  return sesi.opdId;
}

/** Kinerja satu OPD. `null` bila OPD tidak ada. Peringkat dari perhitungan yang sama dengan papan publik. */
export async function getKinerjaOpd(
  sesi: SesiPengguna,
  o: { periode: PeriodeBulan; opdId?: string },
  deps: { sekarang?: Date } = {},
): Promise<KinerjaOpd | null> {
  const opdId = opdTujuan(sesi, o.opdId);
  pastikanPeriode(o.periode);
  if (!UUID.test(opdId)) return null;
  const sekarang = deps.sekarang ?? new Date();
  const r = rentangPeriode(o.periode, sekarang);
  const [mentah, trenLolos, ulang, perPetugas] = await Promise.all([
    bacaKinerjaMentah(o.periode, sekarang),
    bacaTrenLolos(opdId, sekarang),
    bacaLaporanUlang(r, opdId),
    sesi.role === "petugas" ? null : bacaPerPetugas(opdId, r),
  ]);
  const baris = susunKinerja(mentah).find((b) => b.opd.id === opdId.toLowerCase());
  if (!baris) return null;
  const { opd, peringkat, ...ringkasan } = baris;
  return {
    opd,
    peringkat,
    ringkasan,
    trenLolos,
    laporanUlang: ulang.map(({ opd: _opd, aduanId: _id, ...u }) => {
      void _opd;
      void _id;
      return u;
    }),
    perPetugas,
  };
}
