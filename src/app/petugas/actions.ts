"use server";

import { revalidateTag } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { adalahPerangkatMobile } from "@/lib/perangkat";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/server/auth";
import { type HasilAksi, jalankanAksi } from "@/server/aksi";
import { mulaiKerjakan } from "@/server/dal/petugas";
import { ringkasShellPetugas, type ShellPetugasData } from "@/server/dal/petugas-tampilan";
import { bandingkanBukti } from "@/server/ai/bandingkan-bukti";
import { type HasilCekAwal, type HasilKirimBukti, cekAwalBukti, prosesKirimBukti } from "@/server/bukti/kirim";
import { prosesLaporkanKendala } from "@/server/kendala/lapor";
import { hapusFoto, simpanFoto, unduhFoto } from "@/server/foto";
import {
  PESAN_NOTIF_TIDAK_ADA,
  skemaCekAwalBukti,
  skemaIdNotifikasi,
  skemaListNotifikasi,
  skemaMulaiKerjakan,
  skemaPrefNotifPetugas,
  skemaTandaiSemuaNotifikasi,
} from "@/server/skema-aksi";
import {
  type DaftarNotifPetugas,
  type KategoriNotifPetugas,
  type PrefNotifPetugas,
  bacaPrefNotifPetugas,
  muatNotifikasiPetugas,
  simpanPrefNotifPetugas,
  tandaiDibacaPetugas,
  tandaiSemuaDibacaPetugas,
} from "@/server/dal/notifikasi-petugas";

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

// ── Notifikasi petugas (halaman /petugas/notifikasi belum ada; aksi siap dipakai frontend) ──

/** Satu halaman notifikasi petugas (paginasi di SQL) + jumlah belum dibaca untuk badge. */
export async function muatNotifikasiPetugasAksi(input: {
  tab?: "semua" | "belum_dibaca";
  kategori?: KategoriNotifPetugas;
  halaman?: number;
  ukuran?: number;
}): Promise<HasilAksi<{ data: DaftarNotifPetugas }>> {
  const sesi = await requireRole("petugas");
  const p = skemaListNotifikasi.safeParse(input);
  if (!p.success) return { ok: false, pesan: "Permintaan notifikasi tidak valid." };
  return jalankanAksi(() => muatNotifikasiPetugas(sesi, p.data));
}

/** Tandai satu notifikasi petugas dibaca. Id milik orang lain / tidak ada → pesan generik, tanpa perubahan. */
export async function tandaiDibacaPetugasAksi(input: { id: string }): Promise<HasilAksi> {
  const sesi = await requireRole("petugas");
  const p = skemaIdNotifikasi.safeParse(input);
  if (!p.success) return { ok: false, pesan: PESAN_NOTIF_TIDAK_ADA };
  const h = await jalankanAksi(() => tandaiDibacaPetugas(sesi, p.data.id));
  if (!h.ok) return h;
  return h.data ? { ok: true } : { ok: false, pesan: PESAN_NOTIF_TIDAK_ADA };
}

/** Tandai semua (atau satu kategori) notifikasi petugas dibaca. */
export async function tandaiSemuaDibacaPetugasAksi(input: { kategori?: KategoriNotifPetugas }): Promise<HasilAksi<{ data: { jumlah: number } }>> {
  const sesi = await requireRole("petugas");
  const p = skemaTandaiSemuaNotifikasi("petugas").safeParse(input);
  if (!p.success) return { ok: false, pesan: "Kategori notifikasi tidak valid." };
  return jalankanAksi(async () => ({ jumlah: await tandaiSemuaDibacaPetugas(sesi, p.data.kategori as KategoriNotifPetugas | undefined) }));
}

/** Preferensi notifikasi petugas (tugas baru dan foto ulang wajib, selalu `true`). */
export async function bacaPrefNotifPetugasAksi(): Promise<HasilAksi<{ data: PrefNotifPetugas }>> {
  const sesi = await requireRole("petugas");
  return jalankanAksi(() => bacaPrefNotifPetugas(sesi));
}

export async function simpanPrefNotifPetugasAksi(input: PrefNotifPetugas): Promise<HasilAksi> {
  const sesi = await requireRole("petugas");
  const p = skemaPrefNotifPetugas.safeParse(input);
  if (!p.success) return { ok: false, pesan: "Preferensi notifikasi tidak valid." };
  const h = await jalankanAksi(() => simpanPrefNotifPetugas(sesi, p.data));
  return h.ok ? { ok: true } : h;
}

/** Muat ulang angka badge menu & lonceng untuk langganan Realtime di Shell Petugas. */
export async function bacaRingkasShellPetugasAksi(): Promise<HasilAksi<{ data: ShellPetugasData }>> {
  const sesi = await requireRole("petugas");
  return jalankanAksi(() => ringkasShellPetugas(sesi));
}

/** Keluarkan sesi di perangkat lain (HP ini tetap masuk — sesuai M18 Profil & Notifikasi). */
export async function keluarPerangkatLainPetugasAksi(): Promise<HasilAksi> {
  await requireRole("petugas");
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut({ scope: "others" });
  if (error) return { ok: false, pesan: "Gagal mengeluarkan perangkat lain. Coba lagi." };
  return { ok: true };
}

/** Keluar dari semua perangkat (sesuai D09 Profil). */
export async function keluarSemuaPetugasAksi(): Promise<void> {
  await requireRole("petugas");
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "global" });
  redirect("/masuk");
}
