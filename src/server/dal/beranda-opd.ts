import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import type { StatusAduan } from "@/domain/status";
import { hariIniJakarta } from "@/lib/tanggal";
import type { SesiPengguna } from "@/server/auth";
import { AksesDitolakError } from "@/server/dal/aduan";
import { sqlStatusTanpaSisa } from "@/server/dal/batas-waktu";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { type KinerjaRingkasOpd, kinerjaOpdBulanIni } from "@/server/dal/kinerja";
import { listTugasAktif, type TugasAktif } from "@/server/dal/opd-tugas";
import type { PerluPerhatian } from "@/server/dal/petugas";

/*
 * Beranda operator: hitungan tugas OPD sendiri, "kerjakan dulu", perlu perhatian, kinerja ringkas bulan ini.
 * Kelompok status SAMA dengan `listTugasAktif` / `listTugasMasuk` (opd-tugas.ts), jadi angka dan daftar tidak bisa
 * berbeda. Empat bacaan independen berjalan paralel; semua hitungan dari SATU query teragregasi.
 */

const DIKERJAKAN: StatusAduan[] = ["dikerjakan", "foto_ulang", "dibuka_kembali"];
const MENUNGGU_CEK: StatusAduan[] = ["menunggu_cek_bukti", "perlu_tinjau_bukti"];
/** Mendekati batas: sisa 0..2 hari (sisa negatif = sudah lewat, dihitung terpisah). */
export const MENDEKATI_BATAS_HARI = 2;
const BATAS_PERHATIAN = 50;

const daftar = (s: readonly string[]) => sql.join(s.map((x) => sql`${x}`), sql`, `);

export type RingkasanBerandaOperator = {
  /** Status `didisposisikan`, menunggu diterima. */
  tugasMasuk: number;
  /** `dikerjakan`, `foto_ulang`, `dibuka_kembali`. */
  dikerjakan: number;
  /** Bagian dari `dikerjakan` dengan sisa 0..2 hari; saklar jam berhenti mati: bukti yang sedang diperiksa ikut dihitung. */
  mendekatiBatas: number;
  /** `menunggu_cek_bukti` + `perlu_tinjau_bukti`. */
  menungguHasilCek: number;
  /** `foto_ulang`. */
  perluTindakLanjut: number;
  /** Target lewat hari ini dan status bukan beku/selesai/ditolak (aturan sama dengan kinerja OPD). */
  lewatBatas: number;
  /** 5 tugas `dikerjakan`: skor tertinggi, lalu target terdekat. */
  kerjakanDulu: TugasAktif[];
  perluPerhatian: PerluPerhatian[];
  /** Bulan berjalan (Jakarta) dari perhitungan bersama dengan papan kinerja. */
  kinerjaBulanIni: KinerjaRingkasOpd;
};

