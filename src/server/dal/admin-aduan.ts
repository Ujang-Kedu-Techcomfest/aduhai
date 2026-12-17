import "server-only";
import type { FaktorSkor } from "@/domain/prioritas";
import { and, asc, countDistinct, desc, eq, gte, inArray, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { bacaFaktorSkor } from "@/server/dal/faktor-skor";
import { aduan, kandidatDuplikat, kategori, kecamatan, laporan, opd, opdKategori, profil, riwayatStatus } from "@/db/schema";
import { hariBatasDisposisi } from "@/domain/batas-waktu";
import type { KodeKategori } from "@/domain/kategori";
import type { StatusAduan } from "@/domain/status";
import type { SesiPengguna } from "@/server/auth";
import {
  type AduanRingkas,
  AksesDitolakError,
  STATUS_NONAKTIF,
  cakupan,
  ubahStatusAduan,
} from "@/server/dal/aduan";
import { type ItemKendala, kendalaUntukAduan } from "@/server/dal/kendala";
import { type LangkahTimeline, getTimelineAduan, hitungUlangSkor } from "@/server/dal/laporan";
import { hariIniJakarta, tambahHari } from "@/lib/tanggal";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { ringkasanTanggapan, type RingkasanTanggapan } from "@/server/dal/tanggapan";
import { urlFotoLaporan } from "@/server/foto";
import { pathFotoSebelumAduan } from "@/server/dal/bukti";
import { MAKS_HARI_TARGET, PESAN_TARGET_JAUH } from "@/server/skema-aksi";
import { catatAktivitas } from "@/server/dal/log-aktivitas";
import { notifikasiDisposisiDipindah, notifikasiStatusAduan } from "@/server/dal/notifikasi";

export type AduanMasuk = AduanRingkas & {
  keparahan: number;
  jumlahPelapor: number;
  kecamatanNama: string | null;
  jenisKerusakan: string | null;
  /** Aduan ini laporan ulang dari aduan yang sudah pernah selesai. */
  laporanUlang: boolean;
  kemungkinanDuplikat: boolean;
  /** Status terakhirnya adalah pengembalian dari OPD (didisposisikan -> menunggu_verifikasi). */
  dikembalikanOpd: boolean;
};

export type TabLaporanMasuk = "semua" | "prioritas_tinggi" | "kemungkinan_duplikat";

const LIMIT_BAWAAN = 50;

/**
 * Cabang "ada aduan aktif lain sekategori dalam radius". Nama tabel luar ditulis manual
 * ("aduan"."lokasi"): pada select satu tabel Drizzle membuang nama tabel dari kolom, sehingga
 * `${aduan.lokasi}` di subquery akan terikat ke tabel dalam (selalu true).
 * Prefilter kotak `&&` + `ST_Expand` (margin 1%, seperti `cariAduanAsalOtomatis`) memakai indeks GiST; tanpa itu
 * `ST_DWithin` pada cast geography memindai seluruh tabel untuk tiap baris (13 detik pada 20.000 aduan).
 */
function nonaktifSql(): SQL {
  return sql.join(
    STATUS_NONAKTIF.map((s) => sql`${s}`),
    sql`, `,
  );
}

function adaTetanggaSekategori(radiusM: number): SQL<boolean> {
  const nonaktif = nonaktifSql();
  return sql<boolean>`exists (
    select 1 from aduan d
    where d.id <> "aduan"."id"
      and d.kategori_id = "aduan"."kategori_id"
      and d.status::text not in (${nonaktif})
      and d.lokasi && ST_Expand("aduan"."lokasi", ${radiusM}::float8 * 1.01 / (111320 * greatest(cos(radians(ST_Y("aduan"."lokasi"))), 0.1)))
      and ST_DWithin(d.lokasi::geography, "aduan"."lokasi"::geography, ${radiusM}))`;
}

/** Cabang "aduan menunggu verifikasi ini punya kandidat duplikat terbuka ke aduan yang masih aktif" (nama tabel luar ditulis manual). */
function adaKandidatTerbuka(): SQL<boolean> {
  return sql<boolean>`exists (
    select 1 from kandidat_duplikat kd
    join aduan m on m.id = kd.aduan_mirip_id
    where kd.aduan_id = "aduan"."id" and kd.status = 'terbuka'
      and "aduan"."status" = 'menunggu_verifikasi'
      and m.status::text not in (${nonaktifSql()}))`;
}

/** Kondisi `kemungkinanDuplikat`: ada tetangga sekategori dalam radius, atau kandidat duplikat terbuka. */
export function kondisiDuplikat(radiusM: number): SQL<boolean> {
  return sql<boolean>`(${adaTetanggaSekategori(radiusM)} or ${adaKandidatTerbuka()})`;
}

/** Antrean verifikasi admin: aduan `menunggu_verifikasi`, skor tertinggi dulu. Selain admin: `[]`. */
export async function listLaporanMasuk(
  sesi: SesiPengguna,
  filter: { tab?: TabLaporanMasuk; limit?: number } = {},
): Promise<AduanMasuk[]> {
  if (sesi.role !== "admin") return [];
  const { radiusDuplikatM, ambang } = await bacaPengaturan();
  const duplikat = kondisiDuplikat(radiusDuplikatM);
  const tab = filter.tab ?? "semua";
  const where = and(
    eq(aduan.status, "menunggu_verifikasi"),
    tab === "prioritas_tinggi" ? gte(aduan.skorPrioritas, ambang.tinggi) : undefined,
    tab === "kemungkinan_duplikat" ? duplikat : undefined,
  );
  const baris = await db
    .select({
      id: aduan.id,
      kode: aduan.kode,
      status: aduan.status,
      kategoriNama: kategori.nama,
      alamat: aduan.alamat,
      skorPrioritas: aduan.skorPrioritas,
      opdId: aduan.opdId,
      petugasId: aduan.petugasId,
      dibuatPada: aduan.dibuatPada,
      keparahan: aduan.keparahan,
      kecamatanNama: kecamatan.nama,
      kemungkinanDuplikat: duplikat,
      // Laporan ulang tanpa foto/jenis sendiri memakai jenis aduan asalnya.
      jenisKerusakan: sql<string | null>`coalesce((
        select l.hasil_ai ->> 'jenisKerusakan' from laporan l
        where l.aduan_id = ${aduan.id} and l.hasil_ai ? 'jenisKerusakan'
        order by l.dibuat_pada asc limit 1), (
        select coalesce(l2.hasil_ai ->> 'jenisKerusakan', l2.hasil_ai ->> 'jenis_kerusakan') from laporan l2
        where l2.aduan_id = "aduan".aduan_asal_id
        order by (l2.peran = 'utama') desc, l2.dibuat_pada asc limit 1))`,
      laporanUlang: sql<boolean>`${aduan.aduanAsalId} is not null`,
      dikembalikanOpd: sql<boolean>`coalesce((
        select r.dari = 'didisposisikan' from riwayat_status r
        where r.aduan_id = ${aduan.id} order by r.dibuat_pada desc limit 1), false)`,
    })
    .from(aduan)
    .innerJoin(kategori, eq(kategori.id, aduan.kategoriId))
    .leftJoin(kecamatan, eq(kecamatan.id, aduan.kecamatanId))
    .where(where)
    .orderBy(desc(aduan.skorPrioritas), asc(aduan.dibuatPada))
    .limit(filter.limit ?? LIMIT_BAWAAN);
  if (baris.length === 0) return [];
  const jumlah = await db
    .select({ aduanId: laporan.aduanId, n: countDistinct(laporan.pelaporId) })
    .from(laporan)
    .where(
      inArray(
        laporan.aduanId,
        baris.map((b) => b.id),
      ),
    )
    .groupBy(laporan.aduanId);
  const n = new Map(jumlah.map((j) => [j.aduanId, Number(j.n)]));
  return baris.map((b) => ({ ...b, jumlahPelapor: n.get(b.id) ?? 0 }));
}

export type DetailAduan = {
  /** Faktor penyusun skor prioritas (rincian di detail admin & OPD). */
  faktorSkor: FaktorSkor | null;
  id: string;
  kode: string;
  status: StatusAduan;
  kategori: { id: string; kode: string; nama: string; batasWaktuHari: number };
  /** Lokasi penting terdekat yang radiusnya mencakup titik aduan (faktor skor 0..1), atau null. */
  lokasiPenting: { nama: string; jarakM: number; faktor: number } | null;
  keparahan: number;
  skorPrioritas: number;
  alamat: string | null;
  titik: { lat: number; lng: number };
  kecamatanNama: string | null;
  opd: { id: string; nama: string; singkatan: string } | null;
  petugas: { id: string; nama: string } | null;
  /** Waktu petugas menekan "Mulai kerjakan" (tidak tercatat di riwayat_status). */
  mulaiDikerjakanPada: Date | null;
  targetSelesai: string | null;
  dibuatPada: Date;
  laporan: Array<{
    kode: string;
    peran: "utama" | "pendukung";
    deskripsi: string | null;
    fotoUrl: string | null;
    hasilAi: unknown;
    dibuatPada: Date;
    /** Titik & alamat yang dikirim warga untuk laporan ini (bisa beda beberapa meter dari titik aduan). */
    titik: { lat: number; lng: number };
    alamat: string | null;
    /** Pilihan warga saat melapor; null untuk data lama. */
    keparahan: number | null;
    kategoriNama: string | null;
  }>;
  riwayat: LangkahTimeline[];
  saranOpd: Array<{ id: string; nama: string; singkatan: string }>;
  /** Kandidat duplikat berstatus `terbuka` (dari penilaian AI saat warga lapor). Hanya untuk admin dan hanya saat aduan `menunggu_verifikasi`; selain itu `[]`. */
  kandidatDuplikat: Array<{
    id: string;
    aduanMirip: { id: string; kode: string; status: StatusAduan; fotoUrl: string | null };
    keyakinan: number;
    alasan: string;
  }>;
  /**
   * Laporan ulang tanpa foto sendiri (penilaian "belum beres" boleh tanpa foto): foto aduan asal sebagai
   * pengganti, dengan kode asalnya. null bila aduan punya foto sendiri atau bukan laporan ulang.
   */
  fotoAsal: { url: string; kode: string } | null;
  /** Aduan yang digantikan laporan ulang ini (`aduan_asal_id`), atau null. */
  aduanAsal: { id: string; kode: string; jenisUlang: "belum_beres" | "otomatis" | null } | null;
  /** Aduan baru dari penilaian "belum beres" atas aduan ini, terbaru dulu. */
  laporanUlang: Array<{ id: string; kode: string; status: StatusAduan; jenisUlang: "belum_beres" | "otomatis" | null }>;
  /** Ringkasan penilaian warga (angka saja). */
  tanggapan: RingkasanTanggapan;
  /** Pengembalian terakhir oleh OPD bila aduan kembali ke antrean verifikasi karena itu; selain itu null. */
  dikembalikan: { opdId: string | null; opdNama: string | null; alasan: string | null; pada: Date } | null;
  /** Kendala dari petugas. Hanya untuk operator (OPD-nya) dan admin; petugas tidak mendapat field ini. */
  kendala?: ItemKendala[];
};

/** Detail aduan untuk admin/operator/petugas (sesuai cakupan). Warga dan di luar cakupan: `null`. Tanpa data pelapor. */
export async function getDetailAduan(
  sesi: SesiPengguna,
  aduanId: string,
  deps: { urlFoto?: typeof urlFotoLaporan } = {},
): Promise<DetailAduan | null> {
  if (sesi.role === "warga") return null;
  const [a] = await db
    .select({
      id: aduan.id,
      kode: aduan.kode,
      status: aduan.status,
      kategoriId: kategori.id,
      kategoriKode: kategori.kode,
      kategoriNama: kategori.nama,
      kategoriHari: kategori.batasWaktuHari,
      keparahan: aduan.keparahan,
      skorPrioritas: aduan.skorPrioritas,
      alamat: aduan.alamat,
      lokasi: aduan.lokasi,
      kecamatanNama: kecamatan.nama,
      opdId: opd.id,
      opdNama: opd.nama,
      opdSingkatan: opd.singkatan,
      petugasId: profil.id,
      petugasNama: profil.nama,
      targetSelesai: aduan.targetSelesai,
      mulaiDikerjakanPada: aduan.mulaiDikerjakanPada,
      dibuatPada: aduan.dibuatPada,
      aduanAsalId: aduan.aduanAsalId,
      jenisUlang: aduan.jenisUlang,
    })
    .from(aduan)
    .innerJoin(kategori, eq(kategori.id, aduan.kategoriId))
    .leftJoin(kecamatan, eq(kecamatan.id, aduan.kecamatanId))
    .leftJoin(opd, eq(opd.id, aduan.opdId))
    .leftJoin(profil, eq(profil.id, aduan.petugasId))
    .where(and(eq(aduan.id, aduanId), cakupan(sesi)))
    .limit(1);
  if (!a) return null;

  const [lap, riwayat, saran, asal, ulang, ringkasan] = await Promise.all([
    db
      .select({
        kode: laporan.kode,
        peran: laporan.peran,
        deskripsi: laporan.deskripsi,
        fotoPath: laporan.fotoPath,
        hasilAi: laporan.hasilAi,
        dibuatPada: laporan.dibuatPada,
        lokasi: laporan.lokasi,
        alamat: laporan.alamat,
        keparahan: laporan.keparahan,
        kategoriNama: kategori.nama,
      })
      .from(laporan)
      .leftJoin(kategori, eq(kategori.id, laporan.kategoriId))
      .where(eq(laporan.aduanId, aduanId))
      .orderBy(asc(laporan.dibuatPada), asc(laporan.kode)),
    getTimelineAduan(sesi, aduanId),
    db
      .select({ id: opd.id, nama: opd.nama, singkatan: opd.singkatan })
      .from(opdKategori)
      .innerJoin(opd, eq(opd.id, opdKategori.opdId))
      .where(and(eq(opdKategori.kategoriId, a.kategoriId), eq(opd.aktif, true)))
      .orderBy(asc(opd.nama)),
    a.aduanAsalId
      ? db
          .select({ id: aduan.id, kode: aduan.kode })
          .from(aduan)
          .where(eq(aduan.id, a.aduanAsalId))
          .then((r) => (r[0] ? { ...r[0], jenisUlang: a.jenisUlang } : null))
      : Promise.resolve(null),
    db
      .select({ id: aduan.id, kode: aduan.kode, status: aduan.status, jenisUlang: aduan.jenisUlang })
      .from(aduan)
      .where(eq(aduan.aduanAsalId, aduanId))
      .orderBy(desc(aduan.dibuatPada), desc(aduan.id)),
    ringkasanTanggapan(aduanId),
  ]);
  const kendalaAduan =
    sesi.role === "admin" || sesi.role === "operator" ? await kendalaUntukAduan(aduanId) : undefined;
  const kandidat =
    sesi.role === "admin" && a.status === "menunggu_verifikasi"
      ? await db
          .select({
            id: kandidatDuplikat.id,
            keyakinan: kandidatDuplikat.keyakinan,
            alasan: kandidatDuplikat.alasan,
            miripId: aduan.id,
            miripKode: aduan.kode,
            miripStatus: aduan.status,
          })
          .from(kandidatDuplikat)
          .innerJoin(aduan, eq(aduan.id, kandidatDuplikat.aduanMiripId))
          .where(
            and(
              eq(kandidatDuplikat.aduanId, aduanId),
              eq(kandidatDuplikat.status, "terbuka"),
              sql`${aduan.status}::text not in (${nonaktifSql()})`,
            ),
          )
          .orderBy(desc(kandidatDuplikat.keyakinan), asc(kandidatDuplikat.dibuatPada))
      : [];
  const fotoMirip = kandidat.length
    ? await db
        .select({ aduanId: laporan.aduanId, fotoPath: laporan.fotoPath })
        .from(laporan)
        .where(and(inArray(laporan.aduanId, kandidat.map((k) => k.miripId)), eq(laporan.peran, "utama")))
        .orderBy(asc(laporan.dibuatPada))
    : [];
  const pathMirip = new Map<string, string | null>();
  for (const f of fotoMirip) if (f.aduanId && !pathMirip.has(f.aduanId)) pathMirip.set(f.aduanId, f.fotoPath);
  // Laporan ulang: laporan tanpa foto / jenis / keparahan sendiri memakai milik aduan asal (rantai).
  const perluAsal = !!a.aduanAsalId && lap.some((l) => !l.fotoPath);
  const pathAsal = perluAsal ? await pathFotoSebelumAduan(aduanId) : null;
  const jenisAsal =
    a.aduanAsalId && lap.some((l) => !bacaJenis(l.hasilAi)) ? await jenisKerusakanAduan(a.aduanAsalId) : null;
  let urls: Record<string, string> = {};
  try {
    urls = await (deps.urlFoto ?? urlFotoLaporan)(
      [...lap.map((l) => l.fotoPath), ...pathMirip.values(), pathAsal].filter((p): p is string => !!p),
    );
  } catch (e) {
    // Gagal membuat signed URL tidak boleh menggagalkan halaman: foto tampil kosong.
    console.error(`[getDetailAduan] gagal membuat URL foto: ${e instanceof Error ? e.name : typeof e}`);
  }

  // Sama dengan faktorLokasiSql: lokasi penting dengan tambahan skor terbesar yang radiusnya mencakup aduan.
  const titikAduan = sql`ST_SetSRID(ST_MakePoint(${a.lokasi.x}, ${a.lokasi.y}), 4326)`;
  const [lokPenting] = (await db.execute(sql`
    select lp.nama, lp.tambahan_skor, ST_Distance(${titikAduan}::geography, lp.lokasi::geography) as jarak_m
    from lokasi_penting lp
    where ST_DWithin(${titikAduan}::geography, lp.lokasi::geography, lp.radius_m)
    order by lp.tambahan_skor desc, jarak_m asc limit 1`)) as unknown as Array<{ nama: string; tambahan_skor: number; jarak_m: number }>;

  const [kembali] = (await db.execute(sql`
    select r.dari, r.catatan, r.dibuat_pada, p.opd_id, o.nama as opd_nama
    from riwayat_status r
    left join profil p on p.id = r.oleh
    left join opd o on o.id = p.opd_id
    where r.aduan_id = ${a.id}::uuid
    order by r.dibuat_pada desc limit 1`)) as unknown as Array<{ dari: string | null; catatan: string | null; dibuat_pada: string | Date; opd_id: string | null; opd_nama: string | null }>;
  const dikembalikan =
    a.status === "menunggu_verifikasi" && kembali?.dari === "didisposisikan"
      ? { opdId: kembali.opd_id, opdNama: kembali.opd_nama, alasan: kembali.catatan, pada: new Date(kembali.dibuat_pada) }
      : null;

  const faktorSkor = await bacaFaktorSkor(a.id);

  return {
    faktorSkor,
    dikembalikan,
    id: a.id,
    kode: a.kode,
    status: a.status,
    kategori: { id: a.kategoriId, kode: a.kategoriKode, nama: a.kategoriNama, batasWaktuHari: a.kategoriHari },
    lokasiPenting: lokPenting
      ? { nama: lokPenting.nama, jarakM: Math.round(Number(lokPenting.jarak_m)), faktor: Math.min(Number(lokPenting.tambahan_skor) / 30, 1) }
      : null,
    keparahan: a.keparahan,
    skorPrioritas: a.skorPrioritas,
    alamat: a.alamat,
    titik: { lat: a.lokasi.y, lng: a.lokasi.x },
    kecamatanNama: a.kecamatanNama,
    opd: a.opdId && a.opdNama && a.opdSingkatan
      ? { id: a.opdId, nama: a.opdNama, singkatan: a.opdSingkatan }
      : null,
    petugas: a.petugasId && a.petugasNama ? { id: a.petugasId, nama: a.petugasNama } : null,
    mulaiDikerjakanPada: a.mulaiDikerjakanPada,
    targetSelesai: a.targetSelesai,
    dibuatPada: a.dibuatPada,
    laporan: lap.map(({ fotoPath, lokasi, ...l }) => ({
      ...l,
      // Laporan ulang: jenis dan keparahan aduan asal mengisi laporan yang tidak punya miliknya sendiri.
      keparahan: a.aduanAsalId ? (l.keparahan ?? a.keparahan) : l.keparahan,
      hasilAi:
        jenisAsal && !bacaJenis(l.hasilAi)
          ? { ...(l.hasilAi && typeof l.hasilAi === "object" ? l.hasilAi : {}), sumber: "pelapor", jenisKerusakan: jenisAsal }
          : l.hasilAi,
      titik: { lat: lokasi.y, lng: lokasi.x },
      fotoUrl: fotoPath ? (urls[fotoPath] ?? null) : null,
    })),
    fotoAsal: pathAsal && urls[pathAsal] && asal ? { url: urls[pathAsal], kode: asal.kode } : null,
    riwayat: riwayat ?? [],
    saranOpd: saran,
    kandidatDuplikat: kandidat.map((k) => ({
      id: k.id,
      aduanMirip: {
        id: k.miripId,
        kode: k.miripKode,
        status: k.miripStatus,
        fotoUrl: pathMirip.has(k.miripId) ? (urls[pathMirip.get(k.miripId)!] ?? null) : null,
      },
      keyakinan: k.keyakinan,
      alasan: k.alasan,
    })),
    aduanAsal: asal,
    laporanUlang: ulang,
    tanggapan: ringkasan,
    ...(kendalaAduan ? { kendala: kendalaAduan } : {}),
  };
}

class OpdTidakAktifError extends Error {}

function pastikanAdmin(sesi: SesiPengguna): void {
  if (sesi.role !== "admin") throw new AksesDitolakError();
}

export type HasilDalAdmin = { ok: true } | { ok: false; pesan: string };

/**
 * Disposisikan aduan `menunggu_verifikasi` ke OPD aktif. `targetSelesai` bawaan = hari ini
 * (Asia/Jakarta) + `kategori.batas_waktu_hari`; aduan Kritis (skor >= `pengaturan.ambang_kritis`, dibaca di transaksi
 * setelah baris aduan terkunci) mendapat `ceil(batas/2)`, minimal 1 hari. `targetSelesai` eksplisit dari admin dipakai
 * apa adanya (aturan Kritis hanya untuk bawaan). Admin saja, selain itu `AksesDitolakError`.
 */
export async function disposisikanAduan(
  sesi: SesiPengguna,
  aduanId: string,
  input: { opdId: string; targetSelesai?: string; catatan?: string },
): Promise<HasilDalAdmin> {
  pastikanAdmin(sesi);
  const [o] = await db
    .select({ aktif: opd.aktif })
    .from(opd)
    .where(eq(opd.id, input.opdId))
    .limit(1);
  if (!o?.aktif) return { ok: false, pesan: "OPD tidak ditemukan atau nonaktif." };

  const hariIni = hariIniJakarta();
  const target = input.targetSelesai;
  if (target !== undefined) {
    if (target < hariIni) return { ok: false, pesan: "Target selesai tidak boleh di masa lalu." };
    if (target > tambahHari(hariIni, MAKS_HARI_TARGET)) return { ok: false, pesan: PESAN_TARGET_JAUH };
  }
  try {
    await ubahStatusAduan(
      { sesi },
      aduanId,
      "didisposisikan",
      input.catatan,
      { opdId: input.opdId, targetSelesai: target },
      async (tx) => {
        // Cek ulang di transaksi yang sama: `for share` serial dengan `aturAktifOpd` (`for update`).
        const [o2] = await tx
          .select({ aktif: opd.aktif })
          .from(opd)
          .where(eq(opd.id, input.opdId))
          .for("share");
        if (!o2?.aktif) throw new OpdTidakAktifError();
        // Target BAWAAN dihitung di sini, setelah baris aduan terkunci (`ubahStatusAduanTx`): skor dan batas
        // kategori konsisten dengan keadaan saat disposisi. Kritis (skor >= ambang kritis) mendapat setengah
        // batas kategori (`hariBatasDisposisi`). Target eksplisit admin tidak diubah.
        if (target !== undefined) return;
        const [[a], atur] = await Promise.all([
          tx
            .select({ skor: aduan.skorPrioritas, batas: kategori.batasWaktuHari })
            .from(aduan)
            .innerJoin(kategori, eq(kategori.id, aduan.kategoriId))
            .where(eq(aduan.id, aduanId)),
          bacaPengaturan(tx),
        ]);
        if (!a) return;
        await tx
          .update(aduan)
          .set({ targetSelesai: tambahHari(hariIni, hariBatasDisposisi(a.batas, a.skor, atur.ambang.kritis)) })
          .where(eq(aduan.id, aduanId));
      },
    );
  } catch (e) {
    if (e instanceof OpdTidakAktifError) return { ok: false, pesan: "OPD tidak ditemukan atau nonaktif." };
    throw e;
  }
  return { ok: true };
}

export const PESAN_SUDAH_DITERIMA = "OPD sudah menerima tugas ini, disposisi tidak bisa diubah. Minta OPD mengembalikannya bila salah tujuan.";

/**
 * Ubah disposisi: pindahkan aduan `didisposisikan` ke OPD lain SEBELUM OPD menerima tugas. Status dicek ulang di
 * transaksi setelah baris dikunci (`for update`), jadi balapan dengan operator yang menekan "terima" aman: yang
 * duluan menang. Riwayat dicatat sebagai didisposisikan -> didisposisikan (alasan wajib) agar muncul di timeline dan
 * Log Aktivitas. Target kosong = dihitung ulang seperti disposisi pertama. Admin saja.
 */
export async function ubahDisposisiAduan(
  sesi: SesiPengguna,
  aduanId: string,
  input: { opdId: string; targetSelesai?: string; alasan: string },
): Promise<HasilDalAdmin> {
  pastikanAdmin(sesi);
  const alasan = input.alasan.trim();
  if (alasan.length < 5) return { ok: false, pesan: "Alasan wajib diisi (minimal 5 karakter)." };
  const hariIni = hariIniJakarta();
  const target = input.targetSelesai;
  if (target !== undefined) {
    if (target < hariIni) return { ok: false, pesan: "Target selesai tidak boleh di masa lalu." };
    if (target > tambahHari(hariIni, MAKS_HARI_TARGET)) return { ok: false, pesan: PESAN_TARGET_JAUH };
  }
  return db.transaction(async (tx) => {
    const [a] = await tx
      .select({ status: aduan.status, opdId: aduan.opdId, skor: aduan.skorPrioritas, batas: kategori.batasWaktuHari })
      .from(aduan)
      .innerJoin(kategori, eq(kategori.id, aduan.kategoriId))
      .where(eq(aduan.id, aduanId))
      .for("update", { of: aduan });
    if (!a) return { ok: false, pesan: "Aduan tidak ditemukan." } as const;
    if (a.status !== "didisposisikan" || !a.opdId) return { ok: false, pesan: PESAN_SUDAH_DITERIMA } as const;
    if (a.opdId === input.opdId) return { ok: false, pesan: "Pilih OPD yang berbeda dari OPD saat ini." } as const;
    const [baru] = await tx.select({ aktif: opd.aktif, nama: opd.nama }).from(opd).where(eq(opd.id, input.opdId)).for("share");
    if (!baru?.aktif) return { ok: false, pesan: "OPD tidak ditemukan atau nonaktif." } as const;
    const [lama] = await tx.select({ nama: opd.nama }).from(opd).where(eq(opd.id, a.opdId));
    const atur = target === undefined ? await bacaPengaturan(tx) : null;
    const targetAkhir = target ?? tambahHari(hariIni, hariBatasDisposisi(a.batas, a.skor, atur!.ambang.kritis));
    const catatan = `Disposisi dipindah dari ${lama?.nama ?? "OPD sebelumnya"} ke ${baru.nama}. Alasan: ${alasan}`;
    await tx
      .update(aduan)
      .set({ opdId: input.opdId, targetSelesai: targetAkhir, diperbaruiPada: new Date() })
      .where(eq(aduan.id, aduanId));
    await tx.insert(riwayatStatus).values({ aduanId, dari: "didisposisikan", ke: "didisposisikan", oleh: sesi.id, catatan });
    await notifikasiDisposisiDipindah(tx, aduanId, a.opdId, alasan);
    await notifikasiStatusAduan(tx, aduanId, "didisposisikan", "didisposisikan", catatan);
    return { ok: true } as const;
  });
}

/** Tolak aduan: status `ditolak` dan semua laporannya `ditolak` dalam satu transaksi. Admin saja. */
export async function tolakAduan(
  sesi: SesiPengguna,
  aduanId: string,
  alasan: string,
): Promise<HasilDalAdmin> {
  pastikanAdmin(sesi);
  await ubahStatusAduan({ sesi }, aduanId, "ditolak", alasan, undefined, async (tx) => {
    await tx
      .update(laporan)
      .set({ statusLaporan: "ditolak", alasanTolak: alasan })
      .where(eq(laporan.aduanId, aduanId));
  });
  return { ok: true };
}

/** Koreksi kategori/keparahan, hanya saat `menunggu_verifikasi`; skor dihitung ulang. Admin saja. */
export async function koreksiAduan(
  sesi: SesiPengguna,
  aduanId: string,
  input: { kategoriKode?: KodeKategori; keparahan?: 1 | 2 | 3 | 4 | 5; jenisKerusakan?: string },
): Promise<HasilDalAdmin> {
  pastikanAdmin(sesi);
  return db.transaction(async (tx) => {
    const [a] = await tx
      .select({ status: aduan.status, kode: aduan.kode })
      .from(aduan)
      .where(eq(aduan.id, aduanId))
      .for("update");
    if (!a) throw new AksesDitolakError();
    if (a.status !== "menunggu_verifikasi") {
      return { ok: false as const, pesan: "Koreksi hanya untuk aduan yang menunggu verifikasi." };
    }
    const set: { kategoriId?: string; keparahan?: number; diperbaruiPada: Date } = {
      diperbaruiPada: new Date(),
    };
    if (input.kategoriKode) {
      const [k] = await tx
        .select({ id: kategori.id })
        .from(kategori)
        .where(eq(kategori.kode, input.kategoriKode))
        .limit(1);
      if (!k) return { ok: false as const, pesan: "Kategori tidak ditemukan." };
      set.kategoriId = k.id;
    }
    if (input.keparahan !== undefined) set.keparahan = input.keparahan;
    await tx.update(aduan).set(set).where(eq(aduan.id, aduanId));
    if (input.jenisKerusakan) {
      // Jenis kerusakan hidup di hasil AI laporan utama; tebakan asli AI disimpan sekali di `jenisKerusakanAi`.
      // Laporan manual (hasil_ai null, AI tidak pernah berjalan) dimulai dari objek kosong agar koreksi tetap tersimpan.
      await tx.execute(sql`
        update laporan set hasil_ai = jsonb_set(
          case when coalesce(hasil_ai, '{}'::jsonb) ? 'jenisKerusakanAi' then coalesce(hasil_ai, '{}'::jsonb)
               else jsonb_set(coalesce(hasil_ai, '{}'::jsonb), '{jenisKerusakanAi}', coalesce(hasil_ai -> 'jenisKerusakan', 'null'::jsonb)) end,
          '{jenisKerusakan}', to_jsonb(${input.jenisKerusakan}::text))
        where aduan_id = ${aduanId}::uuid and peran = 'utama'
          and (hasil_ai is null or jsonb_typeof(hasil_ai) = 'object')`);
    }
    await hitungUlangSkor(tx, aduanId);
    await catatAktivitas(tx, {
      pelaku: sesi,
      tindakan: "koreksi_aduan",
      objek: { jenis: "aduan", id: aduanId, label: a.kode },
      rincian: { kategori: input.kategoriKode, keparahan: input.keparahan, jenisKerusakan: input.jenisKerusakan },
    });
    return { ok: true as const };
  });
}

/** `jenisKerusakan` dari `hasil_ai` (camelCase baru atau snake_case seed lama), atau null. */
function bacaJenis(hasilAi: unknown): string | null {
  if (!hasilAi || typeof hasilAi !== "object") return null;
  const o = hasilAi as Record<string, unknown>;
  const j = o.jenisKerusakan ?? o.jenis_kerusakan;
  return typeof j === "string" && j.trim() ? j : null;
}

/** Jenis kerusakan sebuah aduan: dari laporan utama dulu, lalu laporan tertua yang punya jenis. */
export async function jenisKerusakanAduan(aduanId: string): Promise<string | null> {
  const [r] = await db
    .select({ jenis: sql<string | null>`coalesce(${laporan.hasilAi} ->> 'jenisKerusakan', ${laporan.hasilAi} ->> 'jenis_kerusakan')` })
    .from(laporan)
    .where(
      and(
        eq(laporan.aduanId, aduanId),
        sql`coalesce(${laporan.hasilAi} ->> 'jenisKerusakan', ${laporan.hasilAi} ->> 'jenis_kerusakan') is not null`,
      ),
    )
    .orderBy(sql`(${laporan.peran} = 'utama') desc`, asc(laporan.dibuatPada))
    .limit(1);
  return r?.jenis ?? null;
}
