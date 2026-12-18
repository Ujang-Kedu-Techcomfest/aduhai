import "server-only";
import { bacaFaktorSkor } from "@/server/dal/faktor-skor";
import type { FaktorSkor } from "@/domain/prioritas";
import { sql, type SQL } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { tingkatPrioritas, type TingkatPrioritas } from "@/domain/prioritas";
import {
  BATAS_PETA,
  bentukKodePublik,
  HALAMAN_CACHE_MAKS,
  type FilterPublik,
  normalisasiCari,
  normalisasiFilterPublik,
  normalisasiHalaman,
  normalisasiUrut,
  type UrutPublik,
} from "@/domain/publik";
import { MAKS_PENDUKUNG_TAMPIL } from "@/domain/publik";
import type { StatusAduan } from "@/domain/status";
import { STATUS_TAMPILAN } from "@/lib/status-tampilan";
import { adaFotoSebelumPublikSql, pathFotoSebelumAduan, syaratPendukungPublik } from "@/server/dal/bukti";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { ringkasanTanggapan, skorAiDari, type RingkasanTanggapan } from "@/server/dal/tanggapan";

/*
 * Data publik tanpa login (beranda, peta, pencarian, detail). Tidak pernah memuat id, nama, kontak, catatan,
 * komentar, atau path foto; foto hanya berupa path route `/api/foto-publik/<kode>/<sebelum|sesudah>` (bukan
 * signed URL yang kedaluwarsa, jadi aman di-cache). Aduan `ditolak` tidak pernah tampil. Aduan
 * `menunggu_verifikasi` tampil penuh (deskripsi dan foto) dengan label "Belum terverifikasi".
 *
 * Cache: tag `aduan-publik` + `cacheLife("minutes")`. Fungsi ber-cache hanya menerima argumen yang sudah
 * dinormalisasi (enum, uuid yang benar-benar ada, halaman/ukuran dibatasi), jadi penyerang tidak bisa memenuhi
 * cache dengan kunci buatan. Pencarian teks bebas tidak di-cache.
 */

export const LABEL_BELUM_TERVERIFIKASI = "Belum terverifikasi";

export type Titik = { lat: number; lng: number };

export type AduanPublik = {
  kode: string;
  kategoriNama: string;
  /** Jenis kerusakan pilihan pelapor/AI; null pada laporan lama. Judul kartu, kategori jadi label kecil. */
  jenisKerusakan: string | null;
  status: StatusAduan;
  belumTerverifikasi: boolean;
  alamat: string | null;
  dibuatPada: Date;
  titik: Titik;
  /** Path route foto (`/api/foto-publik/<kode>/sebelum`) bila aduan punya foto laporan; selain itu null. */
  fotoUrl: string | null;
  /** Deskripsi laporan utama (null bila tidak diisi). */
  deskripsi: string | null;
  /** Skor prioritas 0..100 (publik: ditampilkan sebagai tingkat urgensi). */
  skor: number;
  /** Jumlah warga berbeda yang melaporkan aduan ini. */
  jumlahPelapor: number;
  /** Aduan hasil laporan ulang dari aduan yang pernah selesai (aduan_asal_id terisi). */
  laporanUlang?: boolean;
  /** Tingkat urgensi menurut ambang pengaturan; hanya diisi daftar terbaru beranda. */
  tingkat?: TingkatPrioritas;
};

const jadiDate = (v: unknown): Date => (v instanceof Date ? v : new Date(v as string));
export const urlFotoPublik = (kode: string, jenis: "sebelum" | "sesudah" | `pendukung-${number}`) => `/api/foto-publik/${kode}/${jenis}`;
const labelStatus = (status: StatusAduan) =>
  status === "menunggu_verifikasi" ? LABEL_BELUM_TERVERIFIKASI : STATUS_TAMPILAN[status].label;

