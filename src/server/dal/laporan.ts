import "server-only";
import { and, asc, count, countDistinct, desc, eq, gte, inArray, isNotNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { aduan, kategori, laporan, profil, riwayatStatus } from "@/db/schema";
import type { KodeKategori } from "@/domain/kategori";
import { formatKodeAduan, formatKodeLaporan } from "@/domain/kode";
import { hitungSkorPrioritas } from "@/domain/prioritas";
import type { StatusAduan } from "@/domain/status";
import type { Role } from "@/lib/role";
import { ALASAN_TOLAK_BAWAAN, type HasilAi } from "@/server/ai/analisis-laporan";
import type { SesiPengguna } from "@/server/auth";
import { STATUS_NONAKTIF, type Transaksi, cariAduanDalamRadius, getAduan } from "@/server/dal/aduan";
import { bacaPengaturan } from "@/server/dal/pengaturan";

export type InputLaporan = {
  fotoPath: string;
  titik: { lat: number; lng: number };
  alamat: string | null;
  deskripsi: string;
  kategoriKode: KodeKategori;
  keparahan: 1 | 2 | 3 | 4 | 5;
  hasilAi: HasilAi | null;
};

function tahunJakarta(): number {
  return Number(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
    }).format(new Date()),
  );
}

async function nextval(
  tx: Transaksi,
  seq: "kode_aduan_seq" | "kode_laporan_seq",
): Promise<number> {
  const r = await tx.execute<{ n: string }>(
    sql`select nextval(${seq}::regclass)::text as n`,
  );
  return Number(r[0].n);
}

async function kodeLaporanBaru(tx: Transaksi): Promise<string> {
  return formatKodeLaporan(
    tahunJakarta(),
    await nextval(tx, "kode_laporan_seq"),
  );
}

/** Hitung ulang dan simpan `aduan.skor_prioritas`. Dipanggil di dalam transaksi. */
export async function hitungUlangSkor(
  tx: Transaksi,
  aduanId: string,
): Promise<number> {
  const { bobot } = await bacaPengaturan(tx);
  const [a] = await tx
    .select({
      keparahan: aduan.keparahan,
      umurHari: sql<number>`floor(extract(epoch from (now() - ${aduan.dibuatPada})) / 86400)`,
      // Nama tabel ditulis manual: Drizzle membuang nama tabel dari kolom pada select satu tabel,
      // jadi `${aduan.lokasi}` di subquery ini akan terikat ke `lp.lokasi` (selalu true).
      dekat: sql<boolean>`exists (
        select 1 from lokasi_penting lp
        where ST_DWithin("aduan"."lokasi"::geography, lp.lokasi::geography, lp.radius_m))`,
    })
    .from(aduan)
    .where(eq(aduan.id, aduanId));
  if (!a) throw new Error(`Aduan tidak ditemukan: ${aduanId}`);
  const [{ n }] = await tx
    .select({ n: countDistinct(laporan.pelaporId) })
    .from(laporan)
    .where(eq(laporan.aduanId, aduanId));
  const skor = hitungSkorPrioritas(
    {
      keparahan: a.keparahan as 1 | 2 | 3 | 4 | 5,
      dekatLokasiPenting: a.dekat,
      jumlahPelapor: Number(n),
      umurHari: Math.max(Number(a.umurHari), 0),
    },
    bobot,
  );
  await tx
    .update(aduan)
    .set({ skorPrioritas: skor })
    .where(eq(aduan.id, aduanId));
  return skor;
}

async function idKategori(tx: Transaksi, kode: KodeKategori): Promise<string> {
  const [k] = await tx
    .select({ id: kategori.id })
    .from(kategori)
    .where(eq(kategori.kode, kode));
  if (!k) throw new Error(`Kategori tidak ditemukan: ${kode}`);
  return k.id;
}

