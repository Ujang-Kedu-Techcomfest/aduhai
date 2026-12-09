import "server-only";
import { createHash } from "node:crypto";
import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { kategori, kecamatan, lokasiPenting, opd, opdKategori, pengaturan, profil, riwayatPengaturan } from "@/db/schema";
import { KELURAHAN_SEMARANG } from "@/lib/wilayah-semarang";
import type { SesiPengguna } from "@/server/auth";
import { AksesDitolakError, STATUS_NONAKTIF } from "./aduan";
import { hitungUlangSkorAktif } from "./laporan";
import { adalahKonflikKunci } from "@/server/konflik-kunci";
import { validasiDaftarLokasi, validasiLokasi } from "@/domain/lokasi-penting";
import { aturAktifPetugas } from "./akun-dinas";
import { ambangAiSah, nilaiAmbangAi, tingkatAmbangAi } from "@/domain/ambang-ai";
import { samarkanEmail, samarkanHp, samarkanNik } from "@/domain/samaran";
import { NAMA_DATA_DIHAPUS } from "@/domain/data-warga";
import { normalisasiPref } from "@/domain/notifikasi";
import { notifikasiAkun, simpanPrefNotifikasiTx } from "@/server/dal/notifikasi";
import { catatAktivitas } from "@/server/dal/log-aktivitas";

export type Hasil = { ok: true } | { ok: false; pesan: string };

/** Email tersamar; email pengganti akun yang data pribadinya dihapus tidak ditampilkan. */
function emailTampil(email: string | null) {
  return email && !email.endsWith("@aduhai.invalid") ? samarkanEmail(email) : null;
}

function hanyaAdmin(sesi: SesiPengguna) {
  if (sesi.role !== "admin") throw new AksesDitolakError("Hanya admin.");
}

const daftarNonaktif = sql.join(STATUS_NONAKTIF.map((s) => sql`${s}`), sql`, `);
const STATUS_TUGAS = ["dikerjakan", "foto_ulang", "dibuka_kembali", "menunggu_cek_bukti", "perlu_tinjau_bukti"];
const daftarTugas = sql.join(STATUS_TUGAS.map((s) => sql`${s}`), sql`, `);

// ── OPD ────────────────────────────────────────────────────────────────

export type AkunDinas = {
  id: string;
  nama: string;
  email: string | null;
  aktif: boolean;
  kecamatanNama: string | null;
  tugasAktif: number;
  terakhirMasuk: string | null;
};

export type DetailOpd = {
  id: string;
  nama: string;
  singkatan: string;
  aktif: boolean;
  aduanAktif: number;
  aduanSelesai: number;
  /** Titik kantor; null bila belum diisi. */
  kantor: { lat: number; lng: number; alamat: string | null } | null;
  kategori: { kode: string; nama: string }[];
  operator: AkunDinas[];
  petugas: AkunDinas[];
};

export async function getDetailOpd(sesi: SesiPengguna, opdId: string): Promise<DetailOpd | null> {
  hanyaAdmin(sesi);
  const [o] = await db
    .select({
      id: opd.id,
      nama: opd.nama,
      singkatan: opd.singkatan,
      aktif: opd.aktif,
      aduanAktif: sql<number>`(select count(*)::int from aduan a where a.opd_id = "opd"."id" and a.status::text not in (${daftarNonaktif}))`,
      aduanSelesai: sql<number>`(select count(*)::int from aduan a where a.opd_id = "opd"."id" and a.status in ('selesai', 'selesai_terverifikasi'))`,
      lokasiKantor: opd.lokasiKantor,
      alamatKantor: opd.alamatKantor,
    })
    .from(opd)
    .where(eq(opd.id, opdId))
    .limit(1);
  if (!o) return null;

  const [kats, akun] = await Promise.all([
    db.execute<{ kode: string; nama: string }>(sql`
      select k.kode, k.nama from opd_kategori ok join kategori k on k.id = ok.kategori_id
      where ok.opd_id = ${opdId} order by k.nama`),
    db
      .select({
        id: profil.id,
        nama: profil.nama,
        role: profil.role,
        aktif: profil.aktif,
        kecamatanNama: kecamatan.nama,
        email: sql<string | null>`(select u.email from auth.users u where u.id = "profil"."id")`,
        terakhirMasuk: sql<string | null>`(select u.last_sign_in_at::text from auth.users u where u.id = "profil"."id")`,
        tugasAktif: sql<number>`(select count(*)::int from aduan t where t.petugas_id = "profil"."id" and t.status::text in (${daftarTugas}))`,
      })
      .from(profil)
      .leftJoin(kecamatan, eq(kecamatan.id, profil.kecamatanId))
      .where(and(eq(profil.opdId, opdId), sql`${profil.role} in ('operator', 'petugas')`))
      .orderBy(asc(profil.nama)),
  ]);

  const peta = (r: (typeof akun)[number]): AkunDinas => ({
    id: r.id,
    nama: r.nama,
    email: r.email,
    aktif: r.aktif,
    kecamatanNama: r.kecamatanNama,
    tugasAktif: Number(r.tugasAktif),
    terakhirMasuk: r.terakhirMasuk ? new Date(r.terakhirMasuk).toISOString() : null,
  });
  const { lokasiKantor, alamatKantor, ...dasar } = o;
  return {
    ...dasar,
    aduanAktif: Number(o.aduanAktif),
    aduanSelesai: Number(o.aduanSelesai),
    kantor: lokasiKantor ? { lat: lokasiKantor.y, lng: lokasiKantor.x, alamat: alamatKantor } : null,
    kategori: kats.map((k) => ({ kode: k.kode, nama: k.nama })),
    operator: akun.filter((a) => a.role === "operator").map(peta),
    petugas: akun.filter((a) => a.role === "petugas").map(peta),
  };
}

