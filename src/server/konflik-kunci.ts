export const PESAN_SEDANG_DIUBAH = "Aduan sedang diubah oleh proses lain. Coba lagi.";

/** Deadlock (40P01) atau kegagalan serialisasi (40001) Postgres, juga bila dibungkus lewat `cause`. */
export function adalahKonflikKunci(e: unknown): boolean {
  for (let x: unknown = e, i = 0; x && typeof x === "object" && i < 5; x = (x as { cause?: unknown }).cause, i++) {
    const code = (x as { code?: unknown }).code;
    if (code === "40P01" || code === "40001") return true;
  }
  return false;
}

/** Pelanggaran unique (23505) pada constraint `nama`, juga bila dibungkus lewat `cause`. */
export function adalahPelanggaranUnik(e: unknown, nama: string): boolean {
  for (let x: unknown = e, i = 0; x && typeof x === "object" && i < 5; x = (x as { cause?: unknown }).cause, i++) {
    const { code, constraint_name } = x as { code?: unknown; constraint_name?: unknown };
    if (code === "23505") return constraint_name === nama;
  }
  return false;
}