/**
 * Buat aduan baru + riwayat `null -> menunggu_verifikasi` (oleh sistem), tautkan laporan
 * lewat `tautkanLaporan`, lalu hitung skor. Dipakai `buatLaporanBaru` dan `jadikanAduanDariLaporan`.
 */
async function buatAduanBaru(
  tx: Transaksi,
  data: {
    kategoriId: string;
    keparahan: number;
    lokasi: { x: number; y: number };
    alamat: string | null;
  },
  tautkanLaporan: (aduanId: string) => Promise<void>,
): Promise<{ id: string; kode: string }> {
  const kode = formatKodeAduan(await nextval(tx, "kode_aduan_seq"));
  const [a] = await tx
    .insert(aduan)
    .values({
      kode,
      kategoriId: data.kategoriId,
      keparahan: data.keparahan,
      status: "menunggu_verifikasi",
      lokasi: data.lokasi,
      alamat: data.alamat,
    })
    .returning({ id: aduan.id });
  await tx
    .insert(riwayatStatus)
    .values({ aduanId: a.id, dari: null, ke: "menunggu_verifikasi", oleh: null });
  await tautkanLaporan(a.id);
  await hitungUlangSkor(tx, a.id);
  return { id: a.id, kode };
}

export async function buatLaporanBaru(
  sesi: SesiPengguna,
  input: InputLaporan,
): Promise<{
  laporanKode: string;
  aduan: { id: string; kode: string } | null;
}> {
  return db.transaction(async (tx) => {
    const kategoriId = await idKategori(tx, input.kategoriKode);
    const lokasi = { x: input.titik.lng, y: input.titik.lat };
    const dasar = {
      pelaporId: sesi.id,
      peran: "utama" as const,
      fotoPath: input.fotoPath,
      lokasi,
      alamat: input.alamat,
      deskripsi: input.deskripsi,
      kategoriId,
      keparahan: input.keparahan,
      hasilAi: input.hasilAi,
    };
    const kode = await kodeLaporanBaru(tx);

    if (input.hasilAi === null) {
      await tx
        .insert(laporan)
        .values({ ...dasar, kode, aduanId: null, statusLaporan: "menunggu_ai" });
      return { laporanKode: kode, aduan: null };
    }

    const a = await buatAduanBaru(
      tx,
      { kategoriId, keparahan: input.keparahan, lokasi, alamat: input.alamat },
      async (aduanId) => {
        await tx
          .insert(laporan)
          .values({ ...dasar, kode, aduanId, statusLaporan: "jadi_aduan" });
      },
    );
    return { laporanKode: kode, aduan: a };
  });
}

export async function dukungAduan(
  sesi: SesiPengguna,
  aduanId: string,
  input: Omit<InputLaporan, "kategoriKode" | "keparahan">,
): Promise<
  | { ok: true; laporanKode: string; aduanKode: string }
  | { ok: false; pesan: string }
> {
  return db.transaction(async (tx) => {
    const [a] = await tx
      .select({ kode: aduan.kode, status: aduan.status })
      .from(aduan)
      .where(eq(aduan.id, aduanId))
      .for("update");
    if (!a || STATUS_NONAKTIF.includes(a.status)) {
      return {
        ok: false as const,
        pesan: "Aduan ini sudah tidak menerima dukungan.",
      };
    }

    const { radiusDuplikatM } = await bacaPengaturan(tx);
    const titik = sql`ST_SetSRID(ST_MakePoint(${input.titik.lng}, ${input.titik.lat}), 4326)::geography`;
    const [dekat] = await tx
      .select({
        ok: sql<boolean>`ST_DWithin(${aduan.lokasi}::geography, ${titik}, ${radiusDuplikatM})`,
      })
      .from(aduan)
      .where(eq(aduan.id, aduanId));
    if (!dekat?.ok) {
      return {
        ok: false as const,
        pesan: "Lokasi Anda terlalu jauh dari aduan ini.",
      };
    }

    const [sudah] = await tx
      .select({ id: laporan.id })
      .from(laporan)
      .where(and(eq(laporan.aduanId, aduanId), eq(laporan.pelaporId, sesi.id)))
      .limit(1);
    if (sudah)
      return { ok: false as const, pesan: "Anda sudah melaporkan aduan ini." };

    const kode = await kodeLaporanBaru(tx);
    await tx.insert(laporan).values({
      kode,
      aduanId,
      pelaporId: sesi.id,
      peran: "pendukung",
      fotoPath: input.fotoPath,
      lokasi: { x: input.titik.lng, y: input.titik.lat },
      alamat: input.alamat,
      deskripsi: input.deskripsi,
      hasilAi: input.hasilAi,
      statusLaporan: "digabung",
    });
    await hitungUlangSkor(tx, aduanId);
    return { ok: true as const, laporanKode: kode, aduanKode: a.kode };
  });
}