/** Aktifkan/nonaktifkan akun operator atau petugas. Riwayat tetap tersimpan (tidak dihapus). */
export async function aturAktifAkunDinas(sesi: SesiPengguna, akunId: string, aktif: boolean): Promise<Hasil> {
  hanyaAdmin(sesi);
  const [p] = await db.select({ role: profil.role, nama: profil.nama }).from(profil).where(eq(profil.id, akunId)).limit(1);
  if (!p || (p.role !== "operator" && p.role !== "petugas")) return { ok: false, pesan: "Akun tidak ditemukan." };
  if (p.role === "petugas") return aturAktifPetugas(sesi, akunId, aktif);
  await db.transaction(async (tx) => {
    // Kunci baris, lalu keluar bila nilainya sudah sama: tidak ada notifikasi atau log untuk aksi yang tidak mengubah apa pun.
    const [saat] = await tx.select({ aktif: profil.aktif }).from(profil).where(eq(profil.id, akunId)).for("update");
    if (!saat || saat.aktif === aktif) return;
    await tx.update(profil).set({ aktif }).where(eq(profil.id, akunId));
    await notifikasiAkun(tx, akunId, "operator", aktif);
    await catatAktivitas(tx, {
      pelaku: sesi,
      tindakan: aktif ? "aktifkan_akun" : "nonaktifkan_akun",
      objek: { jenis: "akun", id: akunId, label: p.nama },
      rincian: { role: p.role },
    });
  });
  return { ok: true };
}

// ── Warga ──────────────────────────────────────────────────────────────

export type WargaAdmin = {
  id: string;
  nama: string;
  email: string | null;
  hp: string | null;
  nik: string | null;
  kelurahan: string | null;
  kecamatanNama: string | null;
  aktif: boolean;
  laporan: number;
  ditolak: number;
  bergabung: string;
};

/** Semua warga dengan data pribadi disamarkan (DESIGN.md §4.6). */
export async function listWargaAdmin(sesi: SesiPengguna): Promise<WargaAdmin[]> {
  hanyaAdmin(sesi);
  const baris = await db
    .select({
      id: profil.id,
      nama: profil.nama,
      nik: profil.nik,
      noHp: profil.noHp,
      kelurahan: profil.kelurahan,
      aktif: profil.aktif,
      kecamatanNama: kecamatan.nama,
      email: sql<string | null>`(select u.email from auth.users u where u.id = "profil"."id")`,
      bergabung: sql<string>`(select u.created_at::text from auth.users u where u.id = "profil"."id")`,
      laporan: sql<number>`(select count(*)::int from laporan l where l.pelapor_id = "profil"."id")`,
      ditolak: sql<number>`(select count(*)::int from laporan l where l.pelapor_id = "profil"."id" and l.status_laporan = 'ditolak')`,
    })
    .from(profil)
    .leftJoin(kecamatan, eq(kecamatan.id, profil.kecamatanId))
    .where(eq(profil.role, "warga"))
    .orderBy(asc(profil.nama))
    .limit(5000);
  return baris.map((b) => ({
    id: b.id,
    nama: b.nama,
    email: emailTampil(b.email),
    hp: samarkanHp(b.noHp),
    nik: samarkanNik(b.nik),
    kelurahan: b.kelurahan,
    kecamatanNama: b.kecamatanNama,
    aktif: b.aktif,
    laporan: Number(b.laporan),
    ditolak: Number(b.ditolak),
    bergabung: new Date(b.bergabung ?? Date.now()).toISOString(),
  }));
}

/**
 * Tangguhkan/pulihkan akun warga. Alasan wajib dan dikirim ke warga sebagai notifikasi
 * (jejak tertulis). Akun tertangguh tidak bisa masuk (`getSesi` menolak profil nonaktif).
 */
export type DetailWarga = {
  id: string;
  nama: string;
  nik: string | null;
  hp: string | null;
  email: string | null;
  kecamatanNama: string | null;
  kelurahan: string | null;
  aktif: boolean;
  bergabung: string;
  laporanUtama: number;
  laporanPendukung: number;
  selesai: number;
  ditolak: number;
  beres: number;
  belumBeres: number;
  rataBintang: number | null;
  laporanTerakhir: string | null;
};

