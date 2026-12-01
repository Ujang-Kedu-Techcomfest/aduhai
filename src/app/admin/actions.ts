"use server";

import { revalidateTag } from "next/cache";
import type { ZodType } from "zod";
import { requireRole } from "@/server/auth";
import { type HasilAksi, jalankanAksi } from "@/server/aksi";
import {
  disposisikanAduan,
  koreksiAduan,
  tolakAduan,
} from "@/server/dal/admin-aduan";
import { aturAktifOpd, buatOpd, tambahOperatorOpd, ubahOpd } from "@/server/dal/opd";
import { type DashboardAdmin, getDashboardAdmin } from "@/server/dal/dashboard-admin";
import { putuskanVerifikasiBukti } from "@/server/dal/verifikasi-bukti";
import { putuskanPerpanjangan } from "@/server/dal/perpanjangan";
import { abaikanKandidatDuplikat, gabungkanAduan } from "@/server/dal/duplikat";
import {
  skemaAbaikanDuplikat,
  skemaDisposisi,
  skemaGabung,
  skemaKoreksi,
  skemaAturAktifOpd,
  skemaPeriodeDashboard,
  skemaPutuskanPerpanjangan,
  skemaPutuskanVerifikasiBukti,
  skemaTambahOperator,
  skemaTambahOpd,
  skemaTolak,
  skemaUbahOpd,
} from "@/server/skema-aksi";

type HasilDal = { ok: true } | { ok: false; pesan: string };

async function jalankan<T>(
  skema: ZodType<T>,
  input: unknown,
  fn: (sesi: Awaited<ReturnType<typeof requireRole>>, v: T) => Promise<HasilDal>,
): Promise<HasilAksi> {
  const sesi = await requireRole("admin");
  const p = skema.safeParse(input);
  if (!p.success) return { ok: false, pesan: p.error.issues[0].message };
  const h = await jalankanAksi(() => fn(sesi, p.data));
  if (!h.ok) return h;
  if (!h.data.ok) return h.data;
  revalidateTag("aduan-publik", "max");
  return { ok: true };
}

export async function disposisikan(input: {
  aduanId: string;
  opdId: string;
  targetSelesai?: string;
  catatan?: string;
}): Promise<HasilAksi> {
  return jalankan(skemaDisposisi, input, (s, v) =>
    disposisikanAduan(s, v.aduanId, { opdId: v.opdId, targetSelesai: v.targetSelesai, catatan: v.catatan }),
  );
}

export async function tolak(input: { aduanId: string; alasan: string }): Promise<HasilAksi> {
  return jalankan(skemaTolak, input, (s, v) => tolakAduan(s, v.aduanId, v.alasan));
}

export async function koreksi(input: {
  aduanId: string;
  kategoriKode?: string;
  keparahan?: number;
}): Promise<HasilAksi> {
  return jalankan(skemaKoreksi, input, (s, v) =>
    koreksiAduan(s, v.aduanId, { kategoriKode: v.kategoriKode, keparahan: v.keparahan as 1 | 2 | 3 | 4 | 5 | undefined }),
  );
}

export async function gabungkan(input: {
  sumberId: string;
  tujuanId: string;
  catatan?: string;
}): Promise<HasilAksi<{ kodeTujuan: string; jumlahLaporanDipindah: number }>> {
  const sesi = await requireRole("admin");
  const p = skemaGabung.safeParse(input);
  if (!p.success) return { ok: false, pesan: p.error.issues[0].message };
  const h = await jalankanAksi(() => gabungkanAduan(sesi, p.data.sumberId, p.data.tujuanId, p.data.catatan));
  if (!h.ok) return h;
  if (!h.data.ok) return h.data;
  revalidateTag("aduan-publik", "max");
  return { ok: true, kodeTujuan: h.data.kodeTujuan, jumlahLaporanDipindah: h.data.jumlahLaporanDipindah };
}

export async function abaikanDuplikat(input: { kandidatId: string }): Promise<HasilAksi> {
  return jalankan(skemaAbaikanDuplikat, input, (s, v) => abaikanKandidatDuplikat(s, v.kandidatId));
}