/** Jumlah laporan warga ini sejak `sejak` (untuk anti-spam). */
export async function hitungLaporanSejak(
  sesi: SesiPengguna,
  sejak: Date,
): Promise<number> {
  const [{ n }] = await db
    .select({ n: count() })
    .from(laporan)
    .where(and(eq(laporan.pelaporId, sesi.id), gte(laporan.dibuatPada, sejak)));
  return Number(n);
}

export type AduanDekat = {
  id: string;
  kode: string;
  kategoriNama: string;
  status: StatusAduan;
  alamat: string | null;
  jarakM: number;
  jumlahPelapor: number;
};

/** Aduan aktif dalam radius titik (urut jarak) untuk cek duplikat. Tanpa identitas pelapor. */
export async function listAduanDekat(
  titik: { lat: number; lng: number },
  radiusM: number,
): Promise<AduanDekat[]> {
  const dekat = await cariAduanDalamRadius(titik, radiusM, { statusAktifSaja: true });
  if (dekat.length === 0) return [];
  const ids = dekat.map((d) => d.id);
  const [rincian, jumlah] = await Promise.all([
    db
      .select({
        id: aduan.id,
        kode: aduan.kode,
        status: aduan.status,
        alamat: aduan.alamat,
        kategoriNama: kategori.nama,
      })
      .from(aduan)
      .innerJoin(kategori, eq(kategori.id, aduan.kategoriId))
      .where(inArray(aduan.id, ids)),
    db
      .select({ aduanId: laporan.aduanId, n: count() })
      .from(laporan)
      .where(inArray(laporan.aduanId, ids))
      .groupBy(laporan.aduanId),
  ]);
  const byId = new Map(rincian.map((r) => [r.id, r]));
  const n = new Map(jumlah.map((j) => [j.aduanId, Number(j.n)]));
  return dekat.flatMap((d) => {
    const r = byId.get(d.id);
    if (!r) return [];
    return [
      {
        id: r.id,
        kode: r.kode,
        kategoriNama: r.kategoriNama,
        status: r.status,
        alamat: r.alamat,
        jarakM: d.jarakM,
        jumlahPelapor: n.get(d.id) ?? 0,
      },
    ];
  });
}

export type StatusLaporan = (typeof laporan.$inferSelect)["statusLaporan"];

export type LaporanSaya = {
  kode: string;
  peran: "utama" | "pendukung";
  statusLaporan: StatusLaporan;
  alasanTolak: string | null;
  dibuatPada: Date;
  aduan: {
    id: string;
    kode: string;
    status: StatusAduan;
    kategoriNama: string;
    alamat: string | null;
  } | null;
};

const BATAS_LAPORAN_SAYA = 100;

