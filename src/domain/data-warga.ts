import { z } from "zod";

/** Kota/kabupaten yang dilayani. Saat ini hanya Kota Semarang (seed `kabupaten_kota`). */
export const KOTA_KABUPATEN = ["Kota Semarang"] as const;

export type KotaKabupaten = (typeof KOTA_KABUPATEN)[number];

/** 16 kecamatan Kota Semarang (sama dengan seed `scripts/data/semarang.ts`). */
export const KECAMATAN_SEMARANG = [
  "Banyumanik", "Candisari", "Gajahmungkur", "Gayamsari", "Genuk", "Gunungpati", "Mijen", "Ngaliyan",
  "Pedurungan", "Semarang Barat", "Semarang Selatan", "Semarang Tengah", "Semarang Timur",
  "Semarang Utara", "Tembalang", "Tugu",
] as const;

export type KecamatanSemarang = (typeof KECAMATAN_SEMARANG)[number];

/** NIK: 16 digit angka (spasi dibuang). `null` bila tidak sah. */
export function normalisasiNik(teks: string): string | null {
  const d = teks.replace(/\s/g, "");
  if (!/^\d{16}$/.test(d) || /^0+$/.test(d)) return null;
  return d;
}

/**
 * Nomor HP Indonesia diseragamkan ke "62" + 9–12 digit diawali 8, tanpa "+".
 * Menerima "812-3456-7890", "0812…", "+62 812…". `null` bila tidak sah.
 */
export function normalisasiHp(teks: string): string | null {
  const d = teks.replace(/\D/g, "").replace(/^(62|0)/, "");
  if (!/^8\d{8,11}$/.test(d)) return null;
  return `62${d}`;
}

export type InputDataWarga = {
  nama: string;
  nik: string;
  noHp: string;
  email: string;
  kota: string;
  kecamatan: string;
  kelurahan: string;
  setuju: boolean;
};

export type DataWarga = {
  nama: string;
  nik: string;
  noHp: string;
  email: string;
  kota: KotaKabupaten;
  kecamatan: KecamatanSemarang;
  kelurahan: string;
};

export type FieldDataWarga = keyof InputDataWarga;

export type InputPembaruanProfilWarga = Omit<InputDataWarga, "setuju">;

export type FieldPembaruanProfilWarga = keyof InputPembaruanProfilWarga;

export type HasilValidasiWarga =
  | { ok: true; data: DataWarga }
  | { ok: false; field: FieldDataWarga; pesan: string };

export type HasilValidasiPembaruanProfil =
  | { ok: true; data: DataWarga }
  | { ok: false; field: FieldPembaruanProfilWarga; pesan: string };

const skemaDasar = z.object({
  nama: z.string().trim().min(2, "Nama minimal 2 karakter.").max(80, "Nama maksimal 80 karakter."),
  nik: z.string().transform((v, ctx) => {
    const n = normalisasiNik(v);
    if (!n) ctx.addIssue({ code: "custom", message: "NIK harus 16 digit angka." });
    return n ?? "";
  }),
  noHp: z.string().transform((v, ctx) => {
    const n = normalisasiHp(v);
    if (!n) ctx.addIssue({ code: "custom", message: "Nomor HP tidak valid. Contoh: 812-3456-7890." });
    return n ?? "";
  }),
  email: z.string().trim().toLowerCase().email("Format email tidak valid."),
  kota: z.enum(KOTA_KABUPATEN, { message: "Pilih kota/kabupaten." }),
  kecamatan: z.enum(KECAMATAN_SEMARANG, { message: "Pilih kecamatan." }),
  kelurahan: z.string().trim().min(2, "Isi kelurahan.").max(80, "Kelurahan maksimal 80 karakter."),
});

const skema = skemaDasar.extend({
  setuju: z.literal(true, { message: "Setujui Ketentuan Layanan dan Kebijakan Privasi." }),
});

/** Validasi & normalkan data pendaftaran warga. Mengembalikan field salah yang pertama. */
export function validasiDataWarga(input: InputDataWarga): HasilValidasiWarga {
  const cek = skema.safeParse(input);
  if (!cek.success) {
    const isu = cek.error.issues[0];
    return { ok: false, field: isu.path[0] as FieldDataWarga, pesan: isu.message };
  }
  const { nama, nik, noHp, email, kota, kecamatan, kelurahan } = cek.data;
  return { ok: true, data: { nama, nik, noHp, email, kota, kecamatan, kelurahan } };
}

/** Validasi & normalkan pembaruan profil warga dari halaman `/warga/profil`. */
export function validasiPembaruanProfilWarga(
  input: InputPembaruanProfilWarga,
): HasilValidasiPembaruanProfil {
  const cek = skemaDasar.safeParse(input);
  if (!cek.success) {
    const isu = cek.error.issues[0];
    return {
      ok: false,
      field: isu.path[0] as FieldPembaruanProfilWarga,
      pesan: isu.message,
    };
  }
  return { ok: true, data: cek.data };
}

/** Nama pengganti setelah data pribadi warga dihapus (hak hapus UU PDP); laporan tetap ada tanpa identitas. */
export const NAMA_DATA_DIHAPUS = "Warga (data dihapus)";