/** Kondisi umum daftar/peta: bukan `ditolak` + filter ter-normalisasi. */
function syaratFilter(f: FilterPublik): SQL {
  const bagian: SQL[] = [sql`a.status <> 'ditolak'`];
  if (f.status) bagian.push(sql`a.status = ${f.status}`);
  if (f.kategoriId) bagian.push(sql`a.kategori_id = ${f.kategoriId}`);
  if (f.kecamatanId) bagian.push(sql`a.kecamatan_id = ${f.kecamatanId}`);
  return sql.join(bagian, sql` and `);
}

/** Jenis kerusakan (mis. "Jalan Berlubang") dari laporan utama; sama dengan sumber admin/OPD/petugas. */
const JENIS_KERUSAKAN_UTAMA = sql`coalesce((select coalesce(l.hasil_ai ->> 'jenisKerusakan', l.hasil_ai ->> 'jenis_kerusakan') from laporan l
  where l.aduan_id = a.id and l.status_laporan <> 'ditolak' order by (l.peran = 'utama') desc, l.dibuat_pada, l.id limit 1),
  (
        select coalesce(l2.hasil_ai ->> 'jenisKerusakan', l2.hasil_ai ->> 'jenis_kerusakan') from laporan l2
        where l2.aduan_id = a.aduan_asal_id
        order by (l2.peran = 'utama') desc, l2.dibuat_pada asc limit 1))`;

/** true bila laporan utama berisi hasil analisis AI (ada penilaian `relevan`), bukan isian manual pelapor. */
const DIANALISIS_AI = sql`coalesce((select l.hasil_ai ? 'relevan' from laporan l
  where l.aduan_id = a.id and l.peran = 'utama' order by l.dibuat_pada limit 1), false)`;

/** true bila AI menyatakan foto laporan utama relevan (memperlihatkan kerusakan). */
const FOTO_RELEVAN = sql`coalesce((select l.hasil_ai ->> 'relevan' = 'true' from laporan l
  where l.aduan_id = a.id and l.peran = 'utama' order by l.dibuat_pada limit 1), false)`;

const DESKRIPSI_UTAMA = sql`(select l.deskripsi from laporan l where l.aduan_id = a.id and l.peran = 'utama' and l.status_laporan <> 'ditolak'
  order by l.dibuat_pada, l.id limit 1)`;

type BarisItem = {
  kode: string;
  kategori_nama: string;
  jenis_kerusakan: string | null;
  status: StatusAduan;
  alamat: string | null;
  dibuat_pada: string | Date;
  lat: number;
  lng: number;
  deskripsi: string | null;
  ada_foto: boolean;
  skor: number | null;
  jumlah_pelapor: number;
  laporan_ulang: boolean;
};

// Fungsi (bukan konstanta): dibangun saat dipakai agar tidak bergantung urutan inisialisasi modul yang saling impor.
const kolomItem = () => sql`a.kode, k.nama as kategori_nama, a.status, a.alamat, a.dibuat_pada,
  st_y(a.lokasi)::float8 as lat, st_x(a.lokasi)::float8 as lng,
  ${DESKRIPSI_UTAMA} as deskripsi,
  ${JENIS_KERUSAKAN_UTAMA} as jenis_kerusakan,
  ${adaFotoSebelumPublikSql(sql`a.id`, sql`a.aduan_asal_id`)} as ada_foto,
  a.skor_prioritas as skor,
  (a.aduan_asal_id is not null) as laporan_ulang,
  (select count(distinct l.pelapor_id)::int from laporan l where l.aduan_id = a.id) as jumlah_pelapor`;

function petakanItem(b: BarisItem): AduanPublik {
  return {
    kode: b.kode,
    kategoriNama: b.kategori_nama,
    jenisKerusakan: b.jenis_kerusakan,
    status: b.status,
    belumTerverifikasi: b.status === "menunggu_verifikasi",
    alamat: b.alamat,
    dibuatPada: jadiDate(b.dibuat_pada),
    titik: { lat: Number(b.lat), lng: Number(b.lng) },
    fotoUrl: b.ada_foto ? urlFotoPublik(b.kode, "sebelum") : null,
    deskripsi: b.deskripsi,
    skor: Number(b.skor ?? 0),
    jumlahPelapor: Number(b.jumlah_pelapor ?? 0),
    laporanUlang: Boolean(b.laporan_ulang),
  };
}

