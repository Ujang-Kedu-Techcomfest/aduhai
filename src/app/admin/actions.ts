"use server";

import { revalidateTag } from "next/cache";
import { z, type ZodType } from "zod";
import {
  aturAktifAkunDinas,
  aturTangguhWarga,
  hapusLokasiPenting,
  simpanPengaturan,
  tambahLokasiPenting,
  ubahKategoriAdmin,
  type JenisLokasi,
  type PengaturanLengkap,
} from "@/server/dal/admin-kelola";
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

// ── Administrasi: akun dinas, warga, pengaturan (tidak memengaruhi data publik) ──

async function jalankanAdmin<T>(
  skema: ZodType<T>,
  input: unknown,
  fn: (sesi: Awaited<ReturnType<typeof requireRole>>, v: T) => Promise<HasilDal>,
): Promise<HasilAksi> {
  const sesi = await requireRole("admin");
  const p = skema.safeParse(input);
  if (!p.success) return { ok: false, pesan: p.error.issues[0].message };
  const h = await jalankanAksi(() => fn(sesi, p.data));
  if (!h.ok) return h;
  return h.data;
}

const uuidSah = z.string().uuid("Data tidak valid.");
const alasanWajib = z.string().trim().min(10, "Alasan 10–300 karakter.").max(300, "Alasan 10–300 karakter.");

export async function aturAktifAkunAksi(input: { akunId: string; aktif: boolean }): Promise<HasilAksi> {
  return jalankanAdmin(z.object({ akunId: uuidSah, aktif: z.boolean() }), input, (s, v) =>
    aturAktifAkunDinas(s, v.akunId, v.aktif),
  );
}

export async function aturTangguhWargaAksi(input: { wargaId: string; aktif: boolean; alasan: string }): Promise<HasilAksi> {
  return jalankanAdmin(z.object({ wargaId: uuidSah, aktif: z.boolean(), alasan: alasanWajib }), input, (s, v) =>
    aturTangguhWarga(s, v.wargaId, v.aktif, v.alasan),
  );
}

const persen = z.number().int().min(0, "Bobot 0–100.").max(100, "Bobot 0–100.");
const skemaPengaturan = z
  .object({
    bobotKeparahan: persen,
    bobotLokasiPenting: persen,
    bobotPelapor: persen,
    bobotUmur: persen,
    ambangKeyakinanAi: z.number().min(0.5, "Ambang AI 50–95%.").max(0.95, "Ambang AI 50–95%."),
    radiusDuplikatM: z.number().int().min(5, "Radius laporan serupa 5–200 m.").max(200, "Radius laporan serupa 5–200 m."),
    radiusBuktiM: z.number().int().min(10, "Radius bukti 10–200 m.").max(200, "Radius bukti 10–200 m."),
    radiusVerifikasiWargaM: z.number().int().min(50, "Radius warga 50–5000 m.").max(5000, "Radius warga 50–5000 m."),
    masaTanggapanHari: z.number().int().min(3, "Masa tanggapan 3–60 hari.").max(60, "Masa tanggapan 3–60 hari."),
    ambangBelumBeres: z.number().int().min(1, "Ambang 1–10 warga.").max(10, "Ambang 1–10 warga."),
    akurasiGpsMaksM: z.number().int().min(10, "Akurasi GPS 10–200 m.").max(200, "Akurasi GPS 10–200 m."),
    batasFotoUlangHari: z.number().int().min(1, "Batas foto ulang 1–14 hari.").max(14, "Batas foto ulang 1–14 hari."),
  })
  .partial();

export async function simpanPengaturanAksi(input: Partial<PengaturanLengkap>): Promise<HasilAksi> {
  return jalankanAdmin(skemaPengaturan, input, (s, v) => simpanPengaturan(s, v));
}

export async function ubahKategoriAksi(input: { id: string; batasWaktuHari?: number; aktif?: boolean }): Promise<HasilAksi> {
  return jalankanAdmin(
    z.object({
      id: uuidSah,
      batasWaktuHari: z.number().int().min(1, "Batas waktu 1–90 hari.").max(90, "Batas waktu 1–90 hari.").optional(),
      aktif: z.boolean().optional(),
    }),
    input,
    (s, { id, ...ubah }) => ubahKategoriAdmin(s, id, ubah),
  );
}

export async function tambahLokasiAksi(input: {
  nama: string;
  jenis: JenisLokasi;
  lat: number;
  lng: number;
  radiusM: number;
}): Promise<HasilAksi> {
  return jalankanAdmin(
    z.object({
      nama: z.string().trim().min(3, "Nama lokasi 3–120 karakter.").max(120, "Nama lokasi 3–120 karakter."),
      jenis: z.enum(["sekolah", "rumah_sakit", "jalan_utama", "lainnya"], { message: "Jenis lokasi tidak valid." }),
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
      radiusM: z.number().int().min(10, "Radius 10–1000 m.").max(1000, "Radius 10–1000 m."),
    }),
    input,
    (s, v) => tambahLokasiPenting(s, v),
  );
}

export async function hapusLokasiAksi(input: { id: string }): Promise<HasilAksi> {
  return jalankanAdmin(z.object({ id: uuidSah }), input, (s, v) => hapusLokasiPenting(s, v.id));
}
