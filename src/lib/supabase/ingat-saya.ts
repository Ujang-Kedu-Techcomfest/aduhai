import type { CookieOptions } from "@supabase/ssr";

/** Cookie penanda "Ingat saya" TIDAK dicentang: sesi login hanya bertahan sampai browser ditutup. */
export const COOKIE_SESI_SINGKAT = "aduhai_sesi_singkat";

/** Bila sesi singkat, buang masa berlaku cookie Supabase agar menjadi cookie sesi browser. */
export function opsiCookieSesi(opsi: CookieOptions | undefined, sesiSingkat: boolean): CookieOptions | undefined {
  if (!sesiSingkat || !opsi) return opsi;
  // maxAge 0 = penghapusan cookie (logout); biarkan apa adanya.
  if (opsi.maxAge === 0) return opsi;
  const { maxAge: _m, expires: _e, ...sisa } = opsi;
  void _m;
  void _e;
  return sisa;
}