// ---------------------------------------------------------------------------------------------------------
// Aduan terbaru (beranda)
// ---------------------------------------------------------------------------------------------------------

/** Inti query tanpa cache. Diekspor terpisah supaya bisa diuji. `limit` dipotong 1..2000. */
export async function listAduanPublikTanpaCache(limit: number): Promise<AduanPublik[]> {
  const n = Number.isFinite(limit) ? Math.min(BATAS_PETA, Math.max(1, Math.trunc(limit))) : 6;
  const [{ ambang }, baris] = await Promise.all([
    bacaPengaturan(),
    db.execute<BarisItem>(sql`
    select ${kolomItem()}
    from aduan a join kategori k on k.id = a.kategori_id
    where a.status <> 'ditolak'
    order by a.dibuat_pada desc, a.id desc
    limit ${n}`),
  ]);
  return Array.from(baris, (b) => {
    const item = petakanItem(b);
    return { ...item, tingkat: tingkatPrioritas(item.skor, ambang) };
  });
}

/** Aduan terbaru untuk halaman publik, tanpa identitas pelapor/petugas. Ter-cache. */
export async function listAduanPublik(limit: number): Promise<AduanPublik[]> {
  // Normalisasi di luar fungsi ber-cache: kunci cache hanya bilangan bulat 1..2000.
  return listAduanPublikCache(Math.min(BATAS_PETA, Math.max(1, Math.trunc(limit) || 6)));
}

async function listAduanPublikCache(limit: number): Promise<AduanPublik[]> {
  "use cache";
  cacheTag("aduan-publik");
  cacheLife("minutes");
  return listAduanPublikTanpaCache(limit);
}

// ---------------------------------------------------------------------------------------------------------
// Id filter yang dikenal (membatasi ruang kunci cache)
// ---------------------------------------------------------------------------------------------------------

export type OpsiFilterPublik = {
  kategori: { id: string; nama: string }[];
  kecamatan: { id: string; nama: string }[];
};

async function listFilterPublikTanpaCache(): Promise<OpsiFilterPublik> {
  const [k, c] = await Promise.all([
    db.execute<{ id: string; nama: string }>(sql`select id, nama from kategori order by nama asc`),
    db.execute<{ id: string; nama: string }>(sql`select id, nama from kecamatan order by nama asc`),
  ]);
  return {
    kategori: Array.from(k, (r) => ({ id: r.id, nama: r.nama })),
    kecamatan: Array.from(c, (r) => ({ id: r.id, nama: r.nama })),
  };
}

/** Daftar kategori & kecamatan untuk dropdown filter halaman publik. Ter-cache. */
export async function listFilterPublik(): Promise<OpsiFilterPublik> {
  "use cache";
  cacheTag("aduan-publik");
  cacheLife("minutes");
  return listFilterPublikTanpaCache();
}

async function idFilterDikenal(): Promise<{ kategori: string[]; kecamatan: string[] }> {
  const opsi = await listFilterPublik();
  return {
    kategori: opsi.kategori.map((r) => r.id),
    kecamatan: opsi.kecamatan.map((r) => r.id),
  };
}

/** Normalisasi + pastikan uuid filter benar-benar ada. `null` = hasil pasti kosong, jangan menyentuh cache. */
async function filterDikenal(mentah: Parameters<typeof normalisasiFilterPublik>[0]): Promise<FilterPublik | null> {
  const f = normalisasiFilterPublik(mentah);
  if (!f) return null;
  if (f.kategoriId || f.kecamatanId) {
    const dikenal = await idFilterDikenal();
    if (f.kategoriId && !dikenal.kategori.includes(f.kategoriId)) return null;
    if (f.kecamatanId && !dikenal.kecamatan.includes(f.kecamatanId)) return null;
  }
  return f;
}