/** Profil warga (data pribadi disamarkan) + ringkasan aktivitas laporannya. */
export async function getDetailWarga(sesi: SesiPengguna, wargaId: string): Promise<DetailWarga | null> {
  hanyaAdmin(sesi);
  const rows = await db.execute<{
    id: string; nama: string; nik: string | null; no_hp: string | null; email: string | null;
    kecamatan: string | null; kelurahan: string | null; aktif: boolean; bergabung: string | null;
    utama: number; pendukung: number; selesai: number; ditolak: number; beres: number; belum: number;
    bintang: string | null; terakhir: string | null;
  }>(sql`
    select p.id, p.nama, p.nik, p.no_hp, u.email, k.nama as kecamatan, p.kelurahan, p.aktif, u.created_at::text as bergabung,
      (select count(*)::int from laporan l where l.pelapor_id = p.id and l.peran = 'utama') as utama,
      (select count(*)::int from laporan l where l.pelapor_id = p.id and l.peran = 'pendukung') as pendukung,
      (select count(distinct a.id)::int from laporan l join aduan a on a.id = l.aduan_id
         where l.pelapor_id = p.id and a.status::text in ('selesai', 'selesai_terverifikasi')) as selesai,
      (select count(*)::int from laporan l where l.pelapor_id = p.id and l.status_laporan = 'ditolak') as ditolak,
      (select count(*)::int from tanggapan t where t.warga_id = p.id and t.nilai = 'beres') as beres,
      (select count(*)::int from tanggapan t where t.warga_id = p.id and t.nilai = 'belum_beres') as belum,
      (select avg(t.bintang)::text from tanggapan t where t.warga_id = p.id and t.bintang is not null) as bintang,
      (select max(l.dibuat_pada)::text from laporan l where l.pelapor_id = p.id) as terakhir
    from profil p
    left join auth.users u on u.id = p.id
    left join kecamatan k on k.id = p.kecamatan_id
    where p.id = ${wargaId} and p.role = 'warga'
    limit 1`);
  const r = rows[0];
  if (!r) return null;
  return {
    id: r.id,
    nama: r.nama,
    nik: samarkanNik(r.nik),
    hp: samarkanHp(r.no_hp),
    email: emailTampil(r.email),
    kecamatanNama: r.kecamatan,
    kelurahan: r.kelurahan,
    aktif: r.aktif,
    bergabung: new Date(r.bergabung ?? Date.now()).toISOString(),
    laporanUtama: Number(r.utama),
    laporanPendukung: Number(r.pendukung),
    selesai: Number(r.selesai),
    ditolak: Number(r.ditolak),
    beres: Number(r.beres),
    belumBeres: Number(r.belum),
    rataBintang: r.bintang === null ? null : Math.round(Number(r.bintang) * 10) / 10,
    laporanTerakhir: r.terakhir ? new Date(r.terakhir).toISOString() : null,
  };
}

export async function aturTangguhWarga(sesi: SesiPengguna, wargaId: string, aktif: boolean, alasan: string): Promise<Hasil> {
  hanyaAdmin(sesi);
  return db.transaction(async (tx): Promise<Hasil> => {
    const [p] = await tx
      .select({ role: profil.role, aktif: profil.aktif, nama: profil.nama })
      .from(profil)
      .where(eq(profil.id, wargaId))
      .for("update");
    if (!p || p.role !== "warga") return { ok: false, pesan: "Warga tidak ditemukan." };
    if (p.nama === NAMA_DATA_DIHAPUS) return { ok: false, pesan: "Data pribadi warga ini sudah dihapus; akun tidak dapat dipulihkan." };
    if (p.aktif === aktif) return { ok: true }; // tanpa perubahan: tanpa notifikasi dan log
    await tx.update(profil).set({ aktif }).where(eq(profil.id, wargaId));
    await notifikasiAkun(tx, wargaId, "warga", aktif, alasan);
    await catatAktivitas(tx, {
      pelaku: sesi,
      tindakan: aktif ? "pulihkan_warga" : "tangguhkan_warga",
      objek: { jenis: "warga", id: wargaId },
      rincian: { alasan },
    });
    return { ok: true };
  });
}

/**
 * Hapus data pribadi warga atas permintaan warga (hak hapus UU PDP). Anonimisasi, bukan hapus baris:
 * laporan, tanggapan, dan jejak audit tetap ada tanpa identitas. Akun auth diputus lebih dulu (email
 * diganti alamat tak terpakai, metadata dikosongkan, sandi diacak, diblokir) sehingga email asli bebas
 * dan akun tak bisa dipakai masuk; bila langkah DB gagal sesudahnya, tindakan aman diulang.
 */
export async function hapusDataPribadiWarga(
  sesi: SesiPengguna,
  wargaId: string,
  alasan: string,
  deps: { putuskanAuth: (userId: string) => Promise<void> },
): Promise<Hasil> {
  hanyaAdmin(sesi);
  const [cek] = await db.select({ role: profil.role, nama: profil.nama }).from(profil).where(eq(profil.id, wargaId));
  if (!cek || cek.role !== "warga") return { ok: false, pesan: "Warga tidak ditemukan." };
  if (cek.nama === NAMA_DATA_DIHAPUS) return { ok: false, pesan: "Data pribadi warga ini sudah dihapus." };
  await deps.putuskanAuth(wargaId);
  return db.transaction(async (tx): Promise<Hasil> => {
    await tx
      .update(profil)
      .set({ nama: NAMA_DATA_DIHAPUS, nik: null, noHp: null, kelurahan: null, aktif: false, prefNotifikasi: null })
      .where(eq(profil.id, wargaId));
    await catatAktivitas(tx, {
      pelaku: sesi,
      tindakan: "hapus_data_warga",
      objek: { jenis: "warga", id: wargaId },
      rincian: { alasan },
    });
    return { ok: true };
  });
}

