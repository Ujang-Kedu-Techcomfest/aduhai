import { z } from "zod";

export const MAKS_BARIS_IMPOR = 500;
/** Batas wilayah Indonesia (Pengaturan › Lokasi penting). */
export const BATAS_INDONESIA = { latMin: -11, latMax: 6, lngMin: 95, lngMax: 141 } as const;
export const JENIS_LOKASI = ["sekolah", "rumah_sakit", "jalan_utama", "lainnya"] as const;

export type InputLokasiSah = {
  nama: string;
  jenis: (typeof JENIS_LOKASI)[number];
  lat: number;
  lng: number;
  radiusM: number;
  tambahanSkor: number;
};

/**
 * Buang awalan `=`, `+`, `-`, `@` (termasuk versi fullwidth ＝＋－＠), spasi/tab/CR, dan karakter tak terlihat
 * (zero-width, BOM, tanda arah) di depan nama agar tidak dibaca sebagai rumus di spreadsheet.
 */
export function netralkanNama(nama: string): string {
  return nama.replace(/^[\s\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF=+\-@\uFF1D\uFF0B\uFF0D\uFF20]+/, "").trim();
}

const bulat = (min: number, max: number, pesan: string) =>
  z.number({ message: pesan }).int(pesan).min(min, pesan).max(max, pesan);

const skemaLokasi = z.object({
  nama: z
    .string({ message: "Nama lokasi 3–120 karakter." })
    .transform((s) => netralkanNama(s))
    .pipe(z.string().min(3, "Nama lokasi 3–120 karakter.").max(120, "Nama lokasi 3–120 karakter.")),
  jenis: z.enum(JENIS_LOKASI, { message: "Jenis lokasi tidak valid." }),
  lat: z
    .number({ message: "Lintang harus berupa angka." })
    .min(BATAS_INDONESIA.latMin, "Lokasi di luar Indonesia (lintang −11 sampai 6).")
    .max(BATAS_INDONESIA.latMax, "Lokasi di luar Indonesia (lintang −11 sampai 6)."),
  lng: z
    .number({ message: "Bujur harus berupa angka." })
    .min(BATAS_INDONESIA.lngMin, "Lokasi di luar Indonesia (bujur 95 sampai 141).")
    .max(BATAS_INDONESIA.lngMax, "Lokasi di luar Indonesia (bujur 95 sampai 141)."),
  radiusM: bulat(10, 2000, "Radius 10–2000 m."),
  tambahanSkor: bulat(0, 30, "Tambahan skor 0–30."),
});

export type HasilValidasi<T> = { ok: true; data: T } | { ok: false; pesan: string };

/** Satu lokasi (form tambah/ubah). */
export function validasiLokasi(v: unknown): HasilValidasi<InputLokasiSah> {
  const p = skemaLokasi.safeParse(v);
  return p.success ? { ok: true, data: p.data } : { ok: false, pesan: p.error.issues[0].message };
}

const kunciDuplikat = (v: InputLokasiSah) => `${v.nama.toLowerCase()}|${v.lat.toFixed(6)}|${v.lng.toFixed(6)}`;

/**
 * Daftar lokasi (impor CSV): maks. 500, tiap baris divalidasi, semua-atau-tidak. Nomor baris di pesan = `baris`
 * (nomor baris berkas, bila dikirim klien) atau urutan 1..n. Kembalian `data` sudah dirapikan (nama dinetralkan).
 */
export function validasiDaftarLokasi(daftar: unknown): HasilValidasi<InputLokasiSah[]> {
  if (!Array.isArray(daftar) || daftar.length === 0) return { ok: false, pesan: "Tidak ada lokasi untuk ditambahkan." };
  if (daftar.length > MAKS_BARIS_IMPOR) return { ok: false, pesan: `Maksimal ${MAKS_BARIS_IMPOR} lokasi sekali impor.` };
  const nomor = (i: number) => {
    const b = (daftar[i] as { baris?: unknown } | null)?.baris;
    return typeof b === "number" && Number.isInteger(b) && b > 0 ? b : i + 1;
  };
  const hasil: InputLokasiSah[] = [];
  const terlihat = new Map<string, number>();
  for (const [i, mentah] of daftar.entries()) {
    const p = validasiLokasi(mentah);
    if (!p.ok) return { ok: false, pesan: `Baris ${nomor(i)}: ${p.pesan}` };
    const k = kunciDuplikat(p.data);
    const sama = terlihat.get(k);
    if (sama !== undefined) return { ok: false, pesan: `Baris ${nomor(i)}: duplikat dengan Baris ${sama} (nama dan koordinat sama).` };
    terlihat.set(k, nomor(i));
    hasil.push(p.data);
  }
  return { ok: true, data: hasil };
}