// ---------------------------------------------------------------------------------------------------------
// Peta
// ---------------------------------------------------------------------------------------------------------

export type TitikPeta = {
  kode: string;
  titik: Titik;
  status: StatusAduan;
  belumTerverifikasi: boolean;
  kategoriNama: string;
  jenisKerusakan: string | null;
  tingkat: TingkatPrioritas;
  /** Skor prioritas 0..100, ditampilkan bersama tingkat ("Kritis · 88/100"). */
  skorPrioritas: number;
  jumlahPelapor: number;
  alamat: string | null;
  /** Jumlah aduan ulang (bukan `ditolak`) yang menaut ke aduan ini. */
  laporanUlang: number;
  /** Aduan ini sendiri hasil laporan ulang (aduan_asal_id terisi). */
  dilaporkanUlang?: boolean;
};

export type FilterPeta = { status?: string | null; kategoriId?: string | null; kecamatanId?: string | null };

/** Satu query, kolom terpilih, paling banyak `BATAS_PETA` (2000) aduan terbaru. Filter tidak valid: `[]`. */
export async function listPetaPublikTanpaCache(filter: FilterPeta = {}): Promise<TitikPeta[]> {
  const f = normalisasiFilterPublik(filter);
  if (!f) return [];
  const [{ ambang }, baris] = await Promise.all([bacaPengaturan(), db.execute<{
    kode: string;
    lat: number;
    lng: number;
    status: StatusAduan;
    kategori_nama: string;
    jenis_kerusakan: string | null;
    skor: number;
    alamat: string | null;
    jumlah_pelapor: number;
    laporan_ulang: number;
    dilaporkan_ulang: boolean;
  }>(sql`
    select a.kode, st_y(a.lokasi)::float8 as lat, st_x(a.lokasi)::float8 as lng, a.status,
           k.nama as kategori_nama, ${JENIS_KERUSAKAN_UTAMA} as jenis_kerusakan, a.skor_prioritas as skor, a.alamat,
           (select count(distinct l.pelapor_id)::int from laporan l where l.aduan_id = a.id) as jumlah_pelapor,
           (select count(*)::int from aduan u where u.aduan_asal_id = a.id and u.status <> 'ditolak') as laporan_ulang,
           (a.aduan_asal_id is not null) as dilaporkan_ulang
    from aduan a join kategori k on k.id = a.kategori_id
    where ${syaratFilter(f)}
    order by a.dibuat_pada desc, a.id desc
    limit ${BATAS_PETA}`)]);
  return Array.from(baris, (b) => ({
    kode: b.kode,
    titik: { lat: Number(b.lat), lng: Number(b.lng) },
    status: b.status,
    belumTerverifikasi: b.status === "menunggu_verifikasi",
    kategoriNama: b.kategori_nama,
    jenisKerusakan: b.jenis_kerusakan,
    tingkat: tingkatPrioritas(Number(b.skor), ambang),
    skorPrioritas: Math.round(Number(b.skor)),
    jumlahPelapor: Number(b.jumlah_pelapor),
    alamat: b.alamat,
    laporanUlang: Number(b.laporan_ulang),
    dilaporkanUlang: Boolean(b.dilaporkan_ulang),
  }));
}

async function listPetaPublikCache(f: FilterPublik): Promise<TitikPeta[]> {
  "use cache";
  cacheTag("aduan-publik", "pengaturan"); // ambang dibaca di dalam fungsi ini, jadi ikut tag pengaturan
  cacheLife("minutes");
  return listPetaPublikTanpaCache(f);
}

