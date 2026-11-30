import "server-only";
import { and, desc, eq, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { bukti } from "@/db/schema";
import { type HasilBukti, hasilBuktiSchema } from "@/server/ai/bandingkan-bukti";
import type { SesiPengguna } from "@/server/auth";
import { AksesDitolakError } from "@/server/dal/aduan";
import { pathFotoSebelumAduan } from "@/server/dal/bukti";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { type BucketFoto, urlFoto } from "@/server/foto";

const LIMIT = 200;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Status aduan yang boleh dinilai warga. */
export const STATUS_BISA_DINILAI = ["selesai", "selesai_terverifikasi"] as const;

/**
 * ATURAN TUNGGAL waktu selesai dan masa tanggapan (dipakai daftar/detail warga, penilaian, dan cron):
 * - `selesaiPada` = `max(riwayat_status.dibuat_pada)` dengan `ke = 'selesai'` untuk aduan itu (null bila tidak ada).
 * - `batasTanggapan` = `selesaiPada + masa_tanggapan_hari * 24 jam` (interval jam, bukan hari kalender).
 * - Di dalam masa tanggapan bila `now() <= batasTanggapan`; `now()` adalah jam DB, bukan jam aplikasi.
 * `aduanIdSql` adalah ekspresi id aduan; kolom luar di subquery ditulis `"aduan"."id"` / `d.id` secara manual
 * (Drizzle membuang nama tabel pada select satu tabel).
 */
export function selesaiPadaSql(aduanIdSql: SQL): SQL {
  return sql`(select max(rs.dibuat_pada) from riwayat_status rs where rs.aduan_id = ${aduanIdSql} and rs.ke = 'selesai')`;
}
/** `selesaiPada + masa * 24 jam` (null bila `selesaiPada` null). Lihat `selesaiPadaSql`. */
export function batasTanggapanSql(selesaiPadaExpr: SQL, masaHari: number): SQL {
  return sql`(${selesaiPadaExpr} + make_interval(hours => ${masaHari * 24}))`;
}
/** Kondisi masih dalam masa tanggapan (jam DB). False bila `selesaiPada` null. */
export function dalamMasaTanggapanSql(selesaiPadaExpr: SQL, masaHari: number): SQL {
  return sql`(now() <= ${batasTanggapanSql(selesaiPadaExpr, masaHari)})`;
}

export type RingkasanTanggapan = { beres: number; belumBeres: number; rataBintang: number | null };

/** Ringkasan agregat penilaian satu aduan (tanpa identitas). `rataBintang` dibulatkan 1 desimal, null bila belum ada bintang. */
export async function ringkasanTanggapan(aduanId: string): Promise<RingkasanTanggapan> {
  const [r] = await db.execute<{ beres: number; belum: number; rata: number | null }>(sql`
    select count(*) filter (where nilai = 'beres')::int as beres,
           count(*) filter (where nilai = 'belum_beres')::int as belum,
           round(avg(bintang)::numeric, 1)::float8 as rata
    from tanggapan where aduan_id = ${aduanId}`);
  return { beres: Number(r?.beres ?? 0), belumBeres: Number(r?.belum ?? 0), rataBintang: r?.rata == null ? null : Number(r.rata) };
}

export type TanggapanSaya = { nilai: "beres" | "belum_beres"; bintang: number | null; komentar: string | null; dibuatPada: Date };
export type ItemVerifikasiPerbaikan = {
  aduanId: string;
  kode: string;
  kategoriNama: string;
  alamat: string | null;
  opdNama: string | null;
  status: "selesai" | "selesai_terverifikasi";
  keparahan: number;
  skor: number;
  jumlahPelapor: number;
  selesaiPada: Date | null;
  batasTanggapan: Date | null;
  bolehMenilai: boolean;
  peranSaya: "utama" | "pendukung";
  tanggapanSaya: TanggapanSaya | null;
  laporanUlang: { id: string; kode: string; status: string } | null;
};

type Baris = {
  aduan_id: string;
  kode: string;
  kategori_nama: string;
  alamat: string | null;
  opd_nama: string | null;
  status: "selesai" | "selesai_terverifikasi";
  keparahan: number;
  skor: number;
  jumlah_pelapor: number;
  selesai_pada: Date | string | null;
  batas: Date | string | null;
  boleh: boolean;
  peran: "utama" | "pendukung";
  t_nilai: "beres" | "belum_beres" | null;
  t_bintang: number | null;
  t_komentar: string | null;
  t_pada: Date | string | null;
  u_id: string | null;
  u_kode: string | null;
  u_status: string | null;
};

const tgl = (v: Date | string | null): Date | null => (v == null ? null : new Date(v));

function pastikanWarga(sesi: SesiPengguna): void {
  if (sesi.role !== "warga") throw new AksesDitolakError("Hanya warga yang dapat melihat verifikasi perbaikan");
}

/**
 * Satu query (tanpa N+1) untuk daftar dan detail. "Pelapor" = baris `laporan` ber-aduan_id milik warga;
 * `distinct on (aduan_id)` dengan utama dulu menjamin satu item per aduan. Filter `perlu_dinilai` ada di
 * SQL sebelum limit. Kolom luar ditulis lewat alias CTE (`d.id`), bukan kolom Drizzle.
 */
async function ambil(
  sesi: SesiPengguna,
  o: { tab?: "perlu_dinilai" | "semua"; aduanId?: string; limit: number },
): Promise<ItemVerifikasiPerbaikan[]> {
  const { masaTanggapanHari } = await bacaPengaturan();
  const selesai = selesaiPadaSql(sql`a.id`);
  const boleh = sql`(d.selesai_pada is not null and now() <= d.batas and t.id is null)`;
  const baris = await db.execute<Baris>(sql`
    with saya as (
      select distinct on (l.aduan_id) l.aduan_id, l.peran
      from laporan l
      where l.pelapor_id = ${sesi.id} and l.aduan_id is not null
      order by l.aduan_id, (l.peran = 'utama') desc
    ), d as (
      select a.id, a.kode, k.nama as kategori_nama, a.alamat, o.nama as opd_nama, a.status,
             a.keparahan::int as keparahan, a.skor_prioritas::int as skor, s.peran,
             (select count(distinct l2.pelapor_id)::int from laporan l2 where l2.aduan_id = a.id) as jumlah_pelapor,
             ${selesai} as selesai_pada,
             ${batasTanggapanSql(selesai, masaTanggapanHari)} as batas
      from saya s
      join aduan a on a.id = s.aduan_id
      join kategori k on k.id = a.kategori_id
      left join opd o on o.id = a.opd_id
      where a.status in ('selesai', 'selesai_terverifikasi')
        ${o.aduanId ? sql`and a.id = ${o.aduanId}` : sql``}
    )
    select d.id as aduan_id, d.kode, d.kategori_nama, d.alamat, d.opd_nama, d.status, d.keparahan, d.skor,
           d.jumlah_pelapor, d.selesai_pada, d.batas, ${boleh} as boleh, d.peran,
           t.nilai as t_nilai, t.bintang::int as t_bintang, t.komentar as t_komentar, t.dibuat_pada as t_pada,
           u.id as u_id, u.kode as u_kode, u.status as u_status
    from d
    left join tanggapan t on t.aduan_id = d.id and t.warga_id = ${sesi.id}
    left join lateral (
      select c.id, c.kode, c.status from aduan c
      where c.aduan_asal_id = d.id
      order by c.dibuat_pada desc, c.id desc limit 1
    ) u on true
    ${o.tab === "perlu_dinilai" ? sql`where ${boleh}` : sql``}
    order by d.selesai_pada desc nulls last, d.id
    limit ${o.limit}`);
  return baris.map((b) => ({
    aduanId: b.aduan_id,
    kode: b.kode,
    kategoriNama: b.kategori_nama,
    alamat: b.alamat,
    opdNama: b.opd_nama,
    status: b.status,
    keparahan: Number(b.keparahan),
    skor: Number(b.skor),
    jumlahPelapor: Number(b.jumlah_pelapor),
    selesaiPada: tgl(b.selesai_pada),
    batasTanggapan: tgl(b.batas),
    bolehMenilai: b.boleh === true,
    peranSaya: b.peran,
    tanggapanSaya: b.t_nilai
      ? { nilai: b.t_nilai, bintang: b.t_bintang == null ? null : Number(b.t_bintang), komentar: b.t_komentar, dibuatPada: tgl(b.t_pada)! }
      : null,
    laporanUlang: b.u_id ? { id: b.u_id, kode: b.u_kode!, status: b.u_status! } : null,
  }));
}

/**
 * Daftar perbaikan yang bisa diverifikasi pelapor (utama atau pendukung). Hanya warga; role lain
 * `AksesDitolakError`. Hanya aduan `selesai|selesai_terverifikasi`, maks. 200, `selesaiPada` terbaru dulu
 * (tanpa riwayat selesai di akhir). Tab `perlu_dinilai` = `bolehMenilai` true, disaring di SQL sebelum limit.
 */
export async function listVerifikasiPerbaikan(
  sesi: SesiPengguna,
  filter: { tab: "perlu_dinilai" | "semua" },
): Promise<ItemVerifikasiPerbaikan[]> {
  pastikanWarga(sesi);
  return ambil(sesi, { tab: filter.tab, limit: LIMIT });
}

export type DetailVerifikasiPerbaikan = ItemVerifikasiPerbaikan & {
  fotoSebelumUrl: string | null;
  fotoSesudahUrl: string | null;
  jarakM: number | null;
  skorAi: number | null;
  ringkasan: RingkasanTanggapan;
};

async function urlAman(bucket: BucketFoto, path: string | null, fn: typeof urlFoto): Promise<string | null> {
  if (!path) return null;
  try {
    return (await fn(bucket, [path]))[path] ?? null;
  } catch (e) {
    console.error(`[getVerifikasiPerbaikan] gagal membuat URL foto ${bucket}: ${e instanceof Error ? e.name : typeof e}`);
    return null;
  }
}

/** Keyakinan AI (0-1) menjadi persen bulat dari `hasil_cek.ai`; null bila `ai` tidak ada atau rusak. Nilai disimpan apa adanya. */
function skorAiDari(hasilCek: unknown): number | null {
  const o = hasilCek && typeof hasilCek === "object" && !Array.isArray(hasilCek) ? (hasilCek as { ai?: unknown }) : {};
  const ai = hasilBuktiSchema.safeParse(o.ai);
  return ai.success ? Math.round((ai.data as HasilBukti).keyakinan * 100) : null;
}

/**
 * Detail verifikasi perbaikan satu aduan untuk pelapornya. `null` bila bukan warga pelapor, aduan tidak ada,
 * bukan `selesai|selesai_terverifikasi`, atau id bukan uuid. Foto sebelum = `pathFotoSebelumAduan` (bucket
 * `laporan`), sesudah = bukti `lolos` terakhir (bucket `bukti`); URL gagal atau foto hilang = `null`.
 * Ringkasan hanya angka agregat, tanpa identitas atau komentar pelapor lain.
 */
export async function getVerifikasiPerbaikan(
  sesi: SesiPengguna,
  aduanId: string,
  deps: { urlFoto?: typeof urlFoto } = {},
): Promise<DetailVerifikasiPerbaikan | null> {
  pastikanWarga(sesi);
  if (!UUID.test(aduanId)) return null;
  const [item] = await ambil(sesi, { aduanId, limit: 1 });
  if (!item) return null;
  const [sesudah] = await db
    .select({ fotoPath: bukti.fotoPath, jarakM: bukti.jarakM, hasilCek: bukti.hasilCek })
    .from(bukti)
    .where(and(eq(bukti.aduanId, aduanId), eq(bukti.keputusan, "lolos")))
    .orderBy(desc(bukti.diambilPada), desc(bukti.id))
    .limit(1);
  const [sebelum, ringkasan] = await Promise.all([pathFotoSebelumAduan(aduanId), ringkasanTanggapan(aduanId)]);
  const fn = deps.urlFoto ?? urlFoto;
  const [fotoSebelumUrl, fotoSesudahUrl] = await Promise.all([
    urlAman("laporan", sebelum, fn),
    urlAman("bukti", sesudah?.fotoPath ?? null, fn),
  ]);
  return {
    ...item,
    fotoSebelumUrl,
    fotoSesudahUrl,
    jarakM: sesudah?.jarakM ?? null,
    skorAi: sesudah ? skorAiDari(sesudah.hasilCek) : null,
    ringkasan,
  };
}
