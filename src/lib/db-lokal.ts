/**
 * Apakah `DATABASE_URL` mengarah ke database di mesin ini? Murni (tanpa I/O), dipakai seed, `bersihkan:lokal`, dan
 * pembersih test integrasi sebagai pagar sebelum menghapus data. Host harus 127.0.0.1, localhost, atau [::1], dan URL
 * tidak boleh membawa parameter yang dapat mengalihkan koneksi: postgres.js dan libpq membaca `host`, `hostaddr`,
 * `port`, dan `service` dari query string sehingga menimpa host di bagian utama URL.
 */
const HOST_LOKAL = new Set(["127.0.0.1", "localhost", "[::1]"]);
const PARAM_PENGALIH = new Set(["host", "hostaddr", "port", "service"]);

export function adalahDatabaseLokal(url: string | undefined): boolean {
  if (!url) return false;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  if (!HOST_LOKAL.has(u.hostname)) return false;
  for (const k of u.searchParams.keys()) if (PARAM_PENGALIH.has(k.toLowerCase())) return false;
  return true;
}