/**
 * Titik peta publik (maks. 2000 aduan terbaru, satu query). Ter-cache; filter divalidasi dan uuid harus ada,
 * jadi kunci cache dibatasi. Ukuran JSON kira-kira 0,25 KB per titik, jadi sampai sekitar 500 KB.
 */
export async function listPetaPublik(filter: FilterPeta = {}): Promise<TitikPeta[]> {
  const f = await filterDikenal(filter);
  return f ? listPetaPublikCache(f) : [];
}

// ---------------------------------------------------------------------------------------------------------
// Pencarian dan daftar berhalaman
// ---------------------------------------------------------------------------------------------------------

export type InputCari = FilterPeta & { cari?: string | null; halaman?: number; ukuran?: number; urut?: string | null };

/** Klausa ORDER BY dari nilai urutan yang sudah dinormalisasi (bukan teks bebas). */
function urutanSql(urut: UrutPublik): SQL {
  if (urut === "prioritas") return sql`a.skor_prioritas desc nulls last, a.dibuat_pada desc, a.id desc`;
  if (urut === "pelapor")
    return sql`(select count(distinct l.pelapor_id) from laporan l where l.aduan_id = a.id) desc, a.dibuat_pada desc, a.id desc`;
  return sql`a.dibuat_pada desc, a.id desc`;
}
export type HasilCari = { item: AduanPublik[]; total: number };

/** Daftar berhalaman + pencarian kode/alamat. Input apa pun aman (dinormalisasi); tidak valid = kosong. */
export async function cariAduanPublikTanpaCache(input: InputCari): Promise<HasilCari> {
  const kosong: HasilCari = { item: [], total: 0 };
  const f = normalisasiFilterPublik(input);
  if (!f) return kosong;
  const { halaman, ukuran } = normalisasiHalaman(input.halaman, input.ukuran);
  const cari = normalisasiCari(input.cari);
  const syarat: SQL[] = [syaratFilter(f)];
  if (!cari.kosong) {
    const atau: SQL[] = [];
    if (cari.kode) {
      atau.push(
        cari.kode.startsWith("ADU-")
          ? sql`a.id in (select l.aduan_id from laporan l where l.kode = ${cari.kode} and l.aduan_id is not null and l.status_laporan <> 'ditolak')`
          : sql`a.kode = ${cari.kode}`,
      );
    }
    if (cari.polaAlamat) atau.push(sql`a.alamat ilike ${cari.polaAlamat} escape '\\'`);
    if (atau.length === 0) return kosong;
    syarat.push(sql`(${sql.join(atau, sql` or `)})`);
  }
  const where = sql.join(syarat, sql` and `);
  const [{ ambang }, baris, hitung] = await Promise.all([
    bacaPengaturan(),
    db.execute<BarisItem>(sql`
      select ${kolomItem()}
      from aduan a join kategori k on k.id = a.kategori_id
      where ${where}
      order by ${urutanSql(normalisasiUrut(input.urut))}
      limit ${ukuran} offset ${(halaman - 1) * ukuran}`),
    db.execute<{ n: number }>(sql`select count(*)::int as n from aduan a where ${where}`),
  ]);
  return {
    item: Array.from(baris, (b) => {
      const item = petakanItem(b);
      return { ...item, tingkat: tingkatPrioritas(item.skor, ambang) };
    }),
    total: Number(hitung[0]?.n ?? 0),
  };
}

async function cariAduanPublikCache(
  i: Required<Pick<InputCari, "halaman" | "ukuran">> & FilterPublik & { urut: UrutPublik },
): Promise<HasilCari> {
  "use cache";
  cacheTag("aduan-publik");
  cacheLife("minutes");
  return cariAduanPublikTanpaCache(i);
}

/**
 * Daftar/pencarian publik. Hanya tanpa kata kunci dan halaman <= 20 yang di-cache (kunci: enum + uuid yang ada + halaman 1..1000 +
 * ukuran 10/12/25/50/100 + urutan). Dengan kata kunci langsung ke DB (dibatasi paginasi; teks bebas tidak dijadikan kunci cache); halaman > 20 juga langsung ke DB.
 */
