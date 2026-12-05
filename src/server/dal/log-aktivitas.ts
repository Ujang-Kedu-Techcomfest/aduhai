import "server-only";
import { sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { logAktivitas } from "@/db/schema";
import {
  STATUS_PER_JENIS,
  TINDAKAN_PER_JENIS,
  kalimatAktivitas,
  kalimatTindakan,
  type JenisTindakan,
  type KodeTindakan,
} from "@/domain/log-aktivitas";
import type { StatusAduan } from "@/domain/status";
import type { SesiPengguna } from "@/server/auth";
import { AksesDitolakError, type Transaksi } from "./aduan";

export type PeranLog = "sistem" | "admin" | "operator" | "petugas" | "warga";

export type FilterLog = {
  cari?: string;
  pengguna?: string;
  peran?: PeranLog;
  jenis?: JenisTindakan;
  /** Hari kalender Asia/Jakarta terakhir termasuk hari ini (1 = hari ini); null = semua waktu. Diabaikan bila `dari`/`sampai` ada. */
  hari?: number | null;
  /** Tanggal Asia/Jakarta `YYYY-MM-DD`, inklusif. */
  dari?: string;
  sampai?: string;
};

export type ObjekLog = { jenis: string; id: string | null; label: string | null };

export type BarisLog = {
  id: string;
  waktu: string;
  pelaku: { id: string | null; nama: string; peran: PeranLog; opd: string | null };
  tindakan: string;
  catatan: string | null;
  /** Aduan terkait; `null` bila objek log bukan aduan (akun, OPD, pengaturan, ...). */
  aduan: { id: string; kode: string } | null;
  /** Objek tindakan (selalu ada). */
  objek: ObjekLog;
  /** Asal baris: riwayat status, riwayat pengaturan, atau log aktivitas. */
  sumber: "status" | "pengaturan" | "aktivitas";
};

export type PelakuCatat = Pick<SesiPengguna, "id" | "role"> | null;

export type InputCatatAktivitas = {
  /** `null` = proses sistem. */
  pelaku: PelakuCatat;
  tindakan: KodeTindakan;
  objek: { jenis: string; id?: string | null; label?: string | null };
  /** Detail singkat. Kunci data pribadi/rahasia dibuang, string dipotong 300 karakter. */
  rincian?: Record<string, unknown>;
};

const TOKEN_DILARANG = new Set([
  "nik", "ktp", "nomorktp", "noktp", "hp", "nohp", "wa", "nowa", "whatsapp", "telp", "telpon", "telepon", "handphone",
  "phone", "email", "alamat",
  "sandi", "password", "token", "secret", "otp", "kunci", "key",
]);

/** Pecah kunci di batas camelCase/snake/kebab menjadi token huruf kecil (angka di ujung token dibuang: `nik2` = `nik`); blok bila ada token terlarang. */
function kunciDilarang(k: string): boolean {
  return k
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .split(/[^A-Za-z0-9]+/)
    .some((t) => TOKEN_DILARANG.has(t.toLowerCase().replace(/\d+$/, "")));
}
const MAKS_TEKS = 300;

function saring(v: unknown): unknown {
  if (typeof v === "string") return v.slice(0, MAKS_TEKS);
  if (Array.isArray(v)) return v.map(saring);
  if (v && typeof v === "object" && !(v instanceof Date)) {
    const hasil: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) {
      if (kunciDilarang(k) || x === undefined) continue;
      hasil[k] = saring(x);
    }
    return hasil;
  }
  return v;
}

/**
 * Buang (rekursif, termasuk objek bersarang dan isi array) kunci data pribadi/rahasia tanpa memedulikan huruf,
 * dan potong teks panjang. Nilai teks bebas (mis. alasan/catatan) TIDAK disaring isinya. `null` bila kosong.
 */
export function bersihkanRincian(r: Record<string, unknown> | undefined): Record<string, unknown> | null {
  if (!r) return null;
  const hasil = saring(r) as Record<string, unknown>;
  return Object.keys(hasil).length > 0 ? hasil : null;
}

/**
 * Catat satu aktivitas di log append-only. Panggil di dalam transaksi aksi yang sama: transaksi batal berarti
 * tidak ada log. Tidak menerima data pribadi (lihat `bersihkanRincian`).
 */