// ── Pengaturan ─────────────────────────────────────────────────────────

export type PengaturanLengkap = {
  bobotKeparahan: number;
  bobotLokasiPenting: number;
  bobotPelapor: number;
  bobotUmur: number;
  ambangKritis: number;
  ambangTinggi: number;
  ambangSedang: number;
  maksPerpanjangan: number;
  maksTambahanHari: number;
  jamBerhentiSaatCek: boolean;
  pengingatHari: number;
  ambangKeyakinanAi: number;
  radiusDuplikatM: number;
  radiusBuktiM: number;
  radiusVerifikasiWargaM: number;
  masaTanggapanHari: number;
  ambangBelumBeres: number;
  akurasiGpsMaksM: number;
  batasFotoUlangHari: number;
  izinGaleriWarga: boolean;
  tolakOtomatisTidakRelevan: boolean;
  notifPelaporSelesai: boolean;
};

const KUNCI: (keyof PengaturanLengkap)[] = [
  "bobotKeparahan", "bobotLokasiPenting", "bobotPelapor", "bobotUmur",
  "ambangKritis", "ambangTinggi", "ambangSedang",
  "maksPerpanjangan", "maksTambahanHari", "jamBerhentiSaatCek", "pengingatHari",
  "ambangKeyakinanAi", "radiusDuplikatM", "radiusBuktiM", "radiusVerifikasiWargaM",
  "masaTanggapanHari", "ambangBelumBeres", "akurasiGpsMaksM", "batasFotoUlangHari",
  "izinGaleriWarga", "tolakOtomatisTidakRelevan", "notifPelaporSelesai",
];

const BAWAAN: PengaturanLengkap = {
  bobotKeparahan: 40,
  bobotLokasiPenting: 20,
  bobotPelapor: 20,
  bobotUmur: 20,
  ambangKritis: 80,
  ambangTinggi: 60,
  ambangSedang: 40,
  maksPerpanjangan: 1,
  maksTambahanHari: 7,
  jamBerhentiSaatCek: true,
  pengingatHari: 1,
  ambangKeyakinanAi: 0.75,
  radiusDuplikatM: 20,
  radiusBuktiM: 30,
  radiusVerifikasiWargaM: 500,
  masaTanggapanHari: 14,
  ambangBelumBeres: 2,
  akurasiGpsMaksM: 50,
  batasFotoUlangHari: 3,
  izinGaleriWarga: true,
  tolakOtomatisTidakRelevan: true,
  notifPelaporSelesai: true,
};

export type PengaturanBerversi = PengaturanLengkap & { versi: string };

/** Versi = sidik jari seluruh nilai tersimpan; berubah bila ada kolom pengaturan yang berubah. */
export function versiPengaturan(p: PengaturanLengkap): string {
  return createHash("sha1").update(JSON.stringify(KUNCI.map((k) => p[k]))).digest("hex");
}

function lengkapDariBaris(p: typeof pengaturan.$inferSelect | undefined): PengaturanLengkap {
  return p ? (Object.fromEntries(KUNCI.map((k) => [k, p[k]])) as PengaturanLengkap) : { ...BAWAAN };
}

/** Pengaturan tanpa cek peran (untuk kebutuhan server lain). */
export async function bacaPengaturanMentah(): Promise<PengaturanBerversi> {
  const [p] = await db.select().from(pengaturan).limit(1);
  const l = lengkapDariBaris(p);
  return { ...l, versi: versiPengaturan(l) };
}

/** Pengaturan + `versi`; formulir mengirim balik `versi` ini saat menyimpan (kontrol konkurensi optimistik). */
export async function bacaPengaturanLengkap(sesi: SesiPengguna): Promise<PengaturanBerversi> {
  hanyaAdmin(sesi);
  return bacaPengaturanMentah();
}

export type BagianPengaturan = "prioritas" | "kategori" | "wilayah" | "lokasi" | "verifikasi" | "notifikasi";
export type TerakhirDiubah = Partial<Record<BagianPengaturan, { nama: string; waktu: string }>>;

/** Perubahan terakhir per bagian Pengaturan (nama pengubah + waktu). */
export async function listTerakhirDiubah(sesi: SesiPengguna): Promise<TerakhirDiubah> {
  hanyaAdmin(sesi);
  const rows = await db.execute<{ bagian: BagianPengaturan; nama: string | null; dibuat_pada: Date | string }>(sql`
    select distinct on (r.bagian) r.bagian, p.nama, r.dibuat_pada
    from riwayat_pengaturan r left join profil p on p.id = r.oleh
    order by r.bagian, r.dibuat_pada desc`);
  return Object.fromEntries(
    rows.map((r) => [r.bagian, { nama: r.nama ?? "Sistem", waktu: new Date(r.dibuat_pada).toISOString() }]),
  );
}