export async function getBerandaOperator(
  sesi: SesiPengguna,
  deps: { sekarang?: Date } = {},
): Promise<RingkasanBerandaOperator> {
  if (sesi.role !== "operator" || !sesi.opdId) throw new AksesDitolakError();
  const opdId = sesi.opdId;
  const sekarang = deps.sekarang ?? new Date();
  const hariIni = hariIniJakarta(sekarang);
  const dikerjakan = daftar(DIKERJAKAN);

  // Saklar jam berhenti dibaca paralel dengan bacaan lain. Mati: bukti yang sedang diperiksa tetap berjalan, jadi
  // ikut "mendekati batas" (sama dengan beranda petugas dan dengan hitungan lewat batas); nyala: dibekukan, tidak.
  const aturP = bacaPengaturan();
  const berjalan = aturP.then((atur) => daftar(atur.jamBerhentiSaatCek ? DIKERJAKAN : [...DIKERJAKAN, ...MENUNGGU_CEK]));

  const [hitung, kerjakanDulu, perhatian, kinerjaBulanIni] = await Promise.all([
    Promise.all([aturP, berjalan]).then(([atur, dekatStatus]) => db.execute<{ masuk: number; dikerjakan: number; dekat: number; cek: number; foto: number; lewat: number }>(sql`
      select count(*) filter (where a.status = 'didisposisikan')::int as masuk,
             count(*) filter (where a.status::text in (${dikerjakan}))::int as dikerjakan,
             count(*) filter (where a.status::text in (${dekatStatus})
               and a.target_selesai - ${hariIni}::date between 0 and ${sql.raw(String(MENDEKATI_BATAS_HARI))})::int as dekat,
             count(*) filter (where a.status::text in (${daftar(MENUNGGU_CEK)}))::int as cek,
             count(*) filter (where a.status = 'foto_ulang')::int as foto,
             count(*) filter (where a.target_selesai < ${hariIni}::date and a.status::text not in (${sqlStatusTanpaSisa(atur.jamBerhentiSaatCek)}))::int as lewat
      from aduan a where a.opd_id = ${opdId}`)),
    listTugasAktif(sesi, { status: "dikerjakan", urut: "prioritas", limit: 5, hariIni }),
    berjalan.then((dekatStatus) => db.execute<{ aduan_id: string; kode: string; kategori_nama: string; jenis: PerluPerhatian["jenis"]; sisa: number | null; ada_bukti: boolean; catatan: string | null }>(sql`
      select * from (
        select a.id as aduan_id, a.kode, kat.nama as kategori_nama,
               case when a.target_selesai < ${hariIni}::date then 'lewat_batas' else 'mendekati_batas' end as jenis,
               (a.target_selesai - ${hariIni}::date)::int as sisa,
               exists(select 1 from bukti b where b.aduan_id = a.id) as ada_bukti, null::text as catatan,
               0 as urut, a.skor_prioritas as skor, a.target_selesai as target
        from aduan a join kategori kat on kat.id = a.kategori_id
        where a.opd_id = ${opdId} and a.status::text in (${dekatStatus})
          and a.target_selesai - ${hariIni}::date <= ${sql.raw(String(MENDEKATI_BATAS_HARI))}
        union all
        select a.id, a.kode, kat.nama, 'foto_ulang', null, false,
               (select r.catatan from riwayat_status r where r.aduan_id = a.id and r.ke = 'foto_ulang'
                order by r.dibuat_pada desc, r.id desc limit 1),
               1, a.skor_prioritas, a.target_selesai
        from aduan a join kategori kat on kat.id = a.kategori_id
        where a.opd_id = ${opdId} and a.status = 'foto_ulang'
      ) x order by x.urut, x.target asc nulls last, x.skor desc, x.aduan_id
      limit ${BATAS_PERHATIAN}`)),
    kinerjaOpdBulanIni(opdId, sekarang),
  ]);
  const h = hitung[0];
  return {
    tugasMasuk: h?.masuk ?? 0,
    dikerjakan: h?.dikerjakan ?? 0,
    mendekatiBatas: h?.dekat ?? 0,
    menungguHasilCek: h?.cek ?? 0,
    perluTindakLanjut: h?.foto ?? 0,
    lewatBatas: h?.lewat ?? 0,
    kerjakanDulu,
    perluPerhatian: perhatian.map((p): PerluPerhatian => ({
      aduanId: p.aduan_id,
      kode: p.kode,
      kategoriNama: p.kategori_nama,
      jenis: p.jenis,
      keterangan:
        p.jenis === "foto_ulang"
          ? p.catatan || "Foto bukti perlu diulang"
          : `${p.sisa !== null && p.sisa < 0 ? `Lewat ${-p.sisa} hari` : p.sisa === 0 ? "Jatuh tempo hari ini" : `Sisa ${p.sisa} hari`}${p.ada_bukti ? "" : ", belum ada foto bukti"}`,
    })),
    kinerjaBulanIni,
  };
}