export async function catatAktivitas(tx: Transaksi, i: InputCatatAktivitas): Promise<void> {
  await tx.insert(logAktivitas).values({
    pelakuId: i.pelaku?.id ?? null,
    peran: i.pelaku?.role ?? "sistem",
    tindakan: i.tindakan,
    objekJenis: i.objek.jenis,
    objekId: i.objek.id ?? null,
    objekLabel: i.objek.label?.slice(0, 200) ?? null,
    rincian: bersihkanRincian(i.rincian),
  });
}

/** Untuk aksi yang tidak punya transaksi sendiri (mis. pendaftaran lewat Supabase Auth). */
export async function catatAktivitasMandiri(i: InputCatatAktivitas): Promise<void> {
  await db.transaction((tx) => catatAktivitas(tx, i));
}

function hanyaAdmin(sesi: SesiPengguna) {
  if (sesi.role !== "admin") throw new AksesDitolakError("Hanya admin.");
}

const AWAL_HARI = (n: number) =>
  sql`((date_trunc('day', now() at time zone 'Asia/Jakarta') - make_interval(days => ${n})) at time zone 'Asia/Jakarta')`;

const daftarSql = (v: readonly string[]) => sql.join(v.map((x) => sql`${x}`), sql`, `);

function kondisi(f: FilterLog): SQL {
  const syarat: SQL[] = [sql`true`];
  const cari = f.cari?.trim();
  if (cari) {
    const pola = `%${cari.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    syarat.push(
      sql`(u.kode ilike ${pola} or u.catatan ilike ${pola} or u.nama ilike ${pola} or u.objek_label ilike ${pola}
        or replace(coalesce(u.tindakan, ''), '_', ' ') ilike ${pola})`,
    );
  }
  if (f.pengguna === "sistem") syarat.push(sql`u.pelaku_id is null`);
  else if (f.pengguna) syarat.push(sql`u.pelaku_id = ${f.pengguna}::uuid`);
  if (f.peran) syarat.push(sql`u.peran = ${f.peran}`);
  if (f.jenis) {
    const status = STATUS_PER_JENIS[f.jenis];
    const kode = TINDAKAN_PER_JENIS[f.jenis];
    const cabang: SQL[] = [];
    if (status.length > 0) cabang.push(sql`(u.sumber = 'status' and u.ke in (${daftarSql(status)}))`);
    if (kode.length > 0) cabang.push(sql`(u.sumber = 'aktivitas' and u.tindakan in (${daftarSql(kode)}))`);
    if (f.jenis === "pengaturan") cabang.push(sql`u.sumber = 'pengaturan'`);
    syarat.push(cabang.length > 0 ? sql`(${sql.join(cabang, sql` or `)})` : sql`false`);
  }
  if (f.dari || f.sampai) {
    if (f.dari) syarat.push(sql`u.dibuat_pada >= (${f.dari}::date)::timestamp at time zone 'Asia/Jakarta'`);
    if (f.sampai) syarat.push(sql`u.dibuat_pada < ((${f.sampai}::date + 1)::timestamp at time zone 'Asia/Jakarta')`);
  } else if (typeof f.hari === "number") {
    syarat.push(sql`u.dibuat_pada >= ${AWAL_HARI(Math.max(0, f.hari - 1))}`);
  }
  return sql.join(syarat, sql` and `);
}

/**
 * Tiga sumber log dengan kolom seragam: `riwayat_status` (perubahan status aduan), `riwayat_pengaturan`
 * (perubahan pengaturan), `log_aktivitas` (aksi lain admin dan OPD).
 */
const GABUNGAN = sql`(
  select r.id, 'status'::text as sumber, r.dibuat_pada, r.oleh as pelaku_id, p.nama,
    case when r.oleh is null then 'sistem' else p.role::text end as peran, op.singkatan as opd_pelaku,
    null::text as tindakan, r.dari::text as dari, r.ke::text as ke, oa.singkatan as opd_aduan, r.catatan,
    'aduan'::text as objek_jenis, a.id as objek_id, a.kode as objek_label, a.kode, null::jsonb as rincian
  from riwayat_status r
  join aduan a on a.id = r.aduan_id
  left join profil p on p.id = r.oleh
  left join opd op on op.id = p.opd_id
  left join opd oa on oa.id = a.opd_id
  union all
  select g.id, 'pengaturan'::text, g.dibuat_pada, g.oleh, p.nama,
    case when g.oleh is null then 'sistem' else p.role::text end, op.singkatan,
    g.ringkasan, null, null, null, null,
    'pengaturan'::text, null::uuid, g.bagian, null::text, null::jsonb
  from riwayat_pengaturan g
  left join profil p on p.id = g.oleh
  left join opd op on op.id = p.opd_id
  union all
  select l.id, 'aktivitas'::text, l.dibuat_pada, l.pelaku_id, p.nama,
    l.peran, op.singkatan,
    l.tindakan, null, null, null, null,
    l.objek_jenis, l.objek_id, l.objek_label, case when l.objek_jenis = 'aduan' then l.objek_label end, l.rincian
  from log_aktivitas l
  left join profil p on p.id = l.pelaku_id
  left join opd op on op.id = p.opd_id
) u`;

type RowLog = {
  id: string;
  sumber: "status" | "pengaturan" | "aktivitas";
  dibuat_pada: Date | string;
  pelaku_id: string | null;
  nama: string | null;
  peran: PeranLog;
  opd_pelaku: string | null;
  tindakan: string | null;
  dari: StatusAduan | null;
  ke: StatusAduan | null;
  opd_aduan: string | null;
  catatan: string | null;
  objek_jenis: string;
  objek_id: string | null;
  objek_label: string | null;
  kode: string | null;
  rincian: Record<string, unknown> | null;
};

function petakan(r: RowLog): BarisLog {
  const rincian = r.rincian;
  const teks = (k: string) => (typeof rincian?.[k] === "string" ? (rincian[k] as string) : null);
  let tindakan: string;
  let catatan: string | null;
  if (r.sumber === "status") {
    tindakan = kalimatTindakan(r.dari, r.ke as StatusAduan, r.opd_aduan, r.catatan);
    catatan = r.catatan;
  } else if (r.sumber === "pengaturan") {
    tindakan = r.tindakan ?? "";
    catatan = null;
  } else {
    tindakan = kalimatAktivitas(r.tindakan ?? "", r.objek_label, rincian);
    catatan = teks("alasan") ?? teks("catatan");
  }
  return {
    id: r.id,
    waktu: new Date(r.dibuat_pada).toISOString(),
    pelaku: {
      id: r.pelaku_id,
      nama: r.pelaku_id ? (r.nama ?? "Pengguna tidak dikenal") : "Sistem",
      peran: r.pelaku_id ? r.peran : "sistem",
      opd: r.opd_pelaku,
    },
    tindakan,
    catatan,
    aduan: r.kode && r.objek_id ? { id: r.objek_id, kode: r.kode } : null,
    objek: { jenis: r.objek_jenis, id: r.objek_id, label: r.objek_label },
    sumber: r.sumber,
  };
}

/**
 * Satu halaman Log Aktivitas (terbaru di atas, urutan stabil waktu desc, sumber, id) + total baris yang
 * cocok, dari tiga sumber sekaligus. Filter dan paginasi di SQL. Hanya admin.
 */
export async function listLogAktivitas(
  sesi: SesiPengguna,
  filter: FilterLog,
  halaman: { nomor: number; ukuran: number },
): Promise<{ baris: BarisLog[]; total: number }> {
  hanyaAdmin(sesi);
  const where = kondisi(filter);
  const offset = (Math.max(1, halaman.nomor) - 1) * halaman.ukuran;
  const [rows, [jumlah]] = await Promise.all([
    db.execute<RowLog>(sql`
      select u.* from ${GABUNGAN}
      where ${where}
      order by u.dibuat_pada desc, u.sumber, u.id
      limit ${halaman.ukuran} offset ${offset}`),
    db.execute<{ total: number }>(sql`select count(*)::int as total from ${GABUNGAN} where ${where}`),
  ]);
  return { total: Number(jumlah?.total ?? 0), baris: rows.map(petakan) };
}

/** Pelaku non-warga yang pernah tercatat di salah satu sumber log (untuk filter Pengguna). */
export async function listPelakuLog(sesi: SesiPengguna): Promise<{ id: string; nama: string }[]> {
  hanyaAdmin(sesi);
  const rows = await db.execute<{ id: string; nama: string }>(sql`
    select p.id, p.nama from profil p
    where p.role <> 'warga' and (
      exists (select 1 from riwayat_status r where r.oleh = p.id)
      or exists (select 1 from riwayat_pengaturan g where g.oleh = p.id)
      or exists (select 1 from log_aktivitas l where l.pelaku_id = p.id))
    order by p.nama limit 300`);
  return rows.map((r) => ({ id: r.id, nama: r.nama }));
}