const LABEL_KUNCI: Record<keyof PengaturanLengkap, string> = {
  bobotKeparahan: "bobot keparahan",
  bobotLokasiPenting: "bobot lokasi penting",
  bobotPelapor: "bobot jumlah pelapor",
  bobotUmur: "bobot umur laporan",
  ambangKritis: "ambang Kritis",
  ambangTinggi: "ambang Tinggi",
  ambangSedang: "ambang Sedang",
  maksPerpanjangan: "maks. perpanjangan",
  maksTambahanHari: "tambahan waktu maks.",
  jamBerhentiSaatCek: "jam berhenti saat cek",
  pengingatHari: "pengingat batas waktu",
  ambangKeyakinanAi: "keyakinan AI",
  radiusDuplikatM: "radius laporan ganda",
  radiusBuktiM: "radius bukti",
  radiusVerifikasiWargaM: "radius verifikasi warga",
  masaTanggapanHari: "masa tanggapan",
  ambangBelumBeres: "ambang belum beres",
  akurasiGpsMaksM: "akurasi GPS",
  batasFotoUlangHari: "batas foto ulang",
  izinGaleriWarga: "unggah galeri warga",
  tolakOtomatisTidakRelevan: "tolak otomatis",
  notifPelaporSelesai: "notifikasi pelapor",
};

/** Deadlock/serialisasi Postgres pada simpan pengaturan atau lokasi: pesan ramah, tanpa perubahan. */
export const PESAN_DATA_SEDANG_DIUBAH = "Data sedang diubah. Coba lagi.";
async function tanganiKonflik<T extends { ok: boolean }>(fn: () => Promise<T>): Promise<T | { ok: false; pesan: string }> {
  try {
    return await fn();
  } catch (e) {
    if (adalahKonflikKunci(e)) return { ok: false, pesan: PESAN_DATA_SEDANG_DIUBAH };
    throw e;
  }
}

export const PESAN_PENGATURAN_USANG = "Pengaturan sudah diubah admin lain. Muat ulang.";
export type HasilSimpanPengaturan = { ok: true; kunciBerubah: (keyof PengaturanLengkap)[]; skorDihitungUlang: number } | { ok: false; pesan: string };

/**
 * Simpan sebagian pengaturan. Baris `pengaturan` dikunci (`for update`) dan `versiDibaca` (dari
 * `bacaPengaturanLengkap`) harus sama dengan versi terkini; bila beda: tolak tanpa menyimpan apa pun.
 */
export async function simpanPengaturan(
  sesi: SesiPengguna,
  bagian: BagianPengaturan,
  ubah: Partial<PengaturanLengkap>,
  versiDibaca: string,
): Promise<HasilSimpanPengaturan> {
  hanyaAdmin(sesi);
  if (ubah.ambangKeyakinanAi !== undefined && !ambangAiSah(ubah.ambangKeyakinanAi)) {
    return { ok: false, pesan: "Ambang AI hanya Sedang (0,65), Tinggi (0,75), atau Sangat tinggi (0,85)." };
  }
  // Nilai sah yang nyaris (dalam toleransi float) ditulis sebagai nilai tepat himpunannya, bukan nilai mentah masukan.
  if (ubah.ambangKeyakinanAi !== undefined) ubah = { ...ubah, ambangKeyakinanAi: nilaiAmbangAi(tingkatAmbangAi(ubah.ambangKeyakinanAi)) };
  return tanganiKonflik(() => db.transaction(async (tx): Promise<HasilSimpanPengaturan> => {
    await tx.insert(pengaturan).values({ id: true }).onConflictDoNothing();
    const [baris] = await tx.select().from(pengaturan).for("update").limit(1);
    const kini = lengkapDariBaris(baris);
    if (versiPengaturan(kini) !== versiDibaca) return { ok: false, pesan: PESAN_PENGATURAN_USANG };
    const baru = { ...kini, ...ubah };
    if (baru.bobotKeparahan + baru.bobotLokasiPenting + baru.bobotPelapor + baru.bobotUmur !== 100) {
      return { ok: false, pesan: "Jumlah bobot prioritas harus 100%." };
    }
    if (!(baru.ambangKritis > baru.ambangTinggi && baru.ambangTinggi > baru.ambangSedang && baru.ambangSedang > 0)) {
      return { ok: false, pesan: "Ambang harus berurutan: Kritis > Tinggi > Sedang > 0." };
    }
    // Kolom `real` (float4) membaca balik 0,65 dengan selisih kecil: ambang AI dibandingkan dengan toleransi, bukan `!==`.
    const beda = (k: keyof PengaturanLengkap) =>
      k === "ambangKeyakinanAi" ? Math.abs((ubah[k] as number) - (kini[k] as number)) >= 1e-4 : ubah[k] !== kini[k];
    const berubah = KUNCI.filter((k) => ubah[k] !== undefined && beda(k));
    if (berubah.length === 0) return { ok: true, kunciBerubah: [], skorDihitungUlang: 0 };
    const ringkasan = `Mengubah ${berubah.map((k) => `${LABEL_KUNCI[k]} ${String(kini[k])} → ${String(baru[k])}`).join(", ")}`;
    await tx.update(pengaturan).set(baru).where(eq(pengaturan.id, true));
    await tx.insert(riwayatPengaturan).values({ bagian, oleh: sesi.id, ringkasan: ringkasan.slice(0, 300) });
    // Bobot berubah: skor semua aduan aktif ikut dihitung ulang di transaksi yang sama (baris `pengaturan` terkunci).
    const skorDihitungUlang = berubah.some((k) => k.startsWith("bobot")) ? await hitungUlangSkorAktif(tx) : 0;
    return { ok: true, kunciBerubah: berubah, skorDihitungUlang };
  }));
}