export async function putuskanPerpanjanganAksi(input: {
  perpanjanganId: string;
  setujui: boolean;
  catatan?: string;
}): Promise<HasilAksi> {
  const sesi = await requireRole("admin");
  const p = skemaPutuskanPerpanjangan.safeParse(input);
  if (!p.success) return { ok: false, pesan: p.error.issues[0].message };
  const h = await jalankanAksi(() =>
    putuskanPerpanjangan(sesi, p.data.perpanjanganId, { setujui: p.data.setujui, catatan: p.data.catatan }),
  );
  if (!h.ok) return h;
  // Persetujuan menggeser target selesai, jadi `lewatBatas` di papan transparansi ikut berubah.
  if (h.data.ok) revalidateTag("aduan-publik", "max");
  return h.data;
}

/** Keputusan admin atas bukti yang diragukan AI. Status aduan publik berubah, jadi tag publik direvalidasi. */
export async function putuskanVerifikasiBuktiAksi(input: {
  sengketaId: string;
  keputusan: "sahkan" | "foto_ulang";
  catatan: string;
}): Promise<HasilAksi> {
  return jalankan(skemaPutuskanVerifikasiBukti, input, (s, v) => putuskanVerifikasiBukti(s, v));
}

// Nama/singkatan OPD tampil di detail publik, dan papan transparansi memuat semua OPD aktif (termasuk yang baru).
// Jadi tambahOpd, ubahOpdAksi, dan aturAktifOpdAksi me-revalidate "aduan-publik"; tambahOperator tidak tampil publik.
export async function tambahOpd(input: {
  nama: string;
  singkatan: string;
  kategoriKode: string[];
  operator: { nama: string; email: string; password: string };
}): Promise<HasilAksi<{ opdId: string; operatorId: string }>> {
  const sesi = await requireRole("admin");
  const p = skemaTambahOpd.safeParse(input);
  if (!p.success) return { ok: false, pesan: p.error.issues[0].message };
  const h = await jalankanAksi(() => buatOpd(sesi, p.data));
  if (!h.ok) return h;
  if (h.data.ok) revalidateTag("aduan-publik", "max");
  return h.data;
}

export async function ubahOpdAksi(input: {
  opdId: string;
  nama?: string;
  singkatan?: string;
  kategoriKode?: string[];
}): Promise<HasilAksi> {
  const sesi = await requireRole("admin");
  const p = skemaUbahOpd.safeParse(input);
  if (!p.success) return { ok: false, pesan: p.error.issues[0].message };
  const { opdId, ...data } = p.data;
  const h = await jalankanAksi(() => ubahOpd(sesi, opdId, data));
  if (!h.ok) return h;
  if (h.data.ok) revalidateTag("aduan-publik", "max");
  return h.data;
}

export async function aturAktifOpdAksi(input: { opdId: string; aktif: boolean }): Promise<HasilAksi> {
  const sesi = await requireRole("admin");
  const p = skemaAturAktifOpd.safeParse(input);
  if (!p.success) return { ok: false, pesan: p.error.issues[0].message };
  const h = await jalankanAksi(() => aturAktifOpd(sesi, p.data.opdId, p.data.aktif));
  if (!h.ok) return h;
  if (h.data.ok) revalidateTag("aduan-publik", "max");
  return h.data;
}

export async function tambahOperator(input: {
  opdId: string;
  nama: string;
  email: string;
  password: string;
}): Promise<HasilAksi<{ userId: string }>> {
  const sesi = await requireRole("admin");
  const p = skemaTambahOperator.safeParse(input);
  if (!p.success) return { ok: false, pesan: p.error.issues[0].message };
  const { opdId, ...akun } = p.data;
  const h = await jalankanAksi(() => tambahOperatorOpd(sesi, opdId, akun));
  if (!h.ok) return h;
  return h.data;
}

/**
 * Data dashboard untuk satu periode (`{ hari }` atau `{ dari, sampai }`). Hanya membaca, jadi tanpa
 * revalidasi. Hasil hanya angka dan string (aman diserialisasi). Periode tidak sah → `{ ok: false, pesan }`.
 */
export async function muatDashboardAksi(periode: unknown): Promise<HasilAksi<{ data: DashboardAdmin }>> {
  const sesi = await requireRole("admin");
  const p = skemaPeriodeDashboard.safeParse(periode);
  if (!p.success) return { ok: false, pesan: p.error.issues[0].message };
  return jalankanAksi(() => getDashboardAdmin(sesi, p.data));
}
