"use server";

import { revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z, type ZodType } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/server/auth";
import { type HasilAksi, jalankanAksi } from "@/server/aksi";
import { aturAktifPetugas, tambahPetugasOpd, ubahPetugas } from "@/server/dal/akun-dinas";
import { tindaklanjutiKendala } from "@/server/dal/kendala";
import {
  bacaPrefNotifOperator,
  simpanPrefNotifOperator,
  tandaiDibacaOperator,
  tandaiSemuaDibacaOperator,
  type KategoriNotifOpd,
  type PrefNotifOperator,
} from "@/server/dal/opd-tampilan";
import { ajukanPerpanjangan } from "@/server/dal/perpanjangan";
import { gantiPetugas, kembalikanDisposisi, terimaDanTugaskan } from "@/server/dal/opd-tugas";
import {
  skemaAjukanPerpanjangan,
  skemaAturAktifPetugas,
  skemaGantiPetugas,
  skemaKembalikan,
  skemaTindaklanjutiKendala,
  skemaTambahPetugas,
  skemaTerimaTugaskan,
  skemaUbahPetugas,
  PESAN_NOTIF_TIDAK_ADA,
  skemaIdNotifikasi,
  skemaTandaiSemuaNotifikasi,
} from "@/server/skema-aksi";

type HasilDal = { ok: true } | { ok: false; pesan: string };

async function jalankan<T>(
  skema: ZodType<T>,
  input: unknown,
  fn: (sesi: Awaited<ReturnType<typeof requireRole>>, v: T) => Promise<HasilDal>,
): Promise<HasilAksi> {
  const sesi = await requireRole("operator");
  const p = skema.safeParse(input);
  if (!p.success) return { ok: false, pesan: p.error.issues[0].message };
  const h = await jalankanAksi(() => fn(sesi, p.data));
  if (!h.ok) return h;
  if (!h.data.ok) return h.data;
  revalidateTag("aduan-publik", "max");
  return { ok: true };
}

export async function terimaTugaskan(input: { aduanId: string; petugasId: string }): Promise<HasilAksi> {
  return jalankan(skemaTerimaTugaskan, input, (s, v) => terimaDanTugaskan(s, v.aduanId, v.petugasId));
}

export async function kembalikan(input: {
  aduanId: string;
  alasan: string;
  saranOpdId?: string;
}): Promise<HasilAksi> {
  return jalankan(skemaKembalikan, input, (s, v) =>
    kembalikanDisposisi(s, v.aduanId, { alasan: v.alasan, saranOpdId: v.saranOpdId }),
  );
}

export async function gantiPetugasAksi(input: { aduanId: string; petugasId: string }): Promise<HasilAksi> {
  return jalankan(skemaGantiPetugas, input, (s, v) => gantiPetugas(s, v.aduanId, v.petugasId));
}

export async function tambahPetugas(input: {
  nama: string;
  email: string;
  password: string;
  kecamatanId?: string | null;
}): Promise<HasilAksi<{ userId: string }>> {
  const sesi = await requireRole("operator");
  const p = skemaTambahPetugas.safeParse(input);
  if (!p.success) return { ok: false, pesan: p.error.issues[0].message };
  return tambahPetugasOpd(sesi, p.data);
}

export async function ubahPetugasAksi(input: {
  petugasId: string;
  nama?: string;
  kecamatanId?: string | null;
}): Promise<HasilAksi> {
  const sesi = await requireRole("operator");
  const p = skemaUbahPetugas.safeParse(input);
  if (!p.success) return { ok: false, pesan: p.error.issues[0].message };
  const { petugasId, ...ubah } = p.data;
  const h = await jalankanAksi(() => ubahPetugas(sesi, petugasId, ubah));
  return h.ok ? h.data : h;
}

export async function aturAktifPetugasAksi(input: { petugasId: string; aktif: boolean }): Promise<HasilAksi> {
  const sesi = await requireRole("operator", "admin");
  const p = skemaAturAktifPetugas.safeParse(input);
  if (!p.success) return { ok: false, pesan: p.error.issues[0].message };
  const h = await jalankanAksi(() => aturAktifPetugas(sesi, p.data.petugasId, p.data.aktif));
  return h.ok ? h.data : h;
}