// ── Kategori ───────────────────────────────────────────────────────────

export async function listKategoriAdmin(sesi: SesiPengguna) {
  hanyaAdmin(sesi);
  const baris = await db
    .select({
      id: kategori.id,
      kode: kategori.kode,
      nama: kategori.nama,
      deskripsi: kategori.deskripsi,
      batasWaktuHari: kategori.batasWaktuHari,
      aktif: kategori.aktif,
      jumlahAduan: sql<number>`(select count(*)::int from aduan a where a.kategori_id = "kategori"."id")`,
      opdId: sql<string | null>`(select ok.opd_id::text from opd_kategori ok join opd o on o.id = ok.opd_id
        where ok.kategori_id = "kategori"."id" order by o.singkatan limit 1)`,
      opd: sql<string | null>`(
        select string_agg(o.singkatan, ', ' order by o.singkatan) from opd_kategori ok
        join opd o on o.id = ok.opd_id where ok.kategori_id = "kategori"."id")`,
    })
    .from(kategori)
    .orderBy(asc(kategori.nama));
  return baris.map((b) => ({ ...b, jumlahAduan: Number(b.jumlahAduan) }));
}
export type KategoriAdmin = Awaited<ReturnType<typeof listKategoriAdmin>>[number];

export type InputKategori = { nama: string; deskripsi: string | null; batasWaktuHari: number; opdId: string | null };

function kodeDariNama(nama: string) {
  return nama.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40);
}

export async function tambahKategoriAdmin(sesi: SesiPengguna, v: InputKategori): Promise<Hasil> {
  hanyaAdmin(sesi);
  const kode = kodeDariNama(v.nama);
  if (!kode) return { ok: false, pesan: "Nama kategori tidak sah." };
  return db.transaction(async (tx): Promise<Hasil> => {
    const [ada] = await tx.select({ id: kategori.id }).from(kategori).where(eq(kategori.kode, kode)).limit(1);
    if (ada) return { ok: false, pesan: "Kategori dengan nama ini sudah ada." };
    const [k] = await tx
      .insert(kategori)
      .values({ kode, nama: v.nama, deskripsi: v.deskripsi, batasWaktuHari: v.batasWaktuHari })
      .returning({ id: kategori.id });
    if (v.opdId) await tx.insert(opdKategori).values({ opdId: v.opdId, kategoriId: k.id });
    await tx.insert(riwayatPengaturan).values({ bagian: "kategori", oleh: sesi.id, ringkasan: `Menambah kategori ${v.nama}` });
    return { ok: true };
  });
}

export async function ubahKategoriAdmin(
  sesi: SesiPengguna,
  id: string,
  ubah: Partial<Omit<InputKategori, "opdId">> & { aktif?: boolean; opdId?: string | null },
): Promise<Hasil> {
  hanyaAdmin(sesi);
  const { opdId, ...kolom } = ubah;
  return db.transaction(async (tx): Promise<Hasil> => {
    const [k] = await tx.select({ nama: kategori.nama }).from(kategori).where(eq(kategori.id, id)).limit(1);
    if (!k) return { ok: false, pesan: "Kategori tidak ditemukan." };
    if (Object.keys(kolom).length) await tx.update(kategori).set(kolom).where(eq(kategori.id, id));
    if (opdId !== undefined) {
      await tx.delete(opdKategori).where(eq(opdKategori.kategoriId, id));
      if (opdId) await tx.insert(opdKategori).values({ opdId, kategoriId: id });
    }
    const bagian: string[] = [];
    if (kolom.aktif !== undefined) bagian.push(kolom.aktif ? "diaktifkan" : "dinonaktifkan");
    if (kolom.batasWaktuHari !== undefined) bagian.push(`batas waktu ${kolom.batasWaktuHari} hari`);
    if (kolom.nama !== undefined || kolom.deskripsi !== undefined) bagian.push("nama/jenis kerusakan diubah");
    if (opdId !== undefined) bagian.push("OPD default diubah");
    await tx.insert(riwayatPengaturan).values({
      bagian: "kategori",
      oleh: sesi.id,
      ringkasan: `Kategori ${kolom.nama ?? k.nama}: ${bagian.join(", ") || "disimpan"}`.slice(0, 300),
    });
    return { ok: true };
  });
}

