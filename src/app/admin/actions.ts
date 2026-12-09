"use server";

import { revalidatePath, revalidateTag, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { z, type ZodType } from "zod";
import { fotoAduanAdmin } from "@/server/dal/admin-daftar";
import {
  aturAktifAkunDinas,
  aturTangguhWarga,
  hapusDataPribadiWarga,
  hapusLokasiPenting,
  simpanPengaturan,
  simpanPrefNotifikasi,
  tambahKategoriAdmin,
  tambahLokasiPenting,
  ubahKategoriAdmin,
  ubahLokasiPenting,
  type BagianPengaturan,
  type InputKategori,
  type InputLokasi,
  type PengaturanLengkap,
  type PrefNotifikasi,
} from "@/server/dal/admin-kelola";
import { requireRole } from "@/server/auth";
import { catatAktivitasMandiri } from "@/server/dal/log-aktivitas";
import { randomBytes } from "node:crypto";
import { createAdminClient, createClientTanpaSesi } from "@/lib/supabase/admin";
import { kirimUlangOtpDaftar, mulaiDaftarWarga, selesaikanDaftarWarga } from "@/server/daftar-warga";
import { ambangAiSah } from "@/domain/ambang-ai";
import { memengaruhiTampilanPublik } from "@/domain/pengaturan-publik";
import type { InputDataWarga } from "@/domain/data-warga";
import type { HasilDaftar } from "@/server/lapor/daftar";
import { type HasilAksi, jalankanAksi } from "@/server/aksi";
import {
  disposisikanAduan,
  ubahDisposisiAduan,
  koreksiAduan,
  tolakAduan,
} from "@/server/dal/admin-aduan";
import { aturAktifOpd, buatOpd, tambahOperatorOpd, ubahOpd } from "@/server/dal/opd";
import { type DashboardAdmin, getDashboardAdmin } from "@/server/dal/dashboard-admin";
import { putuskanVerifikasiBukti } from "@/server/dal/verifikasi-bukti";
import { putuskanPerpanjangan } from "@/server/dal/perpanjangan";
import { tandaiSemuaDibaca } from "@/server/dal/notifikasi-admin";
import { tandaiDibaca } from "@/server/dal/notifikasi";
import { abaikanKandidatDuplikat, gabungkanAduan } from "@/server/dal/duplikat";
import {
  skemaAbaikanDuplikat,
  skemaDisposisi,
  skemaUbahDisposisi,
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

export async function ubahDisposisi(input: {
  aduanId: string;
  opdId: string;
  targetSelesai?: string;
  alasan: string;
}): Promise<HasilAksi> {
  const h = await jalankan(skemaUbahDisposisi, input, (s, v) =>
    ubahDisposisiAduan(s, v.aduanId, { opdId: v.opdId, targetSelesai: v.targetSelesai, alasan: v.alasan }),
  );
  if (h.ok) revalidatePath(`/admin/aduan/${input.aduanId}`);
  return h;
}

export async function tolak(input: { aduanId: string; alasan: string }): Promise<HasilAksi> {
  return jalankan(skemaTolak, input, (s, v) => tolakAduan(s, v.aduanId, v.alasan));
}

export async function koreksi(input: {
  aduanId: string;
  kategoriKode?: string;
  keparahan?: number;
  jenisKerusakan?: string;
}): Promise<HasilAksi> {
  return jalankan(skemaKoreksi, input, (s, v) =>
    koreksiAduan(s, v.aduanId, {
      kategoriKode: v.kategoriKode,
      keparahan: v.keparahan as 1 | 2 | 3 | 4 | 5 | undefined,
      jenisKerusakan: v.jenisKerusakan,
    }),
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
  kantor?: { lat: number; lng: number; alamat?: string } | null;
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
  kantor?: { lat: number; lng: number; alamat?: string } | null;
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

/** Foto laporan utama untuk popup peta dashboard (dimuat saat popup dibuka agar dashboard tetap cepat). */
export async function fotoAduanAksi(aduanId: unknown): Promise<string | null> {
  const sesi = await requireRole("admin");
  const id = z.string().uuid().safeParse(aduanId);
  if (!id.success) return null;
  return fotoAduanAdmin(sesi, id.data).catch(() => null);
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

/** Hapus data pribadi warga (UU PDP) atas permintaan warga. Tak dapat dibatalkan. */
export async function hapusDataPribadiWargaAksi(input: { wargaId: string; alasan: string }): Promise<HasilAksi> {
  return jalankanAdmin(z.object({ wargaId: uuidSah, alasan: alasanWajib }), input, (s, v) =>
    hapusDataPribadiWarga(s, v.wargaId, v.alasan, {
      putuskanAuth: async (id) => {
        const { error } = await createAdminClient().auth.admin.updateUserById(id, {
          email: `dihapus-${id}@aduhai.invalid`,
          email_confirm: true,
          phone: "",
          password: `${randomBytes(24).toString("base64url")}a1`,
          user_metadata: {},
          ban_duration: "876000h",
        });
        if (error) throw error;
      },
    }),
  );
}

const bulat = (min: number, max: number, pesan: string) => z.number().int(pesan).min(min, pesan).max(max, pesan);
const persen = bulat(0, 100, "Bobot 0–100.");
const skemaPengaturan = z
  .object({
    bobotKeparahan: persen,
    bobotLokasiPenting: persen,
    bobotPelapor: persen,
    bobotUmur: persen,
    ambangKritis: bulat(2, 100, "Ambang Kritis 2–100."),
    ambangTinggi: bulat(2, 99, "Ambang Tinggi 2–99."),
    ambangSedang: bulat(1, 98, "Ambang Sedang 1–98."),
    maksPerpanjangan: bulat(0, 5, "Maksimal perpanjangan 0–5 kali."),
    maksTambahanHari: bulat(1, 30, "Tambahan waktu 1–30 hari."),
    jamBerhentiSaatCek: z.boolean(),
    pengingatHari: bulat(0, 7, "Pengingat 0–7 hari."),
    ambangKeyakinanAi: z.number().refine(ambangAiSah, "Ambang AI hanya Sedang, Tinggi, atau Sangat tinggi."),
    radiusDuplikatM: bulat(5, 200, "Radius laporan ganda 5–200 m."),
    radiusBuktiM: bulat(10, 200, "Radius bukti 10–200 m."),
    radiusVerifikasiWargaM: bulat(50, 5000, "Radius warga 50–5000 m."),
    masaTanggapanHari: bulat(3, 60, "Masa tanggapan 3–60 hari."),
    ambangBelumBeres: bulat(1, 10, "Ambang 1–10 warga."),
    akurasiGpsMaksM: bulat(10, 200, "Akurasi GPS 10–200 m."),
    batasFotoUlangHari: bulat(1, 14, "Batas foto ulang 1–14 hari."),
    izinGaleriWarga: z.boolean(),
    tolakOtomatisTidakRelevan: z.boolean(),
    notifPelaporSelesai: z.boolean(),
  })
  .partial();

const bagianPengaturan = z.enum(["prioritas", "kategori", "wilayah", "lokasi", "verifikasi", "notifikasi"]);

export async function simpanPengaturanAksi(input: {
  bagian: BagianPengaturan;
  ubah: Partial<PengaturanLengkap>;
  /** `versi` dari `bacaPengaturanLengkap`, dikirim balik oleh formulir (kontrol konkurensi optimistik). */
  versi: string;
}): Promise<HasilAksi> {
  return jalankanAdmin(
    z.object({ bagian: bagianPengaturan, ubah: skemaPengaturan, versi: z.string().min(1, "Muat ulang halaman.") }),
    input,
    async (s, v) => {
      const r = await simpanPengaturan(s, v.bagian, v.ubah, v.versi);
      if (!r.ok) return r;
      if (r.kunciBerubah.length > 0) {
        updateTag("pengaturan");
        // Ambang/bobot/jam berhenti mengubah tingkat, skor, dan hitungan lewat batas di halaman publik ter-cache.
        if (memengaruhiTampilanPublik(r.kunciBerubah)) revalidateTag("aduan-publik", "max");
      }
      return { ok: true };
    },
  );
}

const batasHari = bulat(1, 90, "Batas waktu 1–90 hari.");
const skemaKategori = z.object({
  nama: z.string().trim().min(3, "Nama kategori 3–60 karakter.").max(60, "Nama kategori 3–60 karakter."),
  deskripsi: z.string().trim().max(400, "Daftar jenis kerusakan terlalu panjang (maks. 400 karakter).").nullable(),
  batasWaktuHari: batasHari,
  opdId: uuidSah.nullable(),
});

/** Kategori tampil di halaman publik ter-cache (nama, batas waktu, aktif) dan dibaca bersama pengaturan. */
function segarkanKategori(r: HasilDal): HasilDal {
  if (r.ok) {
    updateTag("pengaturan");
    revalidateTag("aduan-publik", "max");
  }
  return r;
}

export async function tambahKategoriAksi(input: InputKategori): Promise<HasilAksi> {
  return jalankanAdmin(skemaKategori, input, (s, v) =>
    tambahKategoriAdmin(s, v).then(segarkanKategori),
  );
}

export async function ubahKategoriAksi(
  input: { id: string; aktif?: boolean } & Partial<InputKategori>,
): Promise<HasilAksi> {
  return jalankanAdmin(
    skemaKategori.partial().extend({ id: uuidSah, aktif: z.boolean().optional() }),
    input,
    (s, { id, ...ubah }) => ubahKategoriAdmin(s, id, ubah).then(segarkanKategori),
  );
}

/** Lokasi penting tampil di peta/skor publik (tambahan skor memengaruhi skor aduan): segarkan cache publik bila sukses. */
function segarkanLokasi(r: HasilDal): HasilDal {
  if (r.ok) revalidateTag("aduan-publik", "max");
  return r;
}

/** Validasi bentuk di server ada di DAL (`validasiDaftarLokasi`/`validasiLokasi`: batas Indonesia, radius, skor, duplikat, pesan per baris). */
const skemaDaftarLokasi = z.object({
  daftar: z.array(z.unknown(), { message: "Daftar lokasi tidak valid." }),
});

/** Satu lokasi (form) atau banyak (impor CSV, maks. 500 baris; `baris` opsional = nomor baris berkas untuk pesan galat). */
export async function tambahLokasiAksi(input: { daftar: (InputLokasi & { baris?: number })[] }): Promise<HasilAksi> {
  return jalankanAdmin(skemaDaftarLokasi, input, (s, v) =>
    tambahLokasiPenting(s, v.daftar as InputLokasi[]).then(segarkanLokasi),
  );
}

export async function ubahLokasiAksi(input: { id: string } & InputLokasi): Promise<HasilAksi> {
  return jalankanAdmin(z.object({ id: uuidSah }).passthrough(), input, (s, { id, ...v }) =>
    ubahLokasiPenting(s, id, v as InputLokasi).then(segarkanLokasi),
  );
}

export async function hapusLokasiAksi(input: { id: string }): Promise<HasilAksi> {
  return jalankanAdmin(z.object({ id: uuidSah }), input, (s, v) => hapusLokasiPenting(s, v.id).then(segarkanLokasi));
}

export async function simpanPrefNotifikasiAksi(input: PrefNotifikasi): Promise<HasilAksi> {
  const b = z.boolean();
  return jalankanAdmin(
    z.object({
      laporanBaru: b, laporanKritis: b, buktiDitinjau: b, perpanjangan: b, lewatBatas: b,
      ringkasanHarian: b, browser: b, email: b, whatsapp: b,
    }),
    input,
    (s, v) => simpanPrefNotifikasi(s, v),
  );
}

/**
 * 10b Daftarkan Warga, langkah 1: periksa data lalu kirim kode verifikasi ke email warga.
 * Kata sandi awal acak (tidak diketahui siapa pun); warga mengaturnya sendiri lewat "Lupa kata sandi".
 * Client tanpa sesi: pendaftaran ini tidak menimpa sesi admin.
 */
export async function periksaWargaAdminAksi(input: InputDataWarga): Promise<HasilDaftar> {
  await requireRole("admin");
  const sandi = `${randomBytes(18).toString("base64url")}a1`;
  return mulaiDaftarWarga(createClientTanpaSesi(), input, sandi, sandi);
}

/** 10b Daftarkan Warga: kirim ulang kode ke email warga. */
export async function kirimUlangOtpWargaAdminAksi(email: string): Promise<HasilDaftar> {
  await requireRole("admin");
  return kirimUlangOtpDaftar(createClientTanpaSesi(), email);
}

/** 10b Daftarkan Warga, langkah 2: cocokkan kode yang dibacakan warga, lalu buat profil warga. */
export async function daftarkanWargaAdminAksi(input: InputDataWarga & { otp: string }): Promise<HasilDaftar> {
  const sesi = await requireRole("admin");
  const { otp, ...data } = input;
  const hasil = await selesaikanDaftarWarga(createClientTanpaSesi(), data, otp);
  if (hasil.ok) {
    // Akun dibuat lewat Supabase Auth (bukan transaksi DB), jadi log ditulis setelah berhasil. Tanpa data warga.
    try {
      await catatAktivitasMandiri({ pelaku: sesi, tindakan: "daftarkan_warga", objek: { jenis: "warga" } });
    } catch (e) {
      console.error("[log] gagal mencatat pendaftaran warga oleh admin", e instanceof Error ? e.name : typeof e);
    }
  }
  return hasil;
}

/** Tandai semua (atau satu kategori) notifikasi milik admin dibaca. */
export async function tandaiSemuaDibacaAksi(input: { kategori?: string } = {}): Promise<HasilAksi> {
  return jalankanAdmin(skemaTandaiSemuaNotifikasi("admin"), input, async (s, v) => {
    const n = await tandaiSemuaDibaca(s, v.kategori);
    return { ok: true, jumlah: n };
  });
}

/** Tandai satu notifikasi milik admin dibaca. Id milik orang lain / tidak ada → pesan generik, tanpa perubahan. */
export async function tandaiDibacaAksi(input: { id: string }): Promise<HasilAksi> {
  // Id yang tidak sah diperlakukan sama dengan id milik orang lain: pesan generik (skema z.unknown agar pesan Zod tidak bocor).
  return jalankanAdmin(z.unknown(), input, async (s) => {
    const p = skemaIdNotifikasi.safeParse(input);
    if (!p.success) return { ok: false, pesan: PESAN_NOTIF_TIDAK_ADA };
    return (await tandaiDibaca(s, p.data.id)) ? { ok: true } : { ok: false, pesan: PESAN_NOTIF_TIDAK_ADA };
  });
}

export async function ubahKataSandiAksi(input: { lama: string; baru: string }): Promise<HasilAksi> {
  const sesi = await requireRole("admin");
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

/** Keluar dari semua perangkat (mencabut semua sesi), lalu kembali ke halaman masuk. */
export async function keluarSemuaAksi(): Promise<void> {
  await requireRole("admin");
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "global" });
  redirect("/masuk");
}