/** Laporan milik warga ini (terbaru dulu, maks 100) beserta ringkasan aduannya. */
export async function listLaporanSaya(sesi: SesiPengguna): Promise<LaporanSaya[]> {
  const baris = await db
    .select({
      kode: laporan.kode,
      peran: laporan.peran,
      statusLaporan: laporan.statusLaporan,
      alasanTolak: laporan.alasanTolak,
      dibuatPada: laporan.dibuatPada,
      aduanId: aduan.id,
      aduanKode: aduan.kode,
      aduanStatus: aduan.status,
      aduanAlamat: aduan.alamat,
      kategoriNama: kategori.nama,
    })
    .from(laporan)
    .leftJoin(aduan, eq(aduan.id, laporan.aduanId))
    .leftJoin(kategori, eq(kategori.id, aduan.kategoriId))
    .where(eq(laporan.pelaporId, sesi.id))
    .orderBy(desc(laporan.dibuatPada))
    .limit(BATAS_LAPORAN_SAYA);
  return baris.map((b) => ({
    kode: b.kode,
    peran: b.peran,
    statusLaporan: b.statusLaporan,
    alasanTolak: b.alasanTolak,
    dibuatPada: b.dibuatPada,
    aduan:
      b.aduanId && b.aduanKode && b.aduanStatus && b.kategoriNama
        ? {
            id: b.aduanId,
            kode: b.aduanKode,
            status: b.aduanStatus,
            kategoriNama: b.kategoriNama,
            alamat: b.aduanAlamat,
          }
        : null,
  }));
}

export type LangkahTimeline = {
  dari: StatusAduan | null;
  ke: StatusAduan;
  catatan: string | null;
  olehRole: Role | null;
  dibuatPada: Date;
};

/** Riwayat status aduan (lama ke baru). `null` jika aduan di luar cakupan sesi. Tanpa id/nama pelaku. */
export async function getTimelineAduan(
  sesi: SesiPengguna,
  aduanId: string,
): Promise<LangkahTimeline[] | null> {
  if (!(await getAduan(sesi, aduanId))) return null;
  return db
    .select({
      dari: riwayatStatus.dari,
      ke: riwayatStatus.ke,
      catatan: riwayatStatus.catatan,
      olehRole: profil.role,
      dibuatPada: riwayatStatus.dibuatPada,
    })
    .from(riwayatStatus)
    .leftJoin(profil, eq(profil.id, riwayatStatus.oleh))
    .where(eq(riwayatStatus.aduanId, aduanId))
    .orderBy(asc(riwayatStatus.dibuatPada), asc(riwayatStatus.ke));
}

/** Laporan `menunggu_ai` (terlama dulu) untuk diproses ulang oleh cron. Internal. */
export async function listLaporanMenungguAi(limit: number): Promise<
  Array<{
    id: string;
    kode: string;
    fotoPath: string;
    pelaporId: string;
    titik: { lat: number; lng: number };
    alamat: string | null;
    deskripsi: string | null;
  }>
> {
  const baris = await db
    .select({
      id: laporan.id,
      kode: laporan.kode,
      fotoPath: laporan.fotoPath,
      pelaporId: laporan.pelaporId,
      lokasi: laporan.lokasi,
      alamat: laporan.alamat,
      deskripsi: laporan.deskripsi,
    })
    .from(laporan)
    // Laporan tanpa foto tidak dianalisis AI (tidak pernah menunggu_ai); jaga di SQL juga.
    .where(and(eq(laporan.statusLaporan, "menunggu_ai"), isNotNull(laporan.fotoPath)))
    .orderBy(asc(laporan.percobaanAi), asc(laporan.dibuatPada))
    .limit(limit);
  return baris.map(({ lokasi, fotoPath, ...b }) => ({
    ...b,
    fotoPath: fotoPath as string,
    titik: { lat: lokasi.y, lng: lokasi.x },
  }));
}

/**
 * Proses laporan `menunggu_ai` dengan hasil AI: tolak bila tidak relevan, selain itu buat aduan
 * (kategori dan keparahan dari pilihan warga di kolom laporan). Idempoten lewat `for update`.
 */
