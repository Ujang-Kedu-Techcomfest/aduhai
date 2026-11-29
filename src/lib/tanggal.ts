/** Tanggal hari ini di Asia/Jakarta, format `YYYY-MM-DD`. */
export function hariIniJakarta(sekarang: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(sekarang);
}

/** Tambah `n` hari ke tanggal `YYYY-MM-DD`. */
export function tambahHari(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Selisih hari `target - hariIni` (negatif = sudah lewat). Keduanya `YYYY-MM-DD`. */
export function selisihHari(target: string, hariIni: string): number {
  return Math.round((Date.parse(`${target}T00:00:00Z`) - Date.parse(`${hariIni}T00:00:00Z`)) / 86_400_000);
}
