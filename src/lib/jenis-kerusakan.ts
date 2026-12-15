/** Jenis kerusakan per kategori disimpan admin di `kategori.deskripsi` (teks dipisah koma). */
export function pisahJenisKerusakan(deskripsi: string | null | undefined): string[] {
  return (deskripsi ?? "")
    .split(",")
    .map((j) => j.trim())
    .filter(Boolean);
}

const kata = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2);

/**
 * Cocokkan teks bebas (mis. hasil AI "Jalan berlubang dan tergenang air") ke salah satu pilihan resmi
 * dari database ("Jalan Berlubang"). Urutan: sama persis → saling memuat → kata paling banyak sama → pilihan pertama.
 */
export function cocokkanJenisKerusakan(teks: string | null | undefined, opsi: string[]): string | null {
  if (!opsi.length) return teks?.trim() || null;
  const t = (teks ?? "").trim().toLowerCase();
  if (!t) return opsi[0];
  const persis = opsi.find((o) => o.toLowerCase() === t);
  if (persis) return persis;
  const muat = opsi
    .filter((o) => t.includes(o.toLowerCase()) || o.toLowerCase().includes(t))
    .sort((a, b) => b.length - a.length)[0];
  if (muat) return muat;
  const kt = new Set(kata(t));
  let terbaik = opsi[0];
  let skor = 0;
  for (const o of opsi) {
    const s = kata(o).filter((w) => kt.has(w)).length;
    if (s > skor) {
      skor = s;
      terbaik = o;
    }
  }
  return terbaik;
}