export async function jadikanAduanDariLaporan(
  laporanId: string,
  hasil: HasilAi,
): Promise<{ aduanKode: string } | { ditolak: true }> {
  return db.transaction(async (tx) => {
    const [l] = await tx
      .select({
        statusLaporan: laporan.statusLaporan,
        aduanId: laporan.aduanId,
        lokasi: laporan.lokasi,
        alamat: laporan.alamat,
        kategoriId: laporan.kategoriId,
        keparahan: laporan.keparahan,
      })
      .from(laporan)
      .where(eq(laporan.id, laporanId))
      .for("update");
    if (!l) throw new Error(`Laporan tidak ditemukan: ${laporanId}`);

    if (l.statusLaporan !== "menunggu_ai") {
      if (l.aduanId) {
        const [a] = await tx
          .select({ kode: aduan.kode })
          .from(aduan)
          .where(eq(aduan.id, l.aduanId));
        return { aduanKode: a.kode };
      }
      if (l.statusLaporan === "ditolak") return { ditolak: true as const };
      throw new Error(`Laporan ${laporanId} berstatus ${l.statusLaporan} tanpa aduan`);
    }

    if (!hasil.relevan) {
      await tx
        .update(laporan)
        .set({ statusLaporan: "ditolak", alasanTolak: hasil.alasanTolak ?? ALASAN_TOLAK_BAWAAN, hasilAi: hasil })
        .where(eq(laporan.id, laporanId));
      return { ditolak: true as const };
    }

    const a = await buatAduanBaru(
      tx,
      {
        // Pilihan warga; saran AI hanya cadangan untuk baris lama tanpa kolom ini.
        kategoriId: l.kategoriId ?? (await idKategori(tx, hasil.kategoriKode)),
        keparahan: l.keparahan ?? hasil.keparahan,
        lokasi: l.lokasi,
        alamat: l.alamat,
      },
      async (aduanId) => {
        await tx
          .update(laporan)
          .set({ aduanId, statusLaporan: "jadi_aduan", hasilAi: hasil })
          .where(eq(laporan.id, laporanId));
      },
    );
    return { aduanKode: a.kode };
  });
}

/**
 * Jalankan `fn` hanya bila tidak ada run cron lain yang sedang berjalan (kunci advisory
 * transaksional). `null` jika run lain aktif, supaya Gemini tidak dipanggil dua kali.
 */
export async function denganKunciCronAi<T>(fn: () => Promise<T>): Promise<T | null> {
  return db.transaction(async (tx) => {
    const [{ ok }] = await tx.execute<{ ok: boolean }>(
      sql`select pg_try_advisory_xact_lock(hashtextextended('aduhai:cron:proses-ai', 0)) as ok`,
    );
    return ok ? fn() : null;
  });
}

/** Tolak laporan `menunggu_ai` yang tidak mungkin diproses (mis. foto hilang). Idempoten: `false` bila sudah bukan `menunggu_ai`. */
export async function tolakLaporanMenungguAi(laporanId: string, alasan: string): Promise<boolean> {
  const r = await db
    .update(laporan)
    .set({ statusLaporan: "ditolak", alasanTolak: alasan })
    .where(and(eq(laporan.id, laporanId), eq(laporan.statusLaporan, "menunggu_ai")))
    .returning({ id: laporan.id });
  return r.length > 0;
}

/** Catat satu percobaan analisis AI yang gagal; mengembalikan jumlah terbaru (null bila bukan `menunggu_ai`). */
export async function catatPercobaanAiGagal(laporanId: string): Promise<number | null> {
  const r = await db
    .update(laporan)
    .set({ percobaanAi: sql`${laporan.percobaanAi} + 1` })
    .where(and(eq(laporan.id, laporanId), eq(laporan.statusLaporan, "menunggu_ai")))
    .returning({ n: laporan.percobaanAi });
  return r.length > 0 ? r[0].n : null;
}
