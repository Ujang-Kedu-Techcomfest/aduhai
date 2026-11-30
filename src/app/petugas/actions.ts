"use server";

import { revalidateTag } from "next/cache";
import { headers } from "next/headers";
import { adalahPerangkatMobile } from "@/lib/perangkat";
import { requireRole } from "@/server/auth";
import { type HasilAksi, jalankanAksi } from "@/server/aksi";
import { mulaiKerjakan } from "@/server/dal/petugas";
import { bandingkanBukti } from "@/server/ai/bandingkan-bukti";
import { type HasilCekAwal, type HasilKirimBukti, cekAwalBukti, prosesKirimBukti } from "@/server/bukti/kirim";
import { prosesLaporkanKendala } from "@/server/kendala/lapor";
import { hapusFoto, simpanFoto, unduhFoto } from "@/server/foto";
import { skemaCekAwalBukti, skemaMulaiKerjakan } from "@/server/skema-aksi";

/** Catat mulai kerja. Tidak mengubah field publik, jadi tanpa `revalidateTag`. */
export async function mulaiKerjakanAksi(input: { aduanId: string }): Promise<HasilAksi> {
  const sesi = await requireRole("petugas");
  const p = skemaMulaiKerjakan.safeParse(input);
  if (!p.success) return { ok: false, pesan: p.error.issues[0].message };
  const h = await jalankanAksi(() => mulaiKerjakan(sesi, p.data.aduanId));
  if (!h.ok) return h;
  return h.data;
}

function angka(v: FormDataEntryValue | null): number {
  return typeof v === "string" && v.trim() !== "" ? Number(v) : Number.NaN;
}

/** Cek awal bukti di HP. Tidak menyimpan apa pun, jadi tanpa `revalidateTag`. */
export async function cekAwalBuktiAksi(formData: FormData): Promise<HasilCekAwal> {
  const sesi = await requireRole("petugas");
  const p = skemaCekAwalBukti.safeParse({
    aduanId: formData.get("aduanId"),
    lat: angka(formData.get("lat")),
    lng: angka(formData.get("lng")),
    akurasiM: angka(formData.get("akurasiM")),
  });
  if (!p.success) return { ok: false, pesan: p.error.issues[0].message };
  const foto = formData.get("foto");
  const mobile = adalahPerangkatMobile(await headers());
  const h = await jalankanAksi(() =>
    cekAwalBukti(sesi, { ...p.data, foto: foto instanceof File ? foto : null, mobile }),
  );
  if (!h.ok) return h;
  return h.data;
}

/**
 * Kirim bukti perbaikan (foto kamera HP). Validasi field ada di inti (`prosesKirimBukti`) agar
 * anti-spam diperiksa lebih dulu. Setiap kiriman sukses mengubah status aduan (paling tidak ke
 * `menunggu_cek_bukti`, yang tampil di data publik), jadi `revalidateTag("aduan-publik")`.
 */
export async function kirimBuktiAksi(formData: FormData): Promise<HasilKirimBukti> {
  const sesi = await requireRole("petugas");
  const foto = formData.get("foto");
  const catatan = formData.get("catatan");
  const mobile = adalahPerangkatMobile(await headers());
  const h = await jalankanAksi(() =>
    prosesKirimBukti(
      sesi,
      {
        aduanId: String(formData.get("aduanId") ?? ""),
        foto: foto instanceof File ? foto : null,
        lat: angka(formData.get("lat")),
        lng: angka(formData.get("lng")),
        akurasiM: angka(formData.get("akurasiM")),
        catatan: typeof catatan === "string" ? catatan : undefined,
        mobile,
      },
      {
        bandingkan: (sebelum, sesudah) => bandingkanBukti(sebelum, sesudah),
        simpanFoto: (f) => simpanFoto("bukti", f),
        hapusFoto: (path) => hapusFoto("bukti", path),
        unduhFotoSebelum: (path) => unduhFoto("laporan", path),
      },
    ),
  );
  if (!h.ok) return h;
  if (h.data.ok) revalidateTag("aduan-publik", "max");
  return h.data;
}

/**
 * Laporkan kendala ke operator (foto kondisi opsional, hanya dari HP). Tidak mengubah status aduan,
 * jadi tanpa `revalidateTag`. Field: `aduanId`, `alasan`, `catatan`, `usulanHari?`, `foto?`.
 */
export async function laporkanKendalaAksi(formData: FormData): Promise<HasilAksi> {
  const sesi = await requireRole("petugas");
  const foto = formData.get("foto");
  const catatan = formData.get("catatan");
  const mobile = adalahPerangkatMobile(await headers());
  const h = await jalankanAksi(() =>
    prosesLaporkanKendala(
      sesi,
      {
        aduanId: String(formData.get("aduanId") ?? ""),
        alasan: String(formData.get("alasan") ?? ""),
        catatan: typeof catatan === "string" ? catatan : "",
        usulanHari: formData.get("usulanHari") ?? undefined,
        foto: foto instanceof File && foto.size > 0 ? foto : null,
        mobile,
      },
      { simpanFoto: (f) => simpanFoto("bukti", f), hapusFoto: (path) => hapusFoto("bukti", path) },
    ),
  );
  if (!h.ok) return h;
  if (!h.data.ok) return h.data;
  return { ok: true };
}