export async function cariAduanPublik(input: InputCari): Promise<HasilCari> {
  const f = await filterDikenal(input);
  if (!f) return { item: [], total: 0 };
  const { halaman, ukuran } = normalisasiHalaman(input.halaman, input.ukuran);
  const urut = normalisasiUrut(input.urut);
  if (!normalisasiCari(input.cari).kosong || halaman > HALAMAN_CACHE_MAKS)
    return cariAduanPublikTanpaCache({ ...f, cari: input.cari, halaman, ukuran, urut });
  return cariAduanPublikCache({ ...f, halaman, ukuran, urut });
}

// ---------------------------------------------------------------------------------------------------------
// Detail
// ---------------------------------------------------------------------------------------------------------

export type DetailAduanPublik = {
  kode: string;
  status: StatusAduan;
  /** Label tampilan; "Belum terverifikasi" untuk `menunggu_verifikasi`. */
  label: string;
  belumTerverifikasi: boolean;
  kategoriNama: string;
  jenisKerusakan: string | null;
  alamat: string | null;
  titik: Titik;
  opd: { nama: string; singkatan: string } | null;
  keparahan: number;
  skorPrioritas: number;
  /** Faktor penyusun skor (rincian "Lihat faktor skor"). */
  faktorSkor: FaktorSkor | null;
  /** Sumber isian laporan utama: analisis AI atau diisi pelapor. */
  dianalisisAi: boolean;
  /** AI menilai foto laporan utama memang memperlihatkan kerusakan. */
  fotoRelevan: boolean;
  tingkat: TingkatPrioritas;
  jumlahPelapor: number;
  deskripsi: string | null;
  /** Laporan warga lain yang digabung ke aduan ini; tanpa kode dan identitas. Terlama dulu. */
  pendukung: {
    fotoUrl: string | null;
    kategoriNama: string | null;
    alamat: string | null;
    titik: Titik;
    dianalisisAi: boolean;
    fotoRelevan: boolean;
    dibuatPada: Date;
    jarakM: number;
    deskripsi: string | null;
    jenisKerusakan: string | null;
    keparahan: number | null;
  }[];
  dibuatPada: Date;
  /** Hanya `ke` dan waktu; tanpa catatan dan pelaku. Urut (waktu, id). */
  timeline: { ke: StatusAduan; dibuatPada: Date }[];
  fotoSebelumUrl: string | null;
  fotoSesudahUrl: string | null;
  /** Waktu petugas memotret bukti lolos terakhir; null bila belum ada. */
  buktiDiambilPada: Date | null;
  /** Keyakinan AI (persen bulat) dari bukti lolos terakhir; null bila tidak ada. */
  skorAi: number | null;
  ringkasanTanggapan: RingkasanTanggapan;
  aduanAsal: { kode: string; status: StatusAduan; label: string } | null;
  laporanUlang: { kode: string; status: StatusAduan; label: string; dibuatPada: Date }[];
};

