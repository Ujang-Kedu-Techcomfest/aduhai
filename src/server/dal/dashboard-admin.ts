import "server-only";
import { and, count, eq, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { aduan } from "@/db/schema";
import {
  akhirHari,
  awalHari,
  bersihkanPeriode,
  hitungJendela,
  type Jendela,
  type PeriodeDashboard,
  pesanPeriodeTidakSah,
  perubahanPersen,
  periodeBulanKinerja,
  rencanaTren,
  type SatuanTren,
} from "@/domain/periode-dashboard";
import { statusTanpaLewatBatas } from "@/domain/status";
import { hariIniJakarta } from "@/lib/tanggal";
import type { SesiPengguna } from "@/server/auth";
import { kondisiDuplikat } from "@/server/dal/admin-aduan";
import { AksesDitolakError, STATUS_NONAKTIF } from "@/server/dal/aduan";
import { bacaPeringkatOpd } from "@/server/dal/kinerja";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { rataSatuDesimal } from "@/server/dal/statistik";

/*
 * Data dashboard admin per periode. Tiga query teragregasi (KPI, perlu tindakan, tren) plus kinerja bersama,
 * semuanya paralel. Tidak ada N+1. Aduan `ditolak` tidak dihitung di KPI mana pun.
 *
 * Definisi (jendela = hari kalender Jakarta, awal dan akhir ikut; pembanding = jendela sama panjang tepat sebelumnya):
 * - masuk: aduan dibuat dalam jendela, bukan `ditolak` (termasuk anak laporan ulang).
 * - menungguVerifikasi / dikerjakanOpd: SNAPSHOT status saat ini, dibatasi aduan yang DIBUAT dalam jendela
 *   (pembanding: dibuat dalam jendela pembanding, status saat ini). `dikerjakanOpd` = didisposisikan, dikerjakan,
 *   menunggu_cek_bukti, foto_ulang, dibuka_kembali (perlu_tinjau_bukti ada di admin: lihat perluTindakan).
 * - selesaiTerverifikasi: aduan berbeda yang punya riwayat `ke='selesai_terverifikasi'` dalam jendela.
 * - laporanUlang: aduan anak (aduan_asal_id terisi) dibuat dalam jendela, bukan `ditolak`, dan aduan asalnya bukan `ditolak` (sama dengan kinerja OPD).
 * - kepuasan: rata-rata bintang penilaian yang DIBUAT dalam jendela (aduan bukan `ditolak`), satu desimal.
 * - perluTindakan: keadaan sekarang, tidak bergantung periode.
 * - kinerja: 5 OPD berperingkat teratas dari perhitungan `kinerja.ts` pada periode bulan terdekat yang mencakup jendela.
 * Semua waktu: tanpa pembanding (`sebelumnya` dan `perubahanPersen` null); tren = 12 bulan terakhir.
 */

export class PeriodeDashboardTidakSahError extends Error {
  constructor(pesan: string) {
    super(pesan);
    this.name = "PeriodeDashboardTidakSahError";
  }
}

export type AngkaKpi = { nilai: number; sebelumnya: number | null; perubahanPersen: number | null };
export type TitikTren = { kunci: string; awal: string; akhir: string; masuk: number; terverifikasi: number };
export type KinerjaRingkas = {
  peringkat: number;
  opd: { id: string; nama: string; singkatan: string };
  selesai: number;
  ditangani: number;
  lolosPertama: number | null;
  responsHari: number | null;
  kepuasan: number | null;
  lewatBatas: number;
};
export type DashboardAdmin = {
  periode: { dari: string | null; sampai: string; hari: number | null; sebelumnya: { dari: string; sampai: string } | null };
  kpi: {
    masuk: AngkaKpi;
    menungguVerifikasi: AngkaKpi;
    dikerjakanOpd: AngkaKpi;
    selesaiTerverifikasi: AngkaKpi;
    laporanUlang: AngkaKpi;
  };
  kepuasan: { nilai: number | null; jumlahPenilaian: number; sebelumnya: number | null };
  perluTindakan: {
    menungguVerifikasi: { jumlah: number; skorTertinggi: number | null };
    buktiPerluDitinjau: number;
    lewatBatas: { jumlah: number; hariTerlama: number | null };
    laporanGanda: number;
    perpanjanganDiajukan: number;
    laporanUlangAktif: number;
  };
  tren: {
    satuan: SatuanTren;
    titik: TitikTren[];
    perKategori: Array<{ kode: string; nama: string; jumlah: number }>;
  };
  kinerja: KinerjaRingkas[];
};

const STATUS_DIKERJAKAN = ["didisposisikan", "dikerjakan", "menunggu_cek_bukti", "foto_ulang", "dibuka_kembali"] as const;
const daftar = (xs: readonly string[]) => sql.join(xs.map((s) => sql`${s}`), sql`, `);

/** Kondisi `kolom` dalam `[awal, akhir)` (tanpa batas awal bila `awal` null). */
function dalam(kolom: SQL, awal: string | null, akhir: string): SQL {
  return awal === null
    ? sql`(${kolom} < ${akhir}::timestamptz)`
    : sql`(${kolom} >= ${awal}::timestamptz and ${kolom} < ${akhir}::timestamptz)`;
}
const rentangWaktu = (d: string | null, s: string) => ({ awal: d === null ? null : awalHari(d), akhir: akhirHari(s) });

type BarisKpi = Record<string, number | null>;

/** Empat hitungan atas aduan (masuk, menunggu, dikerjakan, ulang) untuk satu jendela, sebagai kolom `<p>_...`. */
function hitunganAduan(p: string, awal: string | null, akhir: string): SQL[] {
  const w = dalam(sql`a.dibuat_pada`, awal, akhir);
  const ok = sql`a.status <> 'ditolak'`;
  return [
    sql`(count(*) filter (where ${ok} and ${w}))::int as ${sql.raw(`${p}_masuk`)}`,
    sql`(count(*) filter (where a.status = 'menunggu_verifikasi' and ${w}))::int as ${sql.raw(`${p}_menunggu`)}`,
    sql`(count(*) filter (where a.status::text in (${daftar(STATUS_DIKERJAKAN)}) and ${w}))::int as ${sql.raw(`${p}_dikerjakan`)}`,
    sql`(count(*) filter (where ${ok} and a.aduan_asal_id is not null and ${w}
       and not exists (select 1 from aduan s where s.id = a.aduan_asal_id and s.status = 'ditolak')))::int as ${sql.raw(`${p}_ulang`)}`,
  ];
}

/** Penyelesaian terverifikasi dan penilaian untuk satu jendela, sebagai skalar. */
function hitunganLain(p: string, awal: string | null, akhir: string): SQL[] {
  return [
    sql`(select count(distinct rs.aduan_id)::int from riwayat_status rs join aduan a2 on a2.id = rs.aduan_id
         where rs.ke = 'selesai_terverifikasi' and a2.status <> 'ditolak' and ${dalam(sql`rs.dibuat_pada`, awal, akhir)}) as ${sql.raw(`${p}_selesai`)}`,
    sql`(select count(t.bintang)::int from tanggapan t join aduan a2 on a2.id = t.aduan_id
         where a2.status <> 'ditolak' and ${dalam(sql`t.dibuat_pada`, awal, akhir)}) as ${sql.raw(`${p}_nilai_n`)}`,
    sql`(select avg(t.bintang)::float8 from tanggapan t join aduan a2 on a2.id = t.aduan_id
         where a2.status <> 'ditolak' and ${dalam(sql`t.dibuat_pada`, awal, akhir)}) as ${sql.raw(`${p}_nilai`)}`,
  ];
}

async function bacaKpi(j: Jendela): Promise<BarisKpi> {
  const sek = rentangWaktu(j.dari, j.sampai);
  const sebelum = j.sebelumnya ? rentangWaktu(j.sebelumnya.dari, j.sebelumnya.sampai) : null;
  const awalPindai = sebelum ? sebelum.awal : sek.awal;
  const kolomAduan = [...hitunganAduan("s", sek.awal, sek.akhir), ...(sebelum ? hitunganAduan("p", sebelum.awal, sebelum.akhir) : [])];
  const kolomLain = [...hitunganLain("s", sek.awal, sek.akhir), ...(sebelum ? hitunganLain("p", sebelum.awal, sebelum.akhir) : [])];
  const batas = awalPindai === null ? sql`true` : sql`a.dibuat_pada >= ${awalPindai}::timestamptz`;
  const [baris] = await db.execute<BarisKpi>(sql`
    select x.*, ${sql.join(kolomLain, sql`, `)}
    from (select ${sql.join(kolomAduan, sql`, `)} from aduan a where ${batas} and a.dibuat_pada < ${sek.akhir}::timestamptz) x`);
  return baris;
}

type BarisTindakan = {
  menunggu: number; skor_tertinggi: number | null; bukti: number; lewat: number; hari_terlama: number | null;
  perpanjangan: number; ulang_aktif: number;
};

async function bacaTindakan(hariIni: string): Promise<BarisTindakan> {
  const beku = daftar(statusTanpaLewatBatas((await bacaPengaturan()).jamBerhentiSaatCek));
  const [b] = await db.execute<BarisTindakan>(sql`
    select
      (select count(*)::int from aduan where status = 'menunggu_verifikasi') as menunggu,
      (select max(skor_prioritas)::int from aduan where status = 'menunggu_verifikasi') as skor_tertinggi,
      (select count(distinct s.aduan_id)::int from sengketa s join aduan a on a.id = s.aduan_id
         where s.jenis = 'bukti_ragu' and s.status = 'terbuka' and a.status = 'perlu_tinjau_bukti') as bukti,
      (select count(*)::int from aduan where target_selesai < ${hariIni}::date and status::text not in (${beku})) as lewat,
      (select (${hariIni}::date - min(target_selesai))::int from aduan
         where target_selesai < ${hariIni}::date and status::text not in (${beku})) as hari_terlama,
      (select count(*)::int from perpanjangan where status = 'diajukan') as perpanjangan,
      (select count(*)::int from aduan c join aduan s on s.id = c.aduan_asal_id
         where s.status <> 'ditolak' and c.status::text not in (${daftar(STATUS_NONAKTIF)})) as ulang_aktif`);
  return b;
}

/** Laporan ganda: definisi yang sama dengan tab `kemungkinan_duplikat` di antrean laporan masuk, hanya hitungan. */
async function bacaGanda(): Promise<number> {
  const { radiusDuplikatM } = await bacaPengaturan();
  const [r] = await db
    .select({ n: count() })
    .from(aduan)
    .where(and(eq(aduan.status, "menunggu_verifikasi"), kondisiDuplikat(radiusDuplikatM)));
  return r.n;
}

type BarisTren = { jenis: "masuk" | "verif" | "kategori"; kunci: string; kode: string | null; nama: string | null; n: number };

async function bacaTren(j: Jendela): Promise<{ satuan: SatuanTren; titik: TitikTren[]; perKategori: DashboardAdmin["tren"]["perKategori"] }> {
  const rencana = rencanaTren(j);
  const tglJak = (kolom: SQL) => sql`((${kolom} at time zone 'Asia/Jakarta')::date)`;
  const kunciSql = (kolom: SQL): SQL => {
    if (rencana.satuan === "hari") return sql`to_char(${tglJak(kolom)}, 'YYYY-MM-DD')`;
    if (rencana.satuan === "minggu") return sql`((${tglJak(kolom)} - ${rencana.mulai}::date) / 7)::text`;
    return sql`to_char(${tglJak(kolom)}, 'YYYY-MM')`;
  };
  const tren = { awal: awalHari(rencana.mulai), akhir: akhirHari(rencana.sampai) };
  const kpi = rentangWaktu(j.dari, j.sampai);
  const rows = await db.execute<BarisTren>(sql`
    select 'masuk' as jenis, ${kunciSql(sql`a.dibuat_pada`)} as kunci, null::text as kode, null::text as nama, count(*)::int as n
    from aduan a where a.status <> 'ditolak' and ${dalam(sql`a.dibuat_pada`, tren.awal, tren.akhir)} group by 2
    union all
    select 'verif', ${kunciSql(sql`rs.dibuat_pada`)}, null, null, count(distinct rs.aduan_id)::int
    from riwayat_status rs join aduan a on a.id = rs.aduan_id
    where rs.ke = 'selesai_terverifikasi' and a.status <> 'ditolak' and ${dalam(sql`rs.dibuat_pada`, tren.awal, tren.akhir)} group by 2
    union all
    select 'kategori', k.id::text, k.kode, k.nama, count(*)::int
    from aduan a join kategori k on k.id = a.kategori_id
    where a.status <> 'ditolak' and ${dalam(sql`a.dibuat_pada`, kpi.awal, kpi.akhir)} group by k.id, k.kode, k.nama`);
  const per = (jenis: BarisTren["jenis"]) => new Map(rows.filter((r) => r.jenis === jenis).map((r) => [r.kunci, r.n]));
  const masuk = per("masuk");
  const verif = per("verif");
  return {
    satuan: rencana.satuan,
    titik: rencana.bucket.map((b) => ({ ...b, masuk: masuk.get(b.kunci) ?? 0, terverifikasi: verif.get(b.kunci) ?? 0 })),
    perKategori: rows
      .filter((r) => r.jenis === "kategori")
      .map((r) => ({ kode: r.kode as string, nama: r.nama as string, jumlah: r.n }))
      .sort((a, b) => b.jumlah - a.jumlah || (a.nama < b.nama ? -1 : 1)),
  };
}

function kpi(b: BarisKpi, nama: "masuk" | "menunggu" | "dikerjakan" | "ulang" | "selesai", adaPembanding: boolean): AngkaKpi {
  const nilai = Number(b[`s_${nama}`] ?? 0);
  const sebelumnya = adaPembanding ? Number(b[`p_${nama}`] ?? 0) : null;
  return { nilai, sebelumnya, perubahanPersen: perubahanPersen(nilai, sebelumnya) };
}

/**
 * Data dashboard admin untuk `periode`: `{ hari: 1|7|30|90|null }` (null = semua waktu) atau
 * `{ dari, sampai }` (YYYY-MM-DD Jakarta, inklusif, maksimal 366 hari). Hanya admin.
 */
export async function getDashboardAdmin(
  sesi: SesiPengguna,
  periode: PeriodeDashboard,
  deps: { sekarang?: Date } = {},
): Promise<DashboardAdmin> {
  if (sesi.role !== "admin") throw new AksesDitolakError("Hanya admin yang dapat melihat dashboard");
  const pesan = pesanPeriodeTidakSah(periode);
  if (pesan) throw new PeriodeDashboardTidakSahError(pesan);
  const sekarang = deps.sekarang ?? new Date();
  const hariIni = hariIniJakarta(sekarang);
  const j = hitungJendela(bersihkanPeriode(periode), hariIni);
  const ada = j.sebelumnya !== null;

  const [b, tindakan, ganda, tren, peringkat] = await Promise.all([
    bacaKpi(j),
    bacaTindakan(hariIni),
    bacaGanda(),
    bacaTren(j),
    bacaPeringkatOpd(periodeBulanKinerja(j.panjang), sekarang),
  ]);

  return {
    periode: { dari: j.dari, sampai: j.sampai, hari: j.panjang, sebelumnya: j.sebelumnya },
    kpi: {
      masuk: kpi(b, "masuk", ada),
      menungguVerifikasi: kpi(b, "menunggu", ada),
      dikerjakanOpd: kpi(b, "dikerjakan", ada),
      selesaiTerverifikasi: kpi(b, "selesai", ada),
      laporanUlang: kpi(b, "ulang", ada),
    },
    kepuasan: {
      nilai: Number(b.s_nilai_n) > 0 ? rataSatuDesimal(Number(b.s_nilai)) : null,
      jumlahPenilaian: Number(b.s_nilai_n ?? 0),
      sebelumnya: ada && Number(b.p_nilai_n) > 0 ? rataSatuDesimal(Number(b.p_nilai)) : null,
    },
    perluTindakan: {
      menungguVerifikasi: { jumlah: tindakan.menunggu, skorTertinggi: tindakan.skor_tertinggi },
      buktiPerluDitinjau: tindakan.bukti,
      lewatBatas: { jumlah: tindakan.lewat, hariTerlama: tindakan.hari_terlama },
      laporanGanda: ganda,
      perpanjanganDiajukan: tindakan.perpanjangan,
      laporanUlangAktif: tindakan.ulang_aktif,
    },
    tren,
    kinerja: peringkat
      .filter((r) => r.peringkat !== null)
      .slice(0, 5)
      .map((r) => ({
        peringkat: r.peringkat as number,
        opd: { id: r.opd.id, nama: r.opd.nama, singkatan: r.opd.singkatan },
        selesai: r.selesai,
        ditangani: r.ditangani,
        lolosPertama: r.lolosPertama,
        responsHari: r.responsHari,
        kepuasan: r.kepuasan,
        lewatBatas: r.lewatBatas,
      })),
  };
}