// ── Wilayah ────────────────────────────────────────────────────────────

export async function listKecamatanAdmin(sesi: SesiPengguna) {
  hanyaAdmin(sesi);
  const baris = await db
    .select({
      id: kecamatan.id,
      nama: kecamatan.nama,
      geojson: sql<string | null>`ST_AsGeoJSON(ST_SimplifyPreserveTopology(${kecamatan.batas}, 0.0004), 5)`,
      aduanAktif: sql<number>`(select count(*)::int from aduan a where a.kecamatan_id = "kecamatan"."id" and a.status::text not in (${daftarNonaktif}))`,
      opd: sql<string[] | null>`(
        select array_agg(distinct o.singkatan) from profil p join opd o on o.id = p.opd_id
        where p.kecamatan_id = "kecamatan"."id" and p.role = 'petugas' and p.aktif and o.aktif)`,
      petugas: sql<number>`(select count(*)::int from profil p where p.kecamatan_id = "kecamatan"."id" and p.role = 'petugas' and p.aktif)`,
    })
    .from(kecamatan)
    .orderBy(asc(kecamatan.nama));
  return baris.map((b) => ({
    id: b.id,
    nama: b.nama,
    geojson: b.geojson,
    aduanAktif: Number(b.aduanAktif),
    opd: (b.opd ?? []).sort(),
    petugas: Number(b.petugas),
    kelurahan: (KELURAHAN_SEMARANG as Record<string, string[]>)[b.nama] ?? [],
  }));
}
export type KecamatanAdmin = Awaited<ReturnType<typeof listKecamatanAdmin>>[number];

// ── Lokasi penting ─────────────────────────────────────────────────────

export type JenisLokasi = "sekolah" | "rumah_sakit" | "jalan_utama" | "lainnya";

export async function listLokasiPenting(sesi: SesiPengguna) {
  hanyaAdmin(sesi);
  const baris = await db
    .select({
      id: lokasiPenting.id,
      nama: lokasiPenting.nama,
      jenis: lokasiPenting.jenis,
      radiusM: lokasiPenting.radiusM,
      tambahanSkor: lokasiPenting.tambahanSkor,
      lat: sql<number>`ST_Y(${lokasiPenting.lokasi})`,
      lng: sql<number>`ST_X(${lokasiPenting.lokasi})`,
      kecamatanNama: sql<string | null>`(select k.nama from kecamatan k where k.batas is not null and ST_Contains(k.batas, ${lokasiPenting.lokasi}) limit 1)`,
    })
    .from(lokasiPenting)
    .orderBy(asc(lokasiPenting.nama));
  return baris.map((b) => ({ ...b, lat: Number(b.lat), lng: Number(b.lng) }));
}
export type LokasiPentingAdmin = Awaited<ReturnType<typeof listLokasiPenting>>[number];

/** Lokasi penting untuk lapisan peta admin (ringan: tanpa kecamatan/skor). */
/** Fasilitas publik untuk lapisan peta; boleh dibaca semua peran internal (admin, operator, petugas). */
export async function listLokasiPeta(sesi: SesiPengguna): Promise<LokasiPeta[]> {
  if (sesi.role !== "admin" && sesi.role !== "operator" && sesi.role !== "petugas") throw new AksesDitolakError();
  const baris = await db
    .select({
      nama: lokasiPenting.nama,
      jenis: lokasiPenting.jenis,
      radiusM: lokasiPenting.radiusM,
      lat: sql<number>`ST_Y(${lokasiPenting.lokasi})`,
      lng: sql<number>`ST_X(${lokasiPenting.lokasi})`,
    })
    .from(lokasiPenting)
    .orderBy(asc(lokasiPenting.nama));
  return baris.map((b) => ({ ...b, lat: Number(b.lat), lng: Number(b.lng) }));
}
export type LokasiPeta = { nama: string; jenis: JenisLokasi; radiusM: number; lat: number; lng: number };

export type KantorOpdPeta = { id: string; nama: string; singkatan: string; alamat: string | null; lat: number; lng: number };

/** Kantor semua OPD aktif yang sudah punya titik (untuk peta admin, OPD, dan petugas). */
export async function listKantorOpdPeta(sesi: SesiPengguna): Promise<KantorOpdPeta[]> {
  if (sesi.role !== "admin" && sesi.role !== "operator" && sesi.role !== "petugas") throw new AksesDitolakError();
  const baris = await db
    .select({ id: opd.id, nama: opd.nama, singkatan: opd.singkatan, alamat: opd.alamatKantor, lokasi: opd.lokasiKantor })
    .from(opd)
    .where(and(eq(opd.aktif, true), sql`${opd.lokasiKantor} is not null`))
    .orderBy(asc(opd.singkatan));
  return baris.flatMap((b) => (b.lokasi ? [{ id: b.id, nama: b.nama, singkatan: b.singkatan, alamat: b.alamat, lat: b.lokasi.y, lng: b.lokasi.x }] : []));
}

export type InputLokasi = { nama: string; jenis: JenisLokasi; lat: number; lng: number; radiusM: number; tambahanSkor: number };

