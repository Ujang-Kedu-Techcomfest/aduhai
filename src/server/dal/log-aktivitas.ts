import "server-only";
import { sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { STATUS_PER_JENIS, kalimatTindakan, type JenisTindakan } from "@/domain/log-aktivitas";
import type { StatusAduan } from "@/domain/status";
import type { SesiPengguna } from "@/server/auth";
import { AksesDitolakError } from "./aduan";

export type PeranLog = "sistem" | "admin" | "operator" | "petugas" | "warga";

export type FilterLog = {
  cari?: string;
  pengguna?: string;
  peran?: PeranLog;
  jenis?: JenisTindakan;
  /** Hari terakhir; null = semua waktu. */
  hari?: number | null;
};

export type BarisLog = {
  id: string;
  waktu: string;
  pelaku: { id: string | null; nama: string; peran: PeranLog; opd: string | null };
  tindakan: string;
  catatan: string | null;
  aduan: { id: string; kode: string };
};

function hanyaAdmin(sesi: SesiPengguna) {
  if (sesi.role !== "admin") throw new AksesDitolakError("Hanya admin.");
}

function kondisi(f: FilterLog): SQL {
  const syarat: SQL[] = [sql`true`];
  const cari = f.cari?.trim();
  if (cari) {
    const pola = `%${cari.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    syarat.push(sql`(a.kode ilike ${pola} or r.catatan ilike ${pola} or p.nama ilike ${pola})`);
  }
  if (f.pengguna === "sistem") syarat.push(sql`r.oleh is null`);
  else if (f.pengguna) syarat.push(sql`r.oleh = ${f.pengguna}::uuid`);
  if (f.peran === "sistem") syarat.push(sql`r.oleh is null`);
  else if (f.peran) syarat.push(sql`p.role = ${f.peran}`);
  if (f.jenis) {
    const daftar = STATUS_PER_JENIS[f.jenis];
    syarat.push(sql`r.ke::text in (${sql.join(daftar.map((s) => sql`${s}`), sql`, `)})`);
  }
  if (typeof f.hari === "number") syarat.push(sql`r.dibuat_pada >= now() - make_interval(days => ${f.hari})`);
  return sql.join(syarat, sql` and `);
}

const DARI = sql`
  from riwayat_status r
  join aduan a on a.id = r.aduan_id
  left join profil p on p.id = r.oleh
  left join opd op on op.id = p.opd_id
  left join opd oa on oa.id = a.opd_id`;

/** Satu halaman Log Aktivitas (terbaru di atas) + total baris yang cocok. Hanya admin. */
export async function listLogAktivitas(
  sesi: SesiPengguna,
  filter: FilterLog,
  halaman: { nomor: number; ukuran: number },
): Promise<{ baris: BarisLog[]; total: number }> {
  hanyaAdmin(sesi);
  const where = kondisi(filter);
  const offset = (Math.max(1, halaman.nomor) - 1) * halaman.ukuran;
  const [rows, [jumlah]] = await Promise.all([
    db.execute<{
      id: string;
      dibuat_pada: Date | string;
      dari: StatusAduan | null;
      ke: StatusAduan;
      catatan: string | null;
      oleh: string | null;
      nama: string | null;
      role: PeranLog | null;
      opd_pelaku: string | null;
      opd_aduan: string | null;
      aduan_id: string;
      kode: string;
    }>(sql`
      select r.id, r.dibuat_pada, r.dari, r.ke, r.catatan, r.oleh, p.nama, p.role,
        op.singkatan as opd_pelaku, oa.singkatan as opd_aduan, a.id as aduan_id, a.kode
      ${DARI}
      where ${where}
      order by r.dibuat_pada desc, r.id desc
      limit ${halaman.ukuran} offset ${offset}`),
    db.execute<{ total: number }>(sql`select count(*)::int as total ${DARI} where ${where}`),
  ]);
  return {
    total: Number(jumlah?.total ?? 0),
    baris: rows.map((r) => ({
      id: r.id,
      waktu: new Date(r.dibuat_pada).toISOString(),
      pelaku: {
        id: r.oleh,
        nama: r.oleh ? (r.nama ?? "Pengguna tidak dikenal") : "Sistem",
        peran: r.oleh ? (r.role ?? "warga") : "sistem",
        opd: r.opd_pelaku,
      },
      tindakan: kalimatTindakan(r.dari, r.ke, r.opd_aduan),
      catatan: r.catatan,
      aduan: { id: r.aduan_id, kode: r.kode },
    })),
  };
}

/** Pelaku yang pernah tercatat di log (untuk filter Pengguna), selain warga. */
export async function listPelakuLog(sesi: SesiPengguna): Promise<{ id: string; nama: string }[]> {
  hanyaAdmin(sesi);
  const rows = await db.execute<{ id: string; nama: string }>(sql`
    select distinct p.id, p.nama from riwayat_status r join profil p on p.id = r.oleh
    where p.role <> 'warga' order by p.nama limit 300`);
  return rows.map((r) => ({ id: r.id, nama: r.nama }));
}
