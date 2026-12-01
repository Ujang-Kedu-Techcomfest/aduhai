"use server";

import { revalidateTag } from "next/cache";
import type { ZodType } from "zod";
import { requireRole } from "@/server/auth";
import { type HasilAksi, jalankanAksi } from "@/server/aksi";
import { aturAktifPetugas, tambahPetugasOpd, ubahPetugas } from "@/server/dal/akun-dinas";
import { tindaklanjutiKendala } from "@/server/dal/kendala";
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
