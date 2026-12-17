import "server-only";
import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@/db";

/**
 * Pembatas login sandi per email. Login dipanggil dari server Vercel, jadi pembatasan per-IP Supabase tidak melihat IP
 * penyerang; batas per email ini mencegah tebak sandi akun admin/operator/petugas/warga.
 * 5 gagal dalam 15 menit → email dikunci 15 menit (juga untuk email yang tidak terdaftar, agar tidak membocorkan akun).
 */
export const MAKS_GAGAL_MASUK = 5;
export const MENIT_JENDELA_MASUK = 15;
export const MENIT_KUNCI_MASUK = 15;

/**
 * Jalur yang dibatasi, dihitung terpisah: login sandi, kode OTP lupa sandi, kode OTP daftar.
 * Kode OTP 6 digit juga dikunci 5 gagal/15 menit agar tidak bisa ditebak berulang (verifikasi dipanggil dari server
 * Vercel, jadi batas per-IP Supabase tidak melihat IP penyerang).
 */
export type JenisBatas = "masuk" | "pulih" | "daftar";

/** Email tidak disimpan mentah: kunci = sha256 email huruf kecil tanpa spasi tepi. */
export function kunciEmail(email: string, jenis: JenisBatas = "masuk"): string {
  const e = email.trim().toLowerCase();
  return createHash("sha256").update(jenis === "masuk" ? e : `${jenis}:${e}`).digest("hex");
}

/** Sisa menit kunci (dibulatkan ke atas) bila email sedang dikunci, selain itu `null`. Gagal membaca: `null` (fail open; Supabase tetap membatasi). */
export async function sisaKunciMasuk(
  email: string,
  sekarang: Date = new Date(),
  jenis: JenisBatas = "masuk",
): Promise<number | null> {
  try {
    const [r] = await db.execute<{ sampai: string | Date }>(sql`
      select terkunci_sampai as sampai from percobaan_masuk
      where kunci = ${kunciEmail(email, jenis)} and terkunci_sampai > ${sekarang.toISOString()}::timestamptz`);
    if (!r) return null;
    return Math.max(1, Math.ceil((new Date(r.sampai).getTime() - sekarang.getTime()) / 60_000));
  } catch (e) {
    console.error(`[batas-masuk] gagal membaca kunci: ${e instanceof Error ? e.name : typeof e}`);
    return null;
  }
}

/** Catat satu login gagal; jendela 15 menit di-reset bila sudah lewat. Mencapai batas → kunci 15 menit. */
export async function catatMasukGagal(email: string, sekarang: Date = new Date(), jenis: JenisBatas = "masuk"): Promise<void> {
  const t = sql`${sekarang.toISOString()}::timestamptz`;
  const jendelaLama = sql`percobaan_masuk.jendela_mulai < ${t} - make_interval(mins => ${MENIT_JENDELA_MASUK})`;
  const gagalBaru = sql`(case when ${jendelaLama} then 1 else percobaan_masuk.gagal + 1 end)`;
  try {
    await db.execute(sql`
      insert into percobaan_masuk (kunci, gagal, jendela_mulai, terkunci_sampai)
      values (${kunciEmail(email, jenis)}, 1, ${t}, null)
      on conflict (kunci) do update set
        gagal = ${gagalBaru},
        jendela_mulai = case when ${jendelaLama} then ${t} else percobaan_masuk.jendela_mulai end,
        terkunci_sampai = case when ${gagalBaru} >= ${MAKS_GAGAL_MASUK}
          then ${t} + make_interval(mins => ${MENIT_KUNCI_MASUK}) else percobaan_masuk.terkunci_sampai end`);
  } catch (e) {
    console.error(`[batas-masuk] gagal mencatat: ${e instanceof Error ? e.name : typeof e}`);
  }
}

/** Login berhasil: hapus catatan gagal email itu. */
export async function bersihkanCatatanMasuk(email: string, jenis: JenisBatas = "masuk"): Promise<void> {
  try {
    await db.execute(sql`delete from percobaan_masuk where kunci = ${kunciEmail(email, jenis)}`);
  } catch (e) {
    console.error(`[batas-masuk] gagal membersihkan: ${e instanceof Error ? e.name : typeof e}`);
  }
}

export function pesanKunciMasuk(menit: number): string {
  return `Terlalu banyak percobaan masuk yang gagal. Coba lagi dalam ${menit} menit atau gunakan "Lupa sandi".`;
}

export function pesanKunciKode(menit: number): string {
  return `Terlalu banyak kode salah. Coba lagi dalam ${menit} menit.`;
}
