import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import type { SesiPengguna } from "@/server/auth";
import { pastikanPetugas } from "@/server/dal/petugas";

export type HasilJarak = { ok: true; jarakM: number } | { ok: false; pesan: string };

/**
 * Jarak geography (meter) dari titik aduan ke `titik`. Hanya aduan milik petugas dengan status
 * `dikerjakan|foto_ulang|dibuka_kembali`; selain itu `{ ok: false }`. Tidak menulis apa pun.
 */
export async function jarakKeAduan(
  sesi: SesiPengguna,
  aduanId: string,
  titik: { lat: number; lng: number },
): Promise<HasilJarak> {
  pastikanPetugas(sesi);
  const [r] = await db.execute<{ jarak: number }>(sql`
    select ST_Distance(lokasi::geography, ST_SetSRID(ST_MakePoint(${titik.lng}, ${titik.lat}), 4326)::geography)::float8 as jarak
    from aduan
    where id = ${aduanId} and petugas_id = ${sesi.id}
      and status in ('dikerjakan', 'foto_ulang', 'dibuka_kembali')`);
  if (!r) return { ok: false, pesan: "Tugas ini tidak dapat menerima bukti." };
  return { ok: true, jarakM: Number(r.jarak) };
}