export async function ajukanPerpanjanganAksi(input: {
  aduanId: string;
  tambahanHari: number;
  alasan: string;
}): Promise<HasilAksi> {
  const sesi = await requireRole("operator");
  const p = skemaAjukanPerpanjangan.safeParse(input);
  if (!p.success) return { ok: false, pesan: p.error.issues[0].message };
  const h = await jalankanAksi(() =>
    ajukanPerpanjangan(sesi, p.data.aduanId, { tambahanHari: p.data.tambahanHari, alasan: p.data.alasan }),
  );
  if (!h.ok) return h;
  if (!h.data.ok) return h.data;
  // Pengajuan belum mengubah target selesai; data publik baru berubah (dan di-revalidate) saat admin menyetujui.
  return { ok: true };
}

/** Tandai kendala petugas sudah ditindaklanjuti (operator OPD aduan itu). Status aduan tidak berubah, jadi tanpa `revalidateTag`. */
export async function tindaklanjutiKendalaAksi(input: { kendalaId: string }): Promise<HasilAksi> {
  const sesi = await requireRole("operator");
  const p = skemaTindaklanjutiKendala.safeParse(input);
  if (!p.success) return { ok: false, pesan: p.error.issues[0].message };
  const h = await jalankanAksi(() => tindaklanjutiKendala(sesi, p.data.kendalaId));
  if (!h.ok) return h;
  return h.data;
}

/** Tandai semua (atau satu kategori) notifikasi milik operator sebagai dibaca. */
export async function tandaiSemuaDibacaOpdAksi(
  input: { kategori?: KategoriNotifOpd } = {},
): Promise<HasilAksi<{ data: { jumlah: number } }>> {
  const sesi = await requireRole("operator");
  const p = skemaTandaiSemuaNotifikasi("operator").safeParse(input);
  if (!p.success) return { ok: false, pesan: "Kategori notifikasi tidak valid." };
  return jalankanAksi(async () => ({ jumlah: await tandaiSemuaDibacaOperator(sesi, p.data.kategori as KategoriNotifOpd | undefined) }));
}

/** Tandai satu notifikasi milik operator dibaca. Id milik orang lain / tidak ada → pesan generik, tanpa perubahan. */
export async function tandaiDibacaOpdAksi(input: { id: string }): Promise<HasilAksi> {
  const sesi = await requireRole("operator");
  const p = skemaIdNotifikasi.safeParse(input);
  if (!p.success) return { ok: false, pesan: PESAN_NOTIF_TIDAK_ADA };
  const h = await jalankanAksi(() => tandaiDibacaOperator(sesi, p.data.id));
  if (!h.ok) return h;
  return h.data ? { ok: true } : { ok: false, pesan: PESAN_NOTIF_TIDAK_ADA };
}

const skemaPrefNotifOpd = z.object({
  tugasBaru: z.boolean(),
  fotoUlang: z.boolean(),
  hasilCek: z.boolean(),
  batasWaktu: z.boolean(),
  kendalaPetugas: z.boolean(),
});

/** Simpan preferensi notifikasi operator ke profilnya. */
export async function simpanPrefNotifOpdAksi(input: PrefNotifOperator): Promise<HasilAksi> {
  const sesi = await requireRole("operator");
  const p = skemaPrefNotifOpd.safeParse(input);
  if (!p.success) return { ok: false, pesan: "Preferensi notifikasi tidak valid." };
  const h = await jalankanAksi(() => simpanPrefNotifOperator(sesi, p.data));
  return h.ok ? { ok: true } : h;
}
void bacaPrefNotifOperator;

/** Ubah kata sandi akun operator saat ini. */
export async function ubahKataSandiOpdAksi(input: { lama: string; baru: string }): Promise<HasilAksi> {
  const sesi = await requireRole("operator");
  const p = z
    .object({ lama: z.string().min(1, "Isi kata sandi saat ini"), baru: z.string().min(8, "Kata sandi baru minimal 8 karakter").max(72) })
    .refine((v) => v.lama !== v.baru, { message: "Kata sandi baru harus berbeda" })
    .safeParse(input);
  if (!p.success) return { ok: false, pesan: p.error.issues[0].message };
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const email = data.user?.email;
  if (!email || data.user?.id !== sesi.id) return { ok: false, pesan: "Sesi tidak valid, silakan masuk ulang." };
  const cek = await supabase.auth.signInWithPassword({ email, password: p.data.lama });
  if (cek.error) return { ok: false, pesan: "Kata sandi saat ini salah." };
  const { error } = await supabase.auth.updateUser({ password: p.data.baru });
  if (error) return { ok: false, pesan: "Gagal mengubah kata sandi. Coba lagi." };
  return { ok: true };
}

/** Keluar dari semua perangkat untuk akun operator. */
export async function keluarSemuaOpdAksi(): Promise<void> {
  await requireRole("operator");
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "global" });
  redirect("/masuk");
}
