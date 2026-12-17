"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { KODE_KATEGORI } from "@/domain/kategori";
import { ALASAN_TOLAK_BAWAAN, analisisFotoLaporan } from "@/server/ai/analisis-laporan";
import { bandingkanFotoLaporan } from "@/server/ai/bandingkan-foto";
import { requireRole } from "@/server/auth";
import { ambilKuotaAi, denganKuotaAi, PESAN_KUOTA_AI } from "@/server/kuota-ai";
import { hapusFotoLaporan, simpanFotoLaporan, unduhFotoLaporan, urlFotoLaporan, validasiFoto } from "@/server/foto";
import { type HasilCekDuplikat, prosesCekDuplikat } from "@/server/lapor/cek-duplikat";
import { prosesKirimLaporan, type HasilKirimLaporan } from "@/server/lapor/kirim";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { kategori } from "@/db/schema";
import { cocokkanJenisKerusakan, pisahJenisKerusakan } from "@/lib/jenis-kerusakan";

export type HasilAnalisisFoto =
  | {
      ok: true;
      ai: { kategoriKode: (typeof KODE_KATEGORI)[number]; jenisKerusakan: string; keparahan: 1 | 2 | 3 | 4 | 5; deskripsi: string } | null;
      pesanAi: string | null;
    }
  | { ok: false; pesan: string };

const teks = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");
const angka = (v: FormDataEntryValue | null) => (typeof v === "string" && v.trim() !== "" ? Number(v) : Number.NaN);

/** Jenis kerusakan resmi per kode kategori aktif (`kategori.deskripsi`, diatur admin). */
async function bacaDaftarJenis(): Promise<Record<string, string[]>> {
  const baris = await db
    .select({ kode: kategori.kode, deskripsi: kategori.deskripsi })
    .from(kategori)
    .where(eq(kategori.aktif, true))
    .catch(() => []);
  return Object.fromEntries(baris.map((b) => [b.kode, pisahJenisKerusakan(b.deskripsi)]));
}

const PESAN_AI_MATI = "Analisis otomatis sedang tidak tersedia. Silakan isi data laporan secara manual.";

/** Pengaturan › Laporan warga untuk form lapor: boleh unggah dari galeri atau wajib kamera. */
export async function aturanLaporWarga(): Promise<{ izinGaleri: boolean }> {
  await requireRole("warga");
  return { izinGaleri: (await bacaPengaturan()).izinGaleriWarga };
}

/** Analisis foto untuk mengisi form. Foto tidak disimpan di langkah ini. */
export async function analisisFoto(formData: FormData): Promise<HasilAnalisisFoto> {
  const sesi = await requireRole("warga");
  const f = formData.get("foto");
  const v = await validasiFoto(f instanceof File ? f : null);
  if (!v.ok) return { ok: false, pesan: v.pesan };
  // Kuota Gemini free tier per akun per hari: habis → isi manual.
  if (!(await ambilKuotaAi(sesi.id))) return { ok: true, ai: null, pesanAi: PESAN_KUOTA_AI };
  const daftarJenis = await bacaDaftarJenis();
  const a = await analisisFotoLaporan(v.foto, { daftarJenis });
  if (a.status === "tidak_tersedia") return { ok: true, ai: null, pesanAi: PESAN_AI_MATI };
  if (!a.hasil.relevan && (await bacaPengaturan()).tolakOtomatisTidakRelevan)
    return { ok: false, pesan: a.hasil.alasanTolak ?? ALASAN_TOLAK_BAWAAN };
  const { kategoriKode, keparahan, deskripsi } = a.hasil;
  // Pengaman: tetap petakan ke pilihan resmi kategori itu walau AI menulis frasa sendiri.
  const jenisKerusakan = cocokkanJenisKerusakan(a.hasil.jenisKerusakan, daftarJenis[kategoriKode] ?? []) ?? a.hasil.jenisKerusakan;
  return { ok: true, ai: { kategoriKode, jenisKerusakan, keparahan, deskripsi }, pesanAi: null };
}

/**
 * Aduan serupa (sekategori, dalam radius) untuk ditawarkan "Saya juga mengalami", dengan
 * penilaian AI atas foto warga. Menggantikan `cekDuplikat({ lat, lng })`.
 */
export async function cekDuplikat(formData: FormData): Promise<HasilCekDuplikat> {
  const sesi = await requireRole("warga");
  const foto = formData.get("foto");
  return prosesCekDuplikat(
    sesi,
    {
      foto: foto instanceof File ? foto : null,
      lat: angka(formData.get("lat")),
      lng: angka(formData.get("lng")),
      kategoriKode: teks(formData.get("kategoriKode")),
    },
    { bandingkan: denganKuotaAi(sesi.id, bandingkanFotoLaporan), unduhFoto: unduhFotoLaporan, urlFoto: urlFotoLaporan },
  );
}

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
      // Dicocokkan ke daftar resmi kategori itu agar tidak ada teks bebas yang tersimpan.
      jenisKerusakan: cocokkanJenisKerusakan(
        teks(formData.get("jenisKerusakan")),
        (await bacaDaftarJenis())[teks(formData.get("kategoriKode"))] ?? [],
      ),
      dukungAduanId: teks(formData.get("dukungAduanId")) || null,
      dariAi: formData.get("dariAi") === "true",
    },
    { analisis: denganKuotaAi(sesi.id, analisisFotoLaporan), simpanFoto: simpanFotoLaporan, hapusFoto: hapusFotoLaporan },
  );
  // Setiap laporan sukses mengubah total laporan statistik publik dan daftar laporan warga.
  if (hasil.ok) {
    revalidateTag("aduan-publik", "max");
    revalidatePath("/warga/laporanku");
    revalidatePath("/warga");
    revalidatePath("/warga/semua-laporan");
  }
  return hasil;
}
