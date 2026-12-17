import "server-only";
import { notifikasiAduanBaru, notifikasiLaporanDitolak } from "@/server/dal/notifikasi";
import { type SQL, and, asc, count, countDistinct, desc, eq, gte, inArray, isNotNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { catatanTimelineWarga } from "@/domain/timeline-warga";
import { aduan, kategori, laporan, profil, riwayatStatus } from "@/db/schema";
import type { KodeKategori } from "@/domain/kategori";
import { formatKodeAduan, formatKodeLaporan } from "@/domain/kode";
import { hitungSkorPrioritas } from "@/domain/prioritas";
import type { StatusAduan } from "@/domain/status";
import type { Role } from "@/lib/role";
import { ALASAN_TOLAK_BAWAAN, type HasilAi } from "@/server/ai/analisis-laporan";

/** Isian manual warga (tanpa AI) yang disimpan di kolom `hasil_ai`; `sumber` membedakannya dari hasil AI. */
export type IsianPelapor = { sumber: "pelapor"; jenisKerusakan: string };
import type { SesiPengguna } from "@/server/auth";
import { cariAduanAsalOtomatis } from "@/server/dal/laporan-ulang";
import { STATUS_NONAKTIF, type Transaksi, cariAduanDalamRadius, getAduan } from "@/server/dal/aduan";
import { bacaPengaturan } from "@/server/dal/pengaturan";

export type InputLaporan = {
  fotoPath: string;
  titik: { lat: number; lng: number };
  alamat: string | null;
  deskripsi: string;
  kategoriKode: KodeKategori;
  keparahan: 1 | 2 | 3 | 4 | 5;
  hasilAi: HasilAi | IsianPelapor | null;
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

/**
 * SATU sumber faktor lokasi penting (0..1): `max(tambahan_skor)` lokasi penting yang radiusnya mencakup titik aduan, ÷ 30
 * (0 bila tidak ada). Dipakai `hitungUlangSkor` (per aduan) dan `hitungUlangSkorAktif` (set-based).
 * `lokAduan` = ekspresi kolom geometry aduan (ditulis manual, mis. `"aduan"."lokasi"` atau `a.lokasi`; Drizzle membuang nama tabel).
 * Prefilter `&&` + `ST_Expand` memakai indeks GiST `lokasi_penting_lokasi_gist`: kotak selebar radius lokasi terbesar x 1,01
 * (margin untuk beda panjang derajat lintang, lihat `cariAduanAsalOtomatis`), lalu `ST_DWithin(geography)` memberi jarak tepat.
 */
export function faktorLokasiSql(lokAduan: SQL): SQL {
  return sql`(coalesce((
    select max(lp.tambahan_skor) from lokasi_penting lp
    where lp.lokasi && ST_Expand(${lokAduan}, (select coalesce(max(m.radius_m), 0) from lokasi_penting m)::float8 * 1.01
        / (111320 * greatest(cos(radians(ST_Y(${lokAduan}))), 0.1)))
      and ST_DWithin(${lokAduan}::geography, lp.lokasi::geography, lp.radius_m)), 0)::float8 / 30)`;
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
      // Nama tabel ditulis manual: Drizzle membuang nama tabel dari kolom pada select satu tabel.
      faktor: sql<number>`${faktorLokasiSql(sql.raw('"aduan"."lokasi"'))}`,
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
      faktorLokasi: Number(a.faktor),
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

/**
 * Hitung ulang skor SEMUA aduan aktif (bukan `STATUS_NONAKTIF`) dalam satu `UPDATE ... FROM`, dengan bobot terkini dan
 * rumus yang sama dengan `hitungSkorPrioritas` (urutan operasi double identik; pembulatan setengah ke atas).
 * Dipanggil di transaksi yang sama dengan perubahan bobot atau lokasi penting. Mengembalikan jumlah aduan yang skornya berubah.
 */
export async function hitungUlangSkorAktif(tx: Transaksi): Promise<number> {
  const nonaktif = sql.join(STATUS_NONAKTIF.map((st) => sql`${st}`), sql`, `);
  // 1) Serialkan hitung ulang massal (simpan bobot vs ubah lokasi): tanpa ini bobot basi bisa menimpa yang baru.
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext('aduhai:hitung-ulang-skor'))`);
  // 2) Kunci baris aktif dalam urutan id dengan `for no key update`: bentrok dengan `for update` yang dipakai penulis lain
  //    (dukungAduan/ubahStatusAduan/gabungkanAduan/dst., semuanya `for update`), sehingga mereka selesai dulu dan pernyataan
  //    UPDATE di bawah (snapshot baru) melihat hasilnya. Berbeda dari `for update`, kunci ini tidak memblokir sisipan anak
  //    yang hanya menahan `for key share` lewat FK (laporan, riwayat_status, bukti), jadi aduan baru tidak menunggu.
  await tx.execute(sql`select id from aduan where status::text not in (${nonaktif}) order by id for no key update`);
  // 3) Bobot dibaca SETELAH kunci.
  const { bobot } = await bacaPengaturan(tx);
  const total = bobot.keparahan + bobot.lokasiPenting + bobot.pelapor + bobot.umur;
  if (!(total > 0)) throw new Error("Jumlah bobot prioritas harus lebih dari 0");
  const r = await tx.execute<{ n: number }>(sql`
    with hitung as (
      select b.id, floor(100::float8 * (
          ${bobot.keparahan}::float8 * ((b.keparahan - 1)::float8 / 4)
        + ${bobot.lokasiPenting}::float8 * b.faktor
        + ${bobot.pelapor}::float8 * least((b.pelapor - 1)::float8 / 4, 1::float8)
        + ${bobot.umur}::float8 * least(greatest(b.umur_hari, 0::float8) / 14, 1::float8)
      ) / ${total}::float8 + 0.5)::smallint as skor
      from (
        select a.id, a.keparahan, a.skor_prioritas,
          ${faktorLokasiSql(sql.raw("a.lokasi"))} as faktor,
          (select count(distinct l.pelapor_id) from laporan l where l.aduan_id = a.id)::float8 as pelapor,
          floor((extract(epoch from (now() - a.dibuat_pada)) / 86400)::float8) as umur_hari
        from aduan a
        where a.status::text not in (${nonaktif})
      ) b
    ), u as (
      update aduan set skor_prioritas = hitung.skor
      from hitung
      where aduan.id = hitung.id and aduan.skor_prioritas is distinct from hitung.skor
      returning 1
    )
    select count(*)::int as n from u`);
  return Number(r[0]?.n ?? 0);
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
    kecamatanId?: string | null;
  } & TautanUlang,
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
      kecamatanId: data.kecamatanId,
      aduanAsalId: data.aduanAsalId,
      jenisUlang: data.aduanAsalId ? (data.jenisUlang ?? "belum_beres") : null,
    })
    .returning({ id: aduan.id });
  await tx
    .insert(riwayatStatus)
    .values({ aduanId: a.id, dari: null, ke: "menunggu_verifikasi", oleh: null });
  await tautkanLaporan(a.id);
  await hitungUlangSkor(tx, a.id);
  await notifikasiAduanBaru(tx, a.id);
  return { id: a.id, kode };
}

/** Aduan asal dan jenis ulang selalu bersama (constraint `aduan_jenis_ulang_asal`). */
export type TautanUlang =
  | { aduanAsalId?: undefined; jenisUlang?: undefined }
  | { aduanAsalId: string; jenisUlang: "belum_beres" | "otomatis" };

export type DataLaporanAduan = {
  pelaporId: string;
  kategoriId: string;
  keparahan: number;
  lokasi: { x: number; y: number };
  alamat: string | null;
  deskripsi: string;
  fotoPath: string | null;
  hasilAi: HasilAi | IsianPelapor | null;
  /** Hanya laporan ulang: disalin dari / menunjuk aduan asal. */
  kecamatanId?: string | null;
} & TautanUlang;

/**
 * Laporan utama (`jadi_aduan`) + aduan baru `menunggu_verifikasi`, riwayat sistem, dan skor, di transaksi
 * pemanggil. Dipakai `buatLaporanBaru` dan laporan ulang (`catatTanggapan`).
 */
export async function buatAduanDenganLaporanTx(
  tx: Transaksi,
  data: DataLaporanAduan,
): Promise<{ laporan: { id: string; kode: string }; aduan: { id: string; kode: string } }> {
  const { kecamatanId, aduanAsalId, jenisUlang, ...dasar } = data;
  const ulang: TautanUlang = aduanAsalId ? { aduanAsalId, jenisUlang: jenisUlang ?? "belum_beres" } : {};
  const kode = await kodeLaporanBaru(tx);
  let laporanId = "";
  const a = await buatAduanBaru(
    tx,
    {
      kategoriId: data.kategoriId,
      keparahan: data.keparahan,
      lokasi: data.lokasi,
      alamat: data.alamat,
      kecamatanId,
      ...ulang,
    },
    async (aduanId) => {
      const [l] = await tx
        .insert(laporan)
        .values({ ...dasar, kode, aduanId, peran: "utama", statusLaporan: "jadi_aduan" })
        .returning({ id: laporan.id });
      laporanId = l.id;
    },
  );
  return { laporan: { id: laporanId, kode }, aduan: a };
}

/** Id laporan warga ini pada aduan itu (utama dulu, lalu terlama); `null` bila belum melapor. */
export async function laporanWargaDiAduanTx(
  tx: Transaksi,
  aduanId: string,
  wargaId: string,
): Promise<string | null> {
  const [l] = await tx
    .select({ id: laporan.id })
    .from(laporan)
    .where(and(eq(laporan.aduanId, aduanId), eq(laporan.pelaporId, wargaId)))
    .orderBy(sql`(${laporan.peran} = 'utama') desc`, asc(laporan.dibuatPada), asc(laporan.id))
    .limit(1);
  return l?.id ?? null;
}

/**
 * Laporan `pendukung`/`digabung` pada aduan yang SUDAH dikunci pemanggil (`for update`), lalu hitung ulang
 * skor. Pemanggil memastikan aduan aktif dan warga belum melapor (`laporanWargaDiAduanTx`).
 */
export async function tambahPendukungTx(
  tx: Transaksi,
  data: Pick<DataLaporanAduan, "pelaporId" | "lokasi" | "alamat" | "deskripsi" | "fotoPath" | "hasilAi"> & {
    aduanId: string;
    keparahan?: number | null;
  },
): Promise<{ id: string; kode: string }> {
  const kode = await kodeLaporanBaru(tx);
  const [l] = await tx
    .insert(laporan)
    .values({ ...data, kode, peran: "pendukung", statusLaporan: "digabung" })
    .returning({ id: laporan.id });
  await hitungUlangSkor(tx, data.aduanId);
  return { id: l.id, kode };
}

export async function buatLaporanBaru(
  sesi: SesiPengguna,
  input: InputLaporan,
): Promise<{
  laporanKode: string;
  aduan: { id: string; kode: string };
}> {
  return db.transaction(async (tx) => {
    const kategoriId = await idKategori(tx, input.kategoriKode);
    const lokasi = { x: input.titik.lng, y: input.titik.lat };
    const dasar = {
      pelaporId: sesi.id,
      fotoPath: input.fotoPath,
      lokasi,
      alamat: input.alamat,
      deskripsi: input.deskripsi,
      kategoriId,
      keparahan: input.keparahan,
      hasilAi: input.hasilAi,
    };

    // Laporan biasa dekat aduan yang baru selesai: tautkan otomatis sebagai laporan ulang.
    const asalOtomatis = await cariAduanAsalOtomatis(tx, { kategoriId, titik: input.titik });
    const h = await buatAduanDenganLaporanTx(
      tx,
      asalOtomatis ? { ...dasar, aduanAsalId: asalOtomatis, jenisUlang: "otomatis" } : dasar,
    );
    return { laporanKode: h.laporan.kode, aduan: h.aduan };
  });
}

export async function dukungAduan(
  sesi: SesiPengguna,
  aduanId: string,
  input: Omit<InputLaporan, "kategoriKode" | "keparahan"> & { keparahan?: 1 | 2 | 3 | 4 | 5 | null },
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

    if (await laporanWargaDiAduanTx(tx, aduanId, sesi.id))
      return { ok: false as const, pesan: "Anda sudah melaporkan aduan ini." };

    const l = await tambahPendukungTx(tx, {
      aduanId,
      pelaporId: sesi.id,
      fotoPath: input.fotoPath,
      lokasi: { x: input.titik.lng, y: input.titik.lat },
      alamat: input.alamat,
      deskripsi: input.deskripsi,
      hasilAi: input.hasilAi,
      keparahan: input.keparahan ?? null,
    });
    return { ok: true as const, laporanKode: l.kode, aduanKode: a.kode };
  });
}

/**
 * Jumlah laporan warga ini sejak `sejak` (untuk anti-spam). Laporan ulang otomatis dari penilaian "belum
 * beres" tidak dihitung (sudah dibatasi satu penilaian per aduan): ditunjuk `tanggapan.laporan_id` dan
 * dibuat di transaksi yang sama, jadi `dibuat_pada` keduanya identik (`now()`). Laporan biasa yang
 * kebetulan ditunjuk penilaian (warga sudah pelapor anak) lebih tua, sehingga tetap dihitung.
 */
export async function hitungLaporanSejak(
  sesi: SesiPengguna,
  sejak: Date,
): Promise<number> {
  const [{ n }] = await db
    .select({ n: count() })
    .from(laporan)
    .where(
      and(
        eq(laporan.pelaporId, sesi.id),
        gte(laporan.dibuatPada, sejak),
        // Kolom luar ditulis manual (lihat hitungUlangSkor).
        sql`not exists (
          select 1 from tanggapan t
          where t.laporan_id = "laporan"."id" and t.warga_id = "laporan"."pelapor_id"
            and t.dibuat_pada = "laporan"."dibuat_pada")`,
      ),
    );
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
  /** Deskripsi yang ditulis warga ini di laporannya (null bila kosong). */
  deskripsi: string | null;
  aduan: {
    id: string;
    kode: string;
    status: StatusAduan;
    kategoriNama: string;
    alamat: string | null;
    /** Aduan hasil laporan ulang (aduan_asal_id terisi). */
    laporanUlang: boolean;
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
      deskripsi: laporan.deskripsi,
      aduanId: aduan.id,
      aduanKode: aduan.kode,
      aduanStatus: aduan.status,
      aduanAlamat: aduan.alamat,
      aduanUlang: sql<boolean>`${aduan.aduanAsalId} is not null`,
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
    deskripsi: b.deskripsi?.trim() || null,
    aduan:
      b.aduanId && b.aduanKode && b.aduanStatus && b.kategoriNama
        ? {
            id: b.aduanId,
            kode: b.aduanKode,
            status: b.aduanStatus,
            kategoriNama: b.kategoriNama,
            alamat: b.aduanAlamat,
            laporanUlang: Boolean(b.aduanUlang),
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

/**
 * Riwayat status aduan (lama ke baru). `null` jika aduan di luar cakupan sesi. Tanpa id/nama pelaku. Untuk warga,
 * `catatan` disaring allowlist `catatanTimelineWarga` (catatan internal dinas tidak keluar dari server).
 */
export async function getTimelineAduan(
  sesi: SesiPengguna,
  aduanId: string,
): Promise<LangkahTimeline[] | null> {
  if (!(await getAduan(sesi, aduanId))) return null;
  const langkah = await db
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
  // Warga tidak melihat langkah internal yang tidak mengubah status (mis. admin memindahkan disposisi antar-OPD).
  return sesi.role === "warga"
    ? langkah.filter((l) => l.dari !== l.ke).map((l) => ({ ...l, catatan: catatanTimelineWarga(l) }))
    : langkah;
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

    // Saklar "Tolak otomatis foto tidak relevan" mati: tetap jadi aduan, admin memutuskan di Laporan Masuk.
    if (!hasil.relevan && (await bacaPengaturan(tx)).tolakOtomatisTidakRelevan) {
      await tx
        .update(laporan)
        .set({ statusLaporan: "ditolak", alasanTolak: hasil.alasanTolak ?? ALASAN_TOLAK_BAWAAN, hasilAi: hasil })
        .where(eq(laporan.id, laporanId));
      await notifikasiLaporanDitolak(tx, laporanId, hasil.alasanTolak ?? ALASAN_TOLAK_BAWAAN);
      return { ditolak: true as const };
    }

    // Pilihan warga; saran AI hanya cadangan untuk baris lama tanpa kolom ini.
    const kategoriId = l.kategoriId ?? (await idKategori(tx, hasil.kategoriKode));
    const asalOtomatis = await cariAduanAsalOtomatis(tx, {
      kategoriId,
      titik: { lat: l.lokasi.y, lng: l.lokasi.x },
    });
    const dasarAduan = { kategoriId, keparahan: l.keparahan ?? hasil.keparahan, lokasi: l.lokasi, alamat: l.alamat };
    const a = await buatAduanBaru(
      tx,
      asalOtomatis ? { ...dasarAduan, aduanAsalId: asalOtomatis, jenisUlang: "otomatis" } : dasarAduan,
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
  return db.transaction(async (tx) => {
    const r = await tx
      .update(laporan)
      .set({ statusLaporan: "ditolak", alasanTolak: alasan })
      .where(and(eq(laporan.id, laporanId), eq(laporan.statusLaporan, "menunggu_ai")))
      .returning({ id: laporan.id });
    if (r.length > 0) await notifikasiLaporanDitolak(tx, laporanId, alasan);
    return r.length > 0;
  });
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
