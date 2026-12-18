import "server-only";
import { aliasedTable, and, asc, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { aduan, bukti, kategori, kecamatan, opd, profil, sengketa } from "@/db/schema";
import { hariIniJakarta, tambahHari } from "@/lib/tanggal";
import { type HasilBukti, hasilBuktiSchema } from "@/server/ai/bandingkan-bukti";
import type { SesiPengguna } from "@/server/auth";
import type { CekBukti } from "@/server/bukti/periksa";
import { AksesDitolakError, ubahStatusAduanTx } from "@/server/dal/aduan";
import { pathFotoSebelumAduan } from "@/server/dal/bukti";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { type BucketFoto, urlFoto } from "@/server/foto";

export type KeputusanVerifikasi = "sahkan" | "foto_ulang";
export type HasilPutuskanVerifikasi = { ok: true } | { ok: false; pesan: string };

export const PESAN_SUDAH_DIPUTUSKAN = "Bukti ini sudah diputuskan.";
/** Dipakai untuk id bukan uuid, sengketa tidak ada, dan sengketa bukan jenis `bukti_ragu` (tanpa membedakan). */
export const PESAN_VERIFIKASI_TIDAK_ADA = "Permintaan verifikasi bukti tidak ditemukan.";
export const PESAN_BUKAN_TINJAU = "Aduan ini sudah tidak menunggu tinjauan bukti.";
export const PESAN_BELUM_ADA_BUKTI = "Belum ada foto bukti dari petugas. Minta foto ulang terlebih dahulu.";
export const PESAN_CATATAN_VERIFIKASI = "Catatan 5–500 karakter.";
const LIMIT = 200;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function pastikanAdmin(sesi: SesiPengguna): void {
  if (sesi.role !== "admin") throw new AksesDitolakError("Hanya admin yang dapat memverifikasi bukti");
}

export type ItemVerifikasiBukti = {
  sengketaId: string;
  aduan: { id: string; kode: string; kategoriNama: string; alamat: string | null; kecamatanNama: string | null; opdNama: string | null };
  petugasNama: string | null;
  alasan: string | null;
  dibuatPada: Date;
  keputusan: KeputusanVerifikasi | null;
  diputuskanPada: Date | null;
};

const peta = (k: string | null): KeputusanVerifikasi | null => (k === "sahkan" || k === "foto_ulang" ? k : null);

/** Escape `\`, `%`, `_` agar teks pencarian dibaca apa adanya oleh LIKE. */
function escapeLike(s: string): string {
  return s.replace(/[\\%_]/g, (c) => `\\${c}`);
}

const kolomItem = {
  sengketaId: sengketa.id,
  aduanId: aduan.id,
  kode: aduan.kode,
  kategoriNama: kategori.nama,
  alamat: aduan.alamat,
  kecamatanNama: kecamatan.nama,
  opdNama: opd.nama,
  petugasNama: profil.nama,
  alasan: sengketa.alasan,
  dibuatPada: sengketa.dibuatPada,
  keputusan: sengketa.keputusan,
  diputuskanPada: sengketa.diputuskanPada,
};

type BarisItem = {
  sengketaId: string;
  aduanId: string;
  kode: string;
  kategoriNama: string;
  alamat: string | null;
  kecamatanNama: string | null;
  opdNama: string | null;
  petugasNama: string | null;
  alasan: string | null;
  dibuatPada: Date;
  keputusan: string | null;
  diputuskanPada: Date | null;
};

function keItem(b: BarisItem): ItemVerifikasiBukti {
  return {
    sengketaId: b.sengketaId,
    aduan: {
      id: b.aduanId,
      kode: b.kode,
      kategoriNama: b.kategoriNama,
      alamat: b.alamat,
      kecamatanNama: b.kecamatanNama,
      opdNama: b.opdNama,
    },
    petugasNama: b.petugasNama,
    alasan: b.alasan,
    dibuatPada: b.dibuatPada,
    keputusan: peta(b.keputusan),
    diputuskanPada: b.diputuskanPada,
  };
}

/** Dasar query: petugas = pengirim bukti yang diragukan, atau petugas aduan bila bukti belum tertaut. */
function dasar() {
  return db
    .select(kolomItem)
    .from(sengketa)
    .innerJoin(aduan, eq(aduan.id, sengketa.aduanId))
    .innerJoin(kategori, eq(kategori.id, aduan.kategoriId))
    .leftJoin(kecamatan, eq(kecamatan.id, aduan.kecamatanId))
    .leftJoin(opd, eq(opd.id, aduan.opdId))
    .leftJoin(bukti, eq(bukti.id, sengketa.buktiId))
    .leftJoin(profil, eq(profil.id, sql`coalesce(${bukti.petugasId}, ${aduan.petugasId})`));
}

/** Antrean verifikasi bukti (admin saja; role lain `AksesDitolakError`). Maks. 200; terbuka tertua dulu, diputuskan terbaru dulu. */
export async function listVerifikasiBukti(
  sesi: SesiPengguna,
  filter: { status: "terbuka" | "diputuskan"; cari?: string },
): Promise<ItemVerifikasiBukti[]> {
  pastikanAdmin(sesi);
  const cari = filter.cari?.trim();
  const pola = cari ? `%${escapeLike(cari)}%` : null;
  const baris = await dasar()
    .where(
      and(
        eq(sengketa.jenis, "bukti_ragu"),
        eq(sengketa.status, filter.status),
        pola ? sql`(${aduan.kode} ilike ${pola} escape '\\' or ${aduan.alamat} ilike ${pola} escape '\\')` : undefined,
      ),
    )
    .orderBy(
      ...(filter.status === "terbuka"
        ? [asc(sengketa.dibuatPada), asc(sengketa.id)]
        : [desc(sengketa.diputuskanPada), desc(sengketa.id)]),
    )
    .limit(LIMIT);
  return baris.map(keItem);
}

export type DetailVerifikasiBukti = ItemVerifikasiBukti & {
  fotoSebelumUrl: string | null;
  bukti: {
    fotoUrl: string | null;
    jarakM: number | null;
    akurasiM: number | null;
    diambilPada: Date;
    catatan: string | null;
    cek: CekBukti[];
    ai: HasilBukti | null;
  } | null;
  catatanAdmin: string | null;
  diputuskanOlehNama: string | null;
};

const cekSchema = z.array(
  z.object({ kode: z.enum(["perangkat", "akurasi", "lokasi", "waktu"]), lolos: z.boolean(), pesan: z.string() }),
);

/** Parse `hasil_cek` dengan aman: bentuk salah menjadi `cek: []` / `ai: null`, tidak pernah melempar. */
function parseHasilCek(h: unknown): { cek: CekBukti[]; ai: HasilBukti | null } {
  const o = h && typeof h === "object" && !Array.isArray(h) ? (h as { cek?: unknown; ai?: unknown }) : {};
  const cek = cekSchema.safeParse(o.cek);
  const ai = hasilBuktiSchema.safeParse(o.ai);
  return { cek: cek.success ? cek.data : [], ai: ai.success ? ai.data : null };
}

async function urlAman(bucket: BucketFoto, path: string | null, fn: typeof urlFoto): Promise<string | null> {
  if (!path) return null;
  try {
    return (await fn(bucket, [path]))[path] ?? null;
  } catch (e) {
    console.error(`[getVerifikasiBukti] gagal membuat URL foto ${bucket}: ${e instanceof Error ? e.name : typeof e}`);
    return null;
  }
}

/**
 * Detail satu sengketa `bukti_ragu` (admin saja). `null` bila id bukan uuid, tidak ada, atau bukan jenis itu.
 * `bukti_id` null: bukti terbaru aduan; tanpa bukti: `bukti: null`. Foto sebelum dari bucket `laporan`
 * (rantai `pathFotoSebelumAduan`), foto bukti dari bucket `bukti`; URL gagal menjadi `null`.
 */
export async function getVerifikasiBukti(
  sesi: SesiPengguna,
  sengketaId: string,
  deps: { urlFoto?: typeof urlFoto } = {},
): Promise<DetailVerifikasiBukti | null> {
  pastikanAdmin(sesi);
  if (!UUID.test(sengketaId)) return null;
  const pemutus = aliasedTable(profil, "pemutus");
  const [b] = await db
    .select({ ...kolomItem, jenis: sengketa.jenis, catatanAdmin: sengketa.catatanAdmin, buktiId: sengketa.buktiId, pemutusNama: pemutus.nama })
    .from(sengketa)
    .innerJoin(aduan, eq(aduan.id, sengketa.aduanId))
    .innerJoin(kategori, eq(kategori.id, aduan.kategoriId))
    .leftJoin(kecamatan, eq(kecamatan.id, aduan.kecamatanId))
    .leftJoin(opd, eq(opd.id, aduan.opdId))
    .leftJoin(bukti, eq(bukti.id, sengketa.buktiId))
    .leftJoin(profil, eq(profil.id, sql`coalesce(${bukti.petugasId}, ${aduan.petugasId})`))
    .leftJoin(pemutus, eq(pemutus.id, sengketa.diputuskanOleh))
    .where(eq(sengketa.id, sengketaId));
  if (!b || b.jenis !== "bukti_ragu") return null;

  const [bkt] = await db
    .select()
    .from(bukti)
    .where(b.buktiId ? eq(bukti.id, b.buktiId) : eq(bukti.aduanId, b.aduanId))
    .orderBy(desc(bukti.diambilPada), desc(bukti.id))
    .limit(1);
  const sebelum = await pathFotoSebelumAduan(b.aduanId);
  const fn = deps.urlFoto ?? urlFoto;
  const [fotoSebelumUrl, fotoUrl] = await Promise.all([
    urlAman("laporan", sebelum, fn),
    urlAman("bukti", bkt?.fotoPath ?? null, fn),
  ]);
  const { cek, ai } = bkt ? parseHasilCek(bkt.hasilCek) : { cek: [], ai: null };
  return {
    ...keItem(b),
    fotoSebelumUrl,
    bukti: bkt
      ? {
          fotoUrl,
          jarakM: bkt.jarakM,
          akurasiM: bkt.akurasiM,
          diambilPada: bkt.diambilPada,
          catatan: bkt.catatan,
          cek,
          ai,
        }
      : null,
    catatanAdmin: b.catatanAdmin,
    diputuskanOlehNama: b.pemutusNama,
  };
}

/**
 * Admin memutuskan bukti yang diragukan AI. Baca `aduan_id` sengketa tanpa kunci, lalu kunci aduan, lalu
 * sengketa dan bukti yang ditunjuk SAAT ITU (bisa sudah dialihkan ke bukti lebih baru). Keamanannya dari
 * kunci baris aduan yang sama dengan `putuskanBukti`/`catatBuktiMasuk`, dipegang sampai commit; urutan
 * sengketa-lalu-bukti di bawah tidak harus sama dengan jalur lain karena tak ada yang memegangnya tanpa
 * kunci aduan. Bila `bukti_id` sengketa null, bukti terbaru yang diputuskan dicatat ke `bukti_id`.
 * `sahkan`: aduan `selesai`, bukti `lolos`; ditolak bila aduan belum punya bukti (tidak ada jalan ke selesai tanpa bukti). `foto_ulang`: aduan `foto_ulang` dengan `target_selesai` =
 * hari ini (Jakarta) + `batas_foto_ulang_hari`, bukti `gagal`. Catatan masuk riwayat dan `catatan_admin`.
 */
export async function putuskanVerifikasiBukti(
  sesi: SesiPengguna,
  input: { sengketaId: string; keputusan: KeputusanVerifikasi; catatan: string },
): Promise<HasilPutuskanVerifikasi> {
  pastikanAdmin(sesi);
  const catatan = input.catatan.trim();
  if (catatan.length < 5 || catatan.length > 500) return { ok: false, pesan: PESAN_CATATAN_VERIFIKASI };
  if (!UUID.test(input.sengketaId)) return { ok: false, pesan: PESAN_VERIFIKASI_TIDAK_ADA };
  const [awal] = await db
    .select({ aduanId: sengketa.aduanId, jenis: sengketa.jenis })
    .from(sengketa)
    .where(eq(sengketa.id, input.sengketaId));
  if (!awal || awal.jenis !== "bukti_ragu") return { ok: false, pesan: PESAN_VERIFIKASI_TIDAK_ADA };

  const { batasFotoUlangHari } = await bacaPengaturan();
  const foto = input.keputusan === "foto_ulang";
  return db.transaction(async (tx): Promise<HasilPutuskanVerifikasi> => {
    // Kunci aduan dulu (penentu, dipegang seluruh transaksi dan dipakai juga oleh jalur bukti lain), lalu
    // sengketa. Bukti dikunci di `efek`. Urutan ini tidak perlu sama dengan `putuskanBukti`: yang
    // mencegah kebuntuan adalah kunci aduan bersama, bukan urutan kunci sengketa/bukti.
    const [a] = await tx.select({ status: aduan.status }).from(aduan).where(eq(aduan.id, awal.aduanId)).for("update");
    const [s] = await tx
      .select({ status: sengketa.status, buktiId: sengketa.buktiId })
      .from(sengketa)
      .where(eq(sengketa.id, input.sengketaId))
      .for("update");
    if (!a || !s) return { ok: false, pesan: PESAN_VERIFIKASI_TIDAK_ADA };
    if (s.status !== "terbuka") return { ok: false, pesan: PESAN_SUDAH_DIPUTUSKAN };
    if (a.status !== "perlu_tinjau_bukti") return { ok: false, pesan: PESAN_BUKAN_TINJAU };
    if (!foto) {
      const [ada] = await tx
        .select({ id: bukti.id })
        .from(bukti)
        .where(and(eq(bukti.aduanId, awal.aduanId), s.buktiId ? eq(bukti.id, s.buktiId) : undefined))
        .limit(1);
      if (!ada) return { ok: false, pesan: PESAN_BELUM_ADA_BUKTI };
    }

    await ubahStatusAduanTx(
      tx,
      { sesi },
      awal.aduanId,
      foto ? "foto_ulang" : "selesai",
      catatan,
      foto ? { targetSelesai: tambahHari(hariIniJakarta(), batasFotoUlangHari) } : undefined,
      async (t) => {
        const [b] = await t
          .select({ id: bukti.id })
          .from(bukti)
          .where(
            s.buktiId
              ? and(eq(bukti.id, s.buktiId), eq(bukti.aduanId, awal.aduanId))
              : eq(bukti.aduanId, awal.aduanId),
          )
          .orderBy(desc(bukti.diambilPada), desc(bukti.id))
          .limit(1)
          .for("update");
        if (b) {
          await t
            .update(bukti)
            .set({ keputusan: foto ? "gagal" : "lolos" })
            .where(and(eq(bukti.id, b.id), eq(bukti.aduanId, awal.aduanId)));
        }
        await t
          .update(sengketa)
          .set({
            status: "diputuskan",
            keputusan: input.keputusan,
            catatanAdmin: catatan,
            diputuskanOleh: sesi.id,
            diputuskanPada: new Date(),
            ...(s.buktiId === null && b ? { buktiId: b.id } : {}),
          })
          .where(eq(sengketa.id, input.sengketaId));
      },
    );
    return { ok: true };
  });
}

export type BuktiAduan = {
  fotoUrl: string | null;
  fotoSebelumUrl: string | null;
  petugasNama: string | null;
  jarakM: number | null;
  /** Titik GPS saat petugas memotret bukti, beserta akurasinya (meter). */
  titik: { lat: number; lng: number };
  akurasiM: number | null;
  diambilPada: Date;
  catatan: string | null;
  keputusan: string | null;
  cek: CekBukti[];
  ai: HasilBukti | null;
};

/** Bukti perbaikan terbaru suatu aduan + foto sebelum, untuk halaman Detail Aduan admin. `null` bila belum ada bukti. */
export async function getBuktiTerbaruAduan(
  sesi: SesiPengguna,
  aduanId: string,
  deps: { urlFoto?: typeof urlFoto } = {},
): Promise<BuktiAduan | null> {
  pastikanAdmin(sesi);
  if (!UUID.test(aduanId)) return null;
  const [bkt] = await db
    .select({
      fotoPath: bukti.fotoPath,
      jarakM: bukti.jarakM,
      lokasi: bukti.lokasi,
      akurasiM: bukti.akurasiM,
      diambilPada: bukti.diambilPada,
      catatan: bukti.catatan,
      hasilCek: bukti.hasilCek,
      keputusan: bukti.keputusan,
      petugasNama: profil.nama,
    })
    .from(bukti)
    .leftJoin(profil, eq(profil.id, bukti.petugasId))
    .where(eq(bukti.aduanId, aduanId))
    .orderBy(desc(bukti.diambilPada), desc(bukti.id))
    .limit(1);
  if (!bkt) return null;
  const fn = deps.urlFoto ?? urlFoto;
  const [fotoUrl, fotoSebelumUrl] = await Promise.all([
    urlAman("bukti", bkt.fotoPath, fn),
    urlAman("laporan", await pathFotoSebelumAduan(aduanId), fn),
  ]);
  const { cek, ai } = parseHasilCek(bkt.hasilCek);
  return {
    fotoUrl,
    fotoSebelumUrl,
    petugasNama: bkt.petugasNama,
    jarakM: bkt.jarakM,
    titik: { lat: bkt.lokasi.y, lng: bkt.lokasi.x },
    akurasiM: bkt.akurasiM,
    diambilPada: bkt.diambilPada,
    catatan: bkt.catatan,
    keputusan: bkt.keputusan ? String(bkt.keputusan) : null,
    cek,
    ai,
  };
}
