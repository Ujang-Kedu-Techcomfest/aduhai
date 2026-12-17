"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { and, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { aduan } from "@/db/schema";
import { analisisFotoLaporan } from "@/server/ai/analisis-laporan";
import { requireRole } from "@/server/auth";
import { denganKuotaAi } from "@/server/kuota-ai";
import { hapusFotoLaporan, simpanFotoLaporan } from "@/server/foto";
import { prosesKirimLaporan, type HasilKirimLaporan } from "@/server/lapor/kirim";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const teks = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");
const angka = (v: FormDataEntryValue | null) =>
  typeof v === "string" && v.trim() !== "" ? Number(v) : Number.NaN;

/**
 * Dukung aduan ("Saya juga mengalami") dari halaman detail aduan warga.
 * Menyimpan foto bukti warga ke storage dan menautkannya ke aduan via `prosesKirimLaporan`.
 */
export async function dukungAduanWargaAksi(
  formData: FormData,
): Promise<HasilKirimLaporan> {
  const sesi = await requireRole("warga");
  let aduanId = teks(formData.get("aduanId")).trim();
  const kode = teks(formData.get("kode")).trim().toUpperCase();

  if (!UUID_REGEX.test(aduanId)) {
    if (!kode) {
      return { ok: false, pesan: "Kode aduan tidak valid." };
    }
    const [baris] = await db
      .select({ id: aduan.id })
      .from(aduan)
      .where(and(eq(aduan.kode, kode), ne(aduan.status, "ditolak")))
      .limit(1);
    if (!baris) {
      return { ok: false, pesan: "Aduan tidak ditemukan atau sudah ditutup." };
    }
    aduanId = baris.id;
  }

  const foto = formData.get("foto");
  const hasil = await prosesKirimLaporan(
    sesi,
    {
      foto: foto instanceof File ? foto : null,
      lat: angka(formData.get("lat")),
      lng: angka(formData.get("lng")),
      alamat: teks(formData.get("alamat")),
      deskripsi: teks(formData.get("deskripsi")),
      kategoriKode: "jalan_jembatan",
      keparahan: 3,
      dukungAduanId: aduanId,
      dariAi: false,
    },
    {
      analisis: denganKuotaAi(sesi.id, analisisFotoLaporan),
      simpanFoto: simpanFotoLaporan,
      hapusFoto: hapusFotoLaporan,
    },
  );

  if (hasil.ok) {
    revalidateTag("aduan-publik", "max");
    revalidatePath("/warga/laporanku");
    revalidatePath(`/warga/aduan/${encodeURIComponent(kode || aduanId)}`);
  }

  return hasil;
}