/** Detail satu aduan menurut kode `ADH-` atau kode laporan `ADU-`. Format salah, tidak ada, atau ditolak: null. */
export async function getAduanPublikTanpaCache(kodeMentah: string): Promise<DetailAduanPublik | null> {
  const kode = bentukKodePublik(kodeMentah);
  if (!kode) return null;
  const cocok = kode.startsWith("ADU-")
    ? sql`a.id = (select l.aduan_id from laporan l where l.kode = ${kode} and l.status_laporan <> 'ditolak')`
    : sql`a.kode = ${kode}`;
  const [a] = await db.execute<{
    id: string;
    kode: string;
    status: StatusAduan;
    kategori_nama: string;
    jenis_kerusakan: string | null;
    dianalisis_ai: boolean;
    foto_relevan: boolean;
    alamat: string | null;
    lat: number;
    lng: number;
    opd_nama: string | null;
    opd_singkatan: string | null;
    keparahan: number;
    skor: number;
    dibuat_pada: string | Date;
    jumlah_pelapor: number;
    deskripsi: string | null;
    asal_kode: string | null;
    asal_status: StatusAduan | null;
  }>(sql`
    select a.id, a.kode, a.status, k.nama as kategori_nama, ${JENIS_KERUSAKAN_UTAMA} as jenis_kerusakan, ${DIANALISIS_AI} as dianalisis_ai, ${FOTO_RELEVAN} as foto_relevan, a.alamat,
           st_y(a.lokasi)::float8 as lat, st_x(a.lokasi)::float8 as lng,
           o.nama as opd_nama, o.singkatan as opd_singkatan,
           a.keparahan, a.skor_prioritas as skor, a.dibuat_pada,
           (select count(distinct l.pelapor_id)::int from laporan l where l.aduan_id = a.id) as jumlah_pelapor,
           ${DESKRIPSI_UTAMA} as deskripsi,
           asal.kode as asal_kode, asal.status as asal_status
    from aduan a
    join kategori k on k.id = a.kategori_id
    left join opd o on o.id = a.opd_id
    left join aduan asal on asal.id = a.aduan_asal_id and asal.status <> 'ditolak'
    where a.status <> 'ditolak' and ${cocok}
    limit 1`);
  if (!a) return null;

  const [riwayat, sesudah, ulang, ringkasan, pathSebelum, { ambang }, pendukung] = await Promise.all([
    db.execute<{ ke: StatusAduan; dibuat_pada: string | Date }>(sql`
      select ke, dibuat_pada from riwayat_status where aduan_id = ${a.id} order by dibuat_pada, id`),
    db.execute<{ hasil_cek: unknown; diambil_pada: string | Date }>(sql`
      select hasil_cek, diambil_pada from bukti where aduan_id = ${a.id} and keputusan = 'lolos'
      order by diambil_pada desc, id desc limit 1`),
    db.execute<{ kode: string; status: StatusAduan; dibuat_pada: string | Date }>(sql`
      select kode, status, dibuat_pada from aduan
      where aduan_asal_id = ${a.id} and status <> 'ditolak' order by dibuat_pada, id limit 50`),
    ringkasanTanggapan(a.id),
    pathFotoSebelumAduan(a.id, { kecualiDitolak: true }),
    bacaPengaturan(),
    db.execute<{
      dibuat_pada: string | Date;
      jarak_m: number;
      deskripsi: string | null;
      jenis: string | null;
      keparahan: number | null;
      kategori_nama: string | null;
      alamat: string | null;
      lat: number;
      lng: number;
      ada_foto: boolean;
      dianalisis_ai: boolean | null;
      foto_relevan: boolean | null;
    }>(sql`
      select l.dibuat_pada, l.deskripsi, l.alamat, k.nama as kategori_nama,
             coalesce(l.keparahan, case when l.hasil_ai ->> 'keparahan' ~ '^[1-5]$'
               then (l.hasil_ai ->> 'keparahan')::int end) as keparahan,
             st_y(l.lokasi)::float8 as lat, st_x(l.lokasi)::float8 as lng,
             l.foto_path is not null as ada_foto,
             l.hasil_ai ? 'relevan' as dianalisis_ai, l.hasil_ai ->> 'relevan' = 'true' as foto_relevan,
             coalesce(l.hasil_ai ->> 'jenisKerusakan', l.hasil_ai ->> 'jenis_kerusakan') as jenis,
             st_distance(l.lokasi::geography, a.lokasi::geography)::float8 as jarak_m
      from laporan l
      join aduan a on a.id = l.aduan_id
      left join kategori k on k.id = l.kategori_id
      where ${syaratPendukungPublik(sql`${a.id}`)}
      order by l.dibuat_pada, l.id limit ${MAKS_PENDUKUNG_TAMPIL}`),
  ]);
  const [bukti] = sesudah;
  return {
    kode: a.kode,
    status: a.status,
    label: labelStatus(a.status),
    belumTerverifikasi: a.status === "menunggu_verifikasi",
    kategoriNama: a.kategori_nama,
    jenisKerusakan: a.jenis_kerusakan,
    alamat: a.alamat,
    titik: { lat: Number(a.lat), lng: Number(a.lng) },
    opd: a.opd_nama ? { nama: a.opd_nama, singkatan: a.opd_singkatan ?? "" } : null,
    keparahan: Number(a.keparahan),
    skorPrioritas: Number(a.skor),
    faktorSkor: await bacaFaktorSkor(a.id),
    dianalisisAi: Boolean(a.dianalisis_ai),
    fotoRelevan: Boolean(a.foto_relevan),
    tingkat: tingkatPrioritas(Number(a.skor), ambang),
    jumlahPelapor: Number(a.jumlah_pelapor),
    deskripsi: a.deskripsi,
    pendukung: Array.from(pendukung, (p, i) => ({
      fotoUrl: p.ada_foto ? urlFotoPublik(a.kode, `pendukung-${i + 1}`) : null,
      kategoriNama: p.kategori_nama,
      alamat: p.alamat,
      titik: { lat: Number(p.lat), lng: Number(p.lng) },
      dianalisisAi: Boolean(p.dianalisis_ai),
      fotoRelevan: Boolean(p.foto_relevan),
      dibuatPada: jadiDate(p.dibuat_pada),
      jarakM: Math.round(Number(p.jarak_m)),
      deskripsi: p.deskripsi,
      jenisKerusakan: p.jenis,
      keparahan: p.keparahan,
    })),
    dibuatPada: jadiDate(a.dibuat_pada),
    timeline: Array.from(riwayat, (r) => ({ ke: r.ke, dibuatPada: jadiDate(r.dibuat_pada) })),
    fotoSebelumUrl: pathSebelum ? urlFotoPublik(a.kode, "sebelum") : null,
    fotoSesudahUrl: bukti ? urlFotoPublik(a.kode, "sesudah") : null,
    buktiDiambilPada: bukti ? jadiDate(bukti.diambil_pada) : null,
    skorAi: bukti ? skorAiDari(bukti.hasil_cek) : null,
    ringkasanTanggapan: ringkasan,
    aduanAsal: a.asal_kode && a.asal_status ? { kode: a.asal_kode, status: a.asal_status, label: labelStatus(a.asal_status) } : null,
    laporanUlang: Array.from(ulang, (u) => ({
      kode: u.kode,
      status: u.status,
      label: labelStatus(u.status),
      dibuatPada: jadiDate(u.dibuat_pada),
    })),
  };
}

async function getAduanPublikCache(kode: string): Promise<DetailAduanPublik | null> {
  "use cache";
  cacheTag("aduan-publik", "pengaturan"); // ambang dibaca di dalam fungsi ini, jadi ikut tag pengaturan
  const hasil = await getAduanPublikTanpaCache(kode);
  // Kode yang tidak ada/ditolak hanya hidup sebentar: kode tebakan tidak menumpuk di cache.
  if (hasil) cacheLife("minutes");
  else cacheLife("seconds");
  return hasil;
}

/**
 * Detail publik, ter-cache per kode. Format kode divalidasi sebelum menyentuh cache (kunci cache dibatasi
 * oleh regex, bukan teks bebas). Kode yang tidak ada/ditolak/tanpa aduan di-cache dengan umur `seconds`
 * (kedaluwarsa 1 menit), jadi tebakan kode tidak menumpuk; hasil nyata memakai `minutes`.
 */
export async function getAduanPublik(kodeMentah: string): Promise<DetailAduanPublik | null> {
  const kode = bentukKodePublik(kodeMentah);
  return kode ? getAduanPublikCache(kode) : null;
}
