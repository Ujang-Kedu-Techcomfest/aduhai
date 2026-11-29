import { z } from "zod";
import { KODE_KATEGORI } from "@/domain/kategori";

/** Skema input server action admin. Terpisah dari file `"use server"` (hanya boleh mengekspor fungsi async). */
const aduanId = z.string().uuid("Aduan tidak valid.");

function tanggalValid(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export const skemaDisposisi = z.object({
  aduanId,
  opdId: z.string().uuid("OPD tidak valid."),
  targetSelesai: z
    .string()
    .refine(tanggalValid, "Target selesai harus berformat YYYY-MM-DD.")
    .optional(),
  catatan: z.string().trim().max(500, "Catatan maksimal 500 karakter.").optional(),
});

export const skemaTolak = z.object({
  aduanId,
  alasan: z
    .string()
    .trim()
    .min(5, "Alasan penolakan 5–500 karakter.")
    .max(500, "Alasan penolakan 5–500 karakter."),
});

export const skemaKoreksi = z
  .object({
    aduanId,
    kategoriKode: z.enum(KODE_KATEGORI, { message: "Kategori tidak valid." }).optional(),
    keparahan: z
      .number({ message: "Keparahan harus 1–5." })
      .int("Keparahan harus 1–5.")
      .min(1, "Keparahan harus 1–5.")
      .max(5, "Keparahan harus 1–5.")
      .optional(),
  })
  .refine((v) => v.kategoriKode !== undefined || v.keparahan !== undefined, {
    message: "Isi kategori atau keparahan yang dikoreksi.",
  });

export const skemaGabung = z.object({
  sumberId: z.string().uuid("Aduan tidak valid."),
  tujuanId: z.string().uuid("Aduan tidak valid."),
  catatan: z.string().trim().max(500, "Catatan maksimal 500 karakter.").optional(),
});

export const skemaAbaikanDuplikat = z.object({
  kandidatId: z.string().uuid("Kandidat tidak valid."),
});

const PESAN_HARI = "Tambahan waktu 1–14 hari.";
const PESAN_ALASAN_PJG = "Alasan 5–500 karakter.";

export const skemaAjukanPerpanjangan = z.object({
  aduanId,
  tambahanHari: z
    .number({ message: PESAN_HARI })
    .int(PESAN_HARI)
    .min(1, PESAN_HARI)
    .max(14, PESAN_HARI),
  alasan: z.string().trim().min(5, PESAN_ALASAN_PJG).max(500, PESAN_ALASAN_PJG),
});

export const skemaPutuskanPerpanjangan = z.object({
  perpanjanganId: z.string().uuid("Pengajuan tidak valid."),
  setujui: z.boolean({ message: "Keputusan tidak valid." }),
  catatan: z.string().trim().max(500, "Catatan maksimal 500 karakter.").optional(),
});

export type InputDisposisi = z.infer<typeof skemaDisposisi>;
export type InputTolak = z.infer<typeof skemaTolak>;
export type InputKoreksi = z.infer<typeof skemaKoreksi>;

export const skemaTerimaTugaskan = z.object({
  aduanId,
  petugasId: z.string().uuid("Petugas tidak valid."),
});

export const skemaKembalikan = z.object({
  aduanId,
  alasan: z
    .string()
    .trim()
    .min(5, "Alasan pengembalian 5–500 karakter.")
    .max(500, "Alasan pengembalian 5–500 karakter."),
  saranOpdId: z.string().uuid("OPD saran tidak valid.").optional(),
});

export const skemaGantiPetugas = skemaTerimaTugaskan;

const namaPetugas = z.string().trim().min(2, "Nama 2–80 karakter.").max(80, "Nama 2–80 karakter.");
const petugasId = z.string().uuid("Petugas tidak valid.");
const kecamatanId = z.string().uuid("Kecamatan tidak valid.");

export const skemaTambahPetugas = z.object({
  nama: namaPetugas,
  email: z.string().trim().email("Format email tidak valid."),
  password: z.string().min(8, "Password sementara minimal 8 karakter."),
  kecamatanId: kecamatanId.nullable().optional(),
});

export const skemaUbahPetugas = z
  .object({ petugasId, nama: namaPetugas.optional(), kecamatanId: kecamatanId.nullable().optional() })
  .refine((v) => v.nama !== undefined || v.kecamatanId !== undefined, {
    message: "Isi nama atau kecamatan yang diubah.",
  });

export const skemaAturAktifPetugas = z.object({
  petugasId,
  aktif: z.boolean({ message: "Status aktif tidak valid." }),
});