/** `dihitungUlang` = jumlah aduan aktif yang skornya berubah karena perubahan lokasi ini. */
export type HasilLokasi = { ok: true; dihitungUlang: number } | { ok: false; pesan: string };

/**
 * Tambah lokasi (form: 1 baris, impor CSV: sampai 500). Divalidasi di server (batas Indonesia, radius 10–2000, skor 0–30,
 * duplikat, nama dinetralkan), semua-atau-tidak; pesan menyebut baris pertama yang salah (`baris` opsional = nomor baris berkas).
 */
export async function tambahLokasiPenting(sesi: SesiPengguna, daftar: (InputLokasi & { baris?: number })[]): Promise<HasilLokasi> {
  hanyaAdmin(sesi);
  const v = validasiDaftarLokasi(daftar);
  if (!v.ok) return v;
  return tanganiKonflik(() => db.transaction(async (tx): Promise<HasilLokasi> => {
    await tx.insert(lokasiPenting).values(
      v.data.map((l) => ({
        nama: l.nama, jenis: l.jenis, radiusM: l.radiusM, tambahanSkor: l.tambahanSkor, lokasi: { x: l.lng, y: l.lat },
      })),
    );
    await tx.insert(riwayatPengaturan).values({
      bagian: "lokasi",
      oleh: sesi.id,
      ringkasan: v.data.length === 1 ? `Menambah lokasi ${v.data[0].nama}` : `Mengimpor ${v.data.length} lokasi penting`,
    });
    return { ok: true, dihitungUlang: await hitungUlangSkorAktif(tx) };
  }));
}

export async function ubahLokasiPenting(sesi: SesiPengguna, id: string, input: InputLokasi): Promise<HasilLokasi> {
  hanyaAdmin(sesi);
  const p = validasiLokasi(input);
  if (!p.ok) return p;
  const v = p.data;
  return tanganiKonflik(() => db.transaction(async (tx): Promise<HasilLokasi> => {
    const r = await tx
      .update(lokasiPenting)
      .set({ nama: v.nama, jenis: v.jenis, radiusM: v.radiusM, tambahanSkor: v.tambahanSkor, lokasi: { x: v.lng, y: v.lat } })
      .where(eq(lokasiPenting.id, id))
      .returning({ id: lokasiPenting.id });
    if (!r.length) return { ok: false, pesan: "Lokasi tidak ditemukan." };
    await tx.insert(riwayatPengaturan).values({ bagian: "lokasi", oleh: sesi.id, ringkasan: `Mengubah lokasi ${v.nama}` });
    return { ok: true, dihitungUlang: await hitungUlangSkorAktif(tx) };
  }));
}

export async function hapusLokasiPenting(sesi: SesiPengguna, id: string): Promise<HasilLokasi> {
  hanyaAdmin(sesi);
  return tanganiKonflik(() => db.transaction(async (tx): Promise<HasilLokasi> => {
    const r = await tx.delete(lokasiPenting).where(eq(lokasiPenting.id, id)).returning({ nama: lokasiPenting.nama });
    if (!r.length) return { ok: false, pesan: "Lokasi tidak ditemukan." };
    await tx.insert(riwayatPengaturan).values({ bagian: "lokasi", oleh: sesi.id, ringkasan: `Menghapus lokasi ${r[0].nama}` });
    return { ok: true, dihitungUlang: await hitungUlangSkorAktif(tx) };
  }));
}

// ── Notifikasi (per akun) ──────────────────────────────────────────────

export type PrefNotifikasi = {
  laporanBaru: boolean;
  laporanKritis: boolean;
  buktiDitinjau: boolean;
  perpanjangan: boolean;
  lewatBatas: boolean;
  ringkasanHarian: boolean;
  browser: boolean;
  email: boolean;
  whatsapp: boolean;
};

export async function bacaPrefNotifikasi(sesi: SesiPengguna) {
  hanyaAdmin(sesi);
  const [p] = await db
    .select({
      pref: profil.prefNotifikasi,
      noHp: profil.noHp,
      email: sql<string | null>`(select u.email from auth.users u where u.id = "profil"."id")`,
    })
    .from(profil)
    .where(eq(profil.id, sesi.id))
    .limit(1);
  return {
    // Bawaan & kunci wajib (bukti ditinjau, perpanjangan: selalu true) dari `src/domain/notifikasi.ts`.
    pref: normalisasiPref("admin", p?.pref ?? null) as PrefNotifikasi,
    email: p?.email ?? null,
    hp: p?.noHp ? samarkanHp(p.noHp) : null,
  };
}

export async function simpanPrefNotifikasi(sesi: SesiPengguna, pref: PrefNotifikasi): Promise<Hasil> {
  hanyaAdmin(sesi);
  await db.transaction(async (tx) => {
    await simpanPrefNotifikasiTx(tx, sesi, pref);
    await tx.insert(riwayatPengaturan).values({ bagian: "notifikasi", oleh: sesi.id, ringkasan: "Mengubah preferensi notifikasi akun" });
  });
  return { ok: true };
}
