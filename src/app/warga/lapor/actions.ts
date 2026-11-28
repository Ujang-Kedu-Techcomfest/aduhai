"use server";

import { revalidateTag } from "next/cache";
import { KODE_KATEGORI } from "@/domain/kategori";
import { analisisFotoLaporan } from "@/server/ai/analisis-laporan";
import { requireRole } from "@/server/auth";
import { listAduanDekat, type AduanDekat } from "@/server/dal/laporan";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { hapusFotoLaporan, simpanFotoLaporan, validasiFoto } from "@/server/foto";
import { ALASAN_TOLAK_BAWAAN } from "@/server/ai/analisis-laporan";
import { prosesKirimLaporan, type HasilKirimLaporan } from "@/server/lapor/kirim";

export type HasilAnalisisFoto =
  | {
      ok: true;
      ai: { kategoriKode: (typeof KODE_KATEGORI)[number]; jenisKerusakan: string; keparahan: 1 | 2 | 3 | 4 | 5; deskripsi: string } | null;
      pesanAi: string | null;
    }
  | { ok: false; pesan: string };

const PESAN_AI_MATI = "Analisis otomatis sedang tidak tersedia. Silakan isi data laporan secara manual.";

/** Analisis foto untuk mengisi form. Foto tidak disimpan di langkah ini. */
export async function analisisFoto(formData: FormData): Promise<HasilAnalisisFoto> {
  await requireRole("warga");
  const f = formData.get("foto");
  const v = await validasiFoto(f instanceof File ? f : null);
  if (!v.ok) return { ok: false, pesan: v.pesan };
  const a = await analisisFotoLaporan(v.foto);
  if (a.status === "tidak_tersedia") return { ok: true, ai: null, pesanAi: PESAN_AI_MATI };
  if (!a.hasil.relevan) return { ok: false, pesan: a.hasil.alasanTolak ?? ALASAN_TOLAK_BAWAAN };
  const { kategoriKode, jenisKerusakan, keparahan, deskripsi } = a.hasil;
  return { ok: true, ai: { kategoriKode, jenisKerusakan, keparahan, deskripsi }, pesanAi: null };
}

/** Aduan aktif di sekitar titik, untuk ditawarkan "Saya juga mengalami". */
export async function cekDuplikat(
  titik: { lat: number; lng: number },
): Promise<{ ok: true; aduan: AduanDekat[] } | { ok: false; pesan: string }> {
  await requireRole("warga");
  const { lat, lng } = titik ?? {};
  if (
    typeof lat !== "number" || typeof lng !== "number" ||
    !(lat >= -90 && lat <= 90) || !(lng >= -180 && lng <= 180)
  ) {
    return { ok: false, pesan: "Lokasi tidak valid." };
  }
  const { radiusDuplikatM } = await bacaPengaturan();
  return { ok: true, aduan: await listAduanDekat({ lat, lng }, radiusDuplikatM) };
}

const teks = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");
const angka = (v: FormDataEntryValue | null) => (typeof v === "string" && v.trim() !== "" ? Number(v) : Number.NaN);

/** Kirim laporan. Dipakai dengan useActionState: (state, formData). */
export async function kirimLaporan(
  _state: HasilKirimLaporan | null,
  formData: FormData,
): Promise<HasilKirimLaporan> {
  const sesi = await requireRole("warga");
  const foto = formData.get("foto");
  const hasil = await prosesKirimLaporan(
    sesi,
    {
      foto: foto instanceof File ? foto : null,
      lat: angka(formData.get("lat")),
      lng: angka(formData.get("lng")),
      alamat: teks(formData.get("alamat")),
      deskripsi: teks(formData.get("deskripsi")),
      kategoriKode: teks(formData.get("kategoriKode")),
      keparahan: angka(formData.get("keparahan")),
      dukungAduanId: teks(formData.get("dukungAduanId")) || null,
      dariAi: formData.get("dariAi") === "true",
    },
    { analisis: analisisFotoLaporan, simpanFoto: simpanFotoLaporan, hapusFoto: hapusFotoLaporan },
  );
  if (hasil.ok && hasil.aduanKode) revalidateTag("aduan-publik", "max");
  return hasil;
}
