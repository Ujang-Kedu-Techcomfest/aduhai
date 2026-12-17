import "server-only";
import { and, asc, desc, eq, notInArray, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { aduan, bukti, laporan, tanggapan } from "@/db/schema";
import type { StatusAduan } from "@/domain/status";
import { type HasilBukti, hasilBuktiSchema } from "@/server/ai/bandingkan-bukti";
import type { SesiPengguna } from "@/server/auth";
import { AksesDitolakError, STATUS_NONAKTIF, type Transaksi, ubahStatusAduanTx } from "@/server/dal/aduan";
import { pathFotoSebelumAduan } from "@/server/dal/bukti";
import { notifikasiPenilaian } from "@/server/dal/notifikasi";
import { buatAduanDenganLaporanTx, laporanWargaDiAduanTx, tambahPendukungTx } from "@/server/dal/laporan";
import { bacaPengaturan } from "@/server/dal/pengaturan";
import { type BucketFoto, urlFoto } from "@/server/foto";
import { PESAN_SEDANG_DIUBAH, adalahKonflikKunci, adalahPelanggaranUnik } from "@/server/konflik-kunci";

const LIMIT = 200;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Status aduan yang boleh dinilai warga. */
export const STATUS_BISA_DINILAI = ["selesai", "selesai_terverifikasi"] as const;

/**
 * ATURAN TUNGGAL waktu selesai dan masa tanggapan (dipakai daftar/detail warga, penilaian, dan cron):
 * - `selesaiPada` = `max(riwayat_status.dibuat_pada)` dengan `ke = 'selesai'` untuk aduan itu (null bila tidak ada).
 * - `batasTanggapan` = `selesaiPada + masa_tanggapan_hari * 24 jam` (interval jam, bukan hari kalender).
 * - Di dalam masa tanggapan bila `now() <= batasTanggapan`; `now()` adalah jam DB, bukan jam aplikasi.
 * `aduanIdSql` adalah ekspresi id aduan; kolom luar di subquery ditulis `"aduan"."id"` / `d.id` secara manual
 * (Drizzle membuang nama tabel pada select satu tabel).
 */
export function selesaiPadaSql(aduanIdSql: SQL): SQL {
  return sql`(select max(rs.dibuat_pada) from riwayat_status rs where rs.aduan_id = ${aduanIdSql} and rs.ke = 'selesai')`;
}
/** `selesaiPada + masa * 24 jam` (null bila `selesaiPada` null). Lihat `selesaiPadaSql`. */
export function batasTanggapanSql(selesaiPadaExpr: SQL, masaHari: number): SQL {
  return sql`(${selesaiPadaExpr} + make_interval(hours => ${masaHari * 24}))`;
}
/** Kondisi masih dalam masa tanggapan (jam DB). False bila `selesaiPada` null. */
export function dalamMasaTanggapanSql(selesaiPadaExpr: SQL, masaHari: number): SQL {
  return sql`(now() <= ${batasTanggapanSql(selesaiPadaExpr, masaHari)})`;
}

/**
 * Kebalikan tepat `dalamMasaTanggapanSql`: masa sudah lewat (`now() > batas`). Null (tanpa riwayat selesai)
 * menghasilkan null/false, jadi aduan tanpa riwayat `selesai` tidak pernah dianggap lewat. Sehingga untuk
 * `batas` non-null tepat satu dari keduanya benar (penilaian boleh saat `<=`, penutupan hanya saat `>`).
 */
export function laluMasaTanggapanSql(selesaiPadaExpr: SQL, masaHari: number): SQL {
  return sql`(now() > ${batasTanggapanSql(selesaiPadaExpr, masaHari)})`;
}

export type RingkasanTanggapan = { beres: number; belumBeres: number; rataBintang: number | null };

/** Ringkasan agregat penilaian satu aduan (tanpa identitas). `rataBintang` dibulatkan 1 desimal, null bila belum ada bintang. */
export async function ringkasanTanggapan(aduanId: string): Promise<RingkasanTanggapan> {
  const [r] = await db.execute<{ beres: number; belum: number; rata: number | null }>(sql`
    select count(*) filter (where nilai = 'beres')::int as beres,
           count(*) filter (where nilai = 'belum_beres')::int as belum,
           round(avg(bintang)::numeric, 1)::float8 as rata
    from tanggapan where aduan_id = ${aduanId}`);
  return { beres: Number(r?.beres ?? 0), belumBeres: Number(r?.belum ?? 0), rataBintang: r?.rata == null ? null : Number(r.rata) };
}

export type TanggapanSaya = { nilai: "beres" | "belum_beres"; bintang: number | null; komentar: string | null; dibuatPada: Date };
export type ItemVerifikasiPerbaikan = {
  aduanId: string;
  kode: string;
  kategoriNama: string;
  alamat: string | null;
  opdNama: string | null;
  status: "selesai" | "selesai_terverifikasi";
  keparahan: number;
  skor: number;
  jumlahPelapor: number;
  selesaiPada: Date | null;
  batasTanggapan: Date | null;
  bolehMenilai: boolean;
  peranSaya: "utama" | "pendukung";
  tanggapanSaya: TanggapanSaya | null;
  laporanUlang: { id: string; kode: string; status: string } | null;
};

type Baris = {
  aduan_id: string;
  kode: string;
  kategori_nama: string;
  alamat: string | null;
  opd_nama: string | null;
  status: "selesai" | "selesai_terverifikasi";
  keparahan: number;
  skor: number;
  jumlah_pelapor: number;
  selesai_pada: Date | string | null;
  batas: Date | string | null;
  boleh: boolean;
  peran: "utama" | "pendukung";
  t_nilai: "beres" | "belum_beres" | null;
  t_bintang: number | null;
  t_komentar: string | null;
  t_pada: Date | string | null;
  u_id: string | null;
  u_kode: string | null;
  u_status: string | null;
};

const tgl = (v: Date | string | null): Date | null => (v == null ? null : new Date(v));

function pastikanWarga(sesi: SesiPengguna): void {
  if (sesi.role !== "warga") throw new AksesDitolakError("Hanya warga yang dapat mengakses verifikasi perbaikan");
}

/**
 * Satu query (tanpa N+1) untuk daftar dan detail. "Pelapor" = baris `laporan` ber-aduan_id milik warga;
 * `distinct on (aduan_id)` dengan utama dulu menjamin satu item per aduan. Filter `perlu_dinilai` ada di
 * SQL sebelum limit. Kolom luar ditulis lewat alias CTE (`d.id`), bukan kolom Drizzle.
 */
async function ambil(
  sesi: SesiPengguna,
  o: { tab?: "perlu_dinilai" | "semua"; aduanId?: string; limit: number },
): Promise<ItemVerifikasiPerbaikan[]> {
  const { masaTanggapanHari } = await bacaPengaturan();
  const selesai = selesaiPadaSql(sql`a.id`);
  // Aturan masa tanggapan tunggal (`dalamMasaTanggapanSql`): null (tanpa riwayat selesai) = tidak boleh.
  const boleh = sql`(${dalamMasaTanggapanSql(sql`d.selesai_pada`, masaTanggapanHari)} and t.id is null)`;
  const baris = await db.execute<Baris>(sql`
    with saya as (
      select distinct on (l.aduan_id) l.aduan_id, l.peran
      from laporan l
      where l.pelapor_id = ${sesi.id} and l.aduan_id is not null
      order by l.aduan_id, (l.peran = 'utama') desc
    ), d as (
      select a.id, a.kode, k.nama as kategori_nama, a.alamat, o.nama as opd_nama, a.status,
             a.keparahan::int as keparahan, a.skor_prioritas::int as skor, s.peran,
             (select count(distinct l2.pelapor_id)::int from laporan l2 where l2.aduan_id = a.id) as jumlah_pelapor,
             ${selesai} as selesai_pada,
             ${batasTanggapanSql(selesai, masaTanggapanHari)} as batas
      from saya s
      join aduan a on a.id = s.aduan_id
      join kategori k on k.id = a.kategori_id
      left join opd o on o.id = a.opd_id
      where a.status in ('selesai', 'selesai_terverifikasi')
        ${o.aduanId ? sql`and a.id = ${o.aduanId}` : sql``}
    )
    select d.id as aduan_id, d.kode, d.kategori_nama, d.alamat, d.opd_nama, d.status, d.keparahan, d.skor,
           d.jumlah_pelapor, d.selesai_pada, d.batas, ${boleh} as boleh, d.peran,
           t.nilai as t_nilai, t.bintang::int as t_bintang, t.komentar as t_komentar, t.dibuat_pada as t_pada,
           u.id as u_id, u.kode as u_kode, u.status as u_status
    from d
    left join tanggapan t on t.aduan_id = d.id and t.warga_id = ${sesi.id}
    left join lateral (
      select c.id, c.kode, c.status from aduan c
      where c.aduan_asal_id = d.id and c.status <> 'ditolak'
      order by c.dibuat_pada desc, c.id desc limit 1
    ) u on true
    ${o.tab === "perlu_dinilai" ? sql`where ${boleh}` : sql``}
    order by d.selesai_pada desc nulls last, d.id
    limit ${o.limit}`);
  return baris.map((b) => ({
    aduanId: b.aduan_id,
    kode: b.kode,
    kategoriNama: b.kategori_nama,
    alamat: b.alamat,
    opdNama: b.opd_nama,
    status: b.status,
    keparahan: Number(b.keparahan),
    skor: Number(b.skor),
    jumlahPelapor: Number(b.jumlah_pelapor),
    selesaiPada: tgl(b.selesai_pada),
    batasTanggapan: tgl(b.batas),
    bolehMenilai: b.boleh === true,
    peranSaya: b.peran,
    tanggapanSaya: b.t_nilai
      ? { nilai: b.t_nilai, bintang: b.t_bintang == null ? null : Number(b.t_bintang), komentar: b.t_komentar, dibuatPada: tgl(b.t_pada)! }
      : null,
    laporanUlang: b.u_id ? { id: b.u_id, kode: b.u_kode!, status: b.u_status! } : null,
  }));
}

/**
 * Daftar perbaikan yang bisa diverifikasi pelapor (utama atau pendukung). Hanya warga; role lain
 * `AksesDitolakError`. Hanya aduan `selesai|selesai_terverifikasi`, maks. 200, `selesaiPada` terbaru dulu
 * (tanpa riwayat selesai di akhir). Tab `perlu_dinilai` = `bolehMenilai` true, disaring di SQL sebelum limit.
 */
export async function listVerifikasiPerbaikan(
  sesi: SesiPengguna,
  filter: { tab: "perlu_dinilai" | "semua" },
): Promise<ItemVerifikasiPerbaikan[]> {
  pastikanWarga(sesi);
  return ambil(sesi, { tab: filter.tab, limit: LIMIT });
}

export type DetailVerifikasiPerbaikan = ItemVerifikasiPerbaikan & {
  fotoSebelumUrl: string | null;
  fotoSesudahUrl: string | null;
  jarakM: number | null;
  skorAi: number | null;
  ringkasan: RingkasanTanggapan;
};

async function urlAman(bucket: BucketFoto, path: string | null, fn: typeof urlFoto): Promise<string | null> {
  if (!path) return null;
  try {
    return (await fn(bucket, [path]))[path] ?? null;
  } catch (e) {
    console.error(`[getVerifikasiPerbaikan] gagal membuat URL foto ${bucket}: ${e instanceof Error ? e.name : typeof e}`);
    return null;
  }
}

/** Keyakinan AI (0-1) menjadi persen bulat dari `hasil_cek.ai`; null bila `ai` tidak ada atau rusak. Nilai disimpan apa adanya. */
export function skorAiDari(hasilCek: unknown): number | null {
  const o = hasilCek && typeof hasilCek === "object" && !Array.isArray(hasilCek) ? (hasilCek as { ai?: unknown }) : {};
  const ai = hasilBuktiSchema.safeParse(o.ai);
  return ai.success ? Math.round((ai.data as HasilBukti).keyakinan * 100) : null;
}

/**
 * Detail verifikasi perbaikan satu aduan untuk pelapornya. `null` bila bukan warga pelapor, aduan tidak ada,
 * bukan `selesai|selesai_terverifikasi`, atau id bukan uuid. Foto sebelum = `pathFotoSebelumAduan` (bucket
 * `laporan`), sesudah = bukti `lolos` terakhir (bucket `bukti`); URL gagal atau foto hilang = `null`.
 * Ringkasan hanya angka agregat, tanpa identitas atau komentar pelapor lain.
 */
export async function getVerifikasiPerbaikan(
  sesi: SesiPengguna,
  aduanId: string,
  deps: { urlFoto?: typeof urlFoto } = {},
): Promise<DetailVerifikasiPerbaikan | null> {
  pastikanWarga(sesi);
  if (!UUID.test(aduanId)) return null;
  const [item] = await ambil(sesi, { aduanId, limit: 1 });
  if (!item) return null;
  const [sesudah] = await db
    .select({ fotoPath: bukti.fotoPath, jarakM: bukti.jarakM, hasilCek: bukti.hasilCek })
    .from(bukti)
    .where(and(eq(bukti.aduanId, aduanId), eq(bukti.keputusan, "lolos")))
    .orderBy(desc(bukti.diambilPada), desc(bukti.id))
    .limit(1);
  const [sebelum, ringkasan] = await Promise.all([pathFotoSebelumAduan(aduanId), ringkasanTanggapan(aduanId)]);
  const fn = deps.urlFoto ?? urlFoto;
  const [fotoSebelumUrl, fotoSesudahUrl] = await Promise.all([
    urlAman("laporan", sebelum, fn),
    urlAman("bukti", sesudah?.fotoPath ?? null, fn),
  ]);
  return {
    ...item,
    fotoSebelumUrl,
    fotoSesudahUrl,
    jarakM: sesudah?.jarakM ?? null,
    skorAi: sesudah ? skorAiDari(sesudah.hasilCek) : null,
    ringkasan,
  };
}

export const PESAN_BUKAN_PELAPOR = "Aduan tidak ditemukan atau bukan laporan Anda.";
export const PESAN_BELUM_BISA_DINILAI = "Aduan ini belum bisa dinilai.";
export const PESAN_MASA_BERAKHIR = "Masa penilaian sudah berakhir.";
export const PESAN_SUDAH_MENILAI = "Anda sudah menilai perbaikan ini.";
export const CATATAN_BERES_PELAPOR = "Dinyatakan beres oleh pelapor.";

export type InputTanggapan =
  | { aduanId: string; nilai: "beres"; bintang?: number; komentar?: string }
  | { aduanId: string; nilai: "belum_beres"; alasan: string; fotoPath?: string };

export type LaporanUlang = { aduanId: string; kode: string; baru: boolean };
type HakMenilai = { ok: true; peran: "utama" | "pendukung"; status: StatusAduan } | { ok: false; pesan: string };

/** Hak menilai: pelapor → status → masa tanggapan (aturan tunggal di atas) → belum menilai. Dipakai pra-cek dan di bawah kunci. */
async function cekHakMenilai(
  klien: Pick<typeof db, "select" | "execute">,
  sesi: SesiPengguna,
  aduanId: string,
): Promise<HakMenilai> {
  const { masaTanggapanHari } = await bacaPengaturan(klien);
  const [r] = await klien.execute<{
    status: StatusAduan;
    peran: "utama" | "pendukung" | null;
    dalam_masa: boolean | null;
    sudah: boolean;
  }>(sql`
    select a.status,
           (select l.peran from laporan l
            where l.aduan_id = a.id and l.pelapor_id = ${sesi.id}
            order by (l.peran = 'utama') desc limit 1) as peran,
           ${dalamMasaTanggapanSql(selesaiPadaSql(sql`a.id`), masaTanggapanHari)} as dalam_masa,
           exists (select 1 from tanggapan t where t.aduan_id = a.id and t.warga_id = ${sesi.id}) as sudah
    from aduan a where a.id = ${aduanId}`);
  if (!r || r.peran === null) return { ok: false, pesan: PESAN_BUKAN_PELAPOR };
  if (!(STATUS_BISA_DINILAI as readonly string[]).includes(r.status)) return { ok: false, pesan: PESAN_BELUM_BISA_DINILAI };
  if (r.dalam_masa !== true) return { ok: false, pesan: PESAN_MASA_BERAKHIR };
  if (r.sudah) return { ok: false, pesan: PESAN_SUDAH_MENILAI };
  return { ok: true, peran: r.peran, status: r.status };
}

/** Pra-cek tanpa kunci (sebelum foto diunggah). Penentu akhirnya tetap `catatTanggapan`. */
export async function periksaHakMenilai(
  sesi: SesiPengguna,
  aduanId: string,
): Promise<{ ok: true } | { ok: false; pesan: string }> {
  pastikanWarga(sesi);
  const h = await cekHakMenilai(db, sesi, aduanId);
  return h.ok ? { ok: true } : h;
}

/**
 * Gabung ke anak aktif, atau buat aduan laporan ulang. Aduan asal sudah dikunci pemanggil, jadi tidak ada
 * dua penilai yang sama-sama membuat anak. Anak dikunci `for update`; Postgres menilai ulang syarat status
 * setelah menunggu kunci, sehingga anak yang keburu ditutup/digabung admin dilewati dan aduan baru dibuat.
 */
async function laporUlangTx(
  tx: Transaksi,
  sesi: SesiPengguna,
  asal: Pick<typeof aduan.$inferSelect, "id" | "kategoriId" | "keparahan" | "lokasi" | "alamat" | "kecamatanId">,
  isi: { alasan: string; fotoPath: string | null },
): Promise<{ laporanId: string; laporanUlang: LaporanUlang }> {
  // Jenis kerusakan aduan asal ikut disalin agar laporan ulang tidak tampil tanpa jenis di admin/OPD/petugas.
  const [j] = await tx
    .select({ jenis: sql<string | null>`coalesce(${laporan.hasilAi} ->> 'jenisKerusakan', ${laporan.hasilAi} ->> 'jenis_kerusakan')` })
    .from(laporan)
    .where(
      and(
        eq(laporan.aduanId, asal.id),
        sql`coalesce(${laporan.hasilAi} ->> 'jenisKerusakan', ${laporan.hasilAi} ->> 'jenis_kerusakan') is not null`,
      ),
    )
    .orderBy(sql`(${laporan.peran} = 'utama') desc`, asc(laporan.dibuatPada))
    .limit(1);
  const hasilAi = j?.jenis ? { sumber: "pelapor" as const, jenisKerusakan: j.jenis } : null;
  const [anak] = await tx
    .select({ id: aduan.id, kode: aduan.kode, lokasi: aduan.lokasi, alamat: aduan.alamat })
    .from(aduan)
    .where(and(eq(aduan.aduanAsalId, asal.id), notInArray(aduan.status, STATUS_NONAKTIF)))
    .orderBy(desc(aduan.dibuatPada), desc(aduan.id))
    .limit(1)
    .for("update");
  if (anak) {
    // Sudah pelapor anak (mis. "Saya juga mengalami"): pakai laporan itu, tidak dihitung dua kali.
    const laporanId =
      (await laporanWargaDiAduanTx(tx, anak.id, sesi.id)) ??
      (
        await tambahPendukungTx(tx, {
          aduanId: anak.id,
          pelaporId: sesi.id,
          lokasi: anak.lokasi,
          alamat: anak.alamat,
          deskripsi: isi.alasan,
          fotoPath: isi.fotoPath,
          hasilAi,
          keparahan: asal.keparahan,
        })
      ).id;
    return { laporanId, laporanUlang: { aduanId: anak.id, kode: anak.kode, baru: false } };
  }
  const h = await buatAduanDenganLaporanTx(tx, {
    pelaporId: sesi.id,
    kategoriId: asal.kategoriId,
    keparahan: asal.keparahan,
    lokasi: asal.lokasi,
    alamat: asal.alamat,
    kecamatanId: asal.kecamatanId,
    aduanAsalId: asal.id,
    jenisUlang: "belum_beres",
    deskripsi: isi.alasan,
    fotoPath: isi.fotoPath,
    hasilAi,
  });
  return { laporanId: h.laporan.id, laporanUlang: { aduanId: h.aduan.id, kode: h.aduan.kode, baru: true } };
}

export type HasilCatatTanggapan =
  /** `dataPublikBerubah` selalu `true` pada sukses: bintang, jumlah laporan/pendukung, dan status ikut tampil di data publik. */
  | { ok: true; status: StatusAduan; laporanUlang: LaporanUlang | null; dataPublikBerubah: boolean }
  | { ok: false; pesan: string };

/**
 * Catat satu penilaian dalam satu transaksi. Urutan kunci: aduan asal, lalu anak (selalu dari induk ke
 * anak). `gabungkanAduan` (sumber lalu tujuan) tidak bisa membentuk siklus dengan ini: ia tidak pernah
 * menunggu aduan asal sambil memegang anak, karena asal yang punya anak sudah `selesai` sehingga ditolak
 * pra-ceknya. `hitungUlangSkorAktif` (ubah bobot/lokasi penting) mengunci semua aduan aktif menurut urutan id, bukan
 * induk lalu anak, jadi deadlock dengan transaksi ini mungkin terjadi, jarang. Konflik kunci apa pun (deadlock,
 * lock timeout) menghasilkan `PESAN_SEDANG_DIUBAH` dan tidak ada yang tersimpan.
 * - Beres dari utama, status `selesai`, tanpa "belum beres": menjadi `selesai_terverifikasi` (sistem).
 * - Belum beres: laporan ulang (`laporUlangTx`); status dan riwayat asal tidak berubah. Alasan dan foto juga
 *   disimpan di `tanggapan` (`komentar`, `foto_path`) karena laporan anak bisa laporan lama warga itu.
 */
export async function catatTanggapan(sesi: SesiPengguna, input: InputTanggapan): Promise<HasilCatatTanggapan> {
  pastikanWarga(sesi);
  try {
    return await db.transaction(async (tx): Promise<HasilCatatTanggapan> => {
      const [asal] = await tx
        .select({
          id: aduan.id,
          kategoriId: aduan.kategoriId,
          keparahan: aduan.keparahan,
          lokasi: aduan.lokasi,
          alamat: aduan.alamat,
          kecamatanId: aduan.kecamatanId,
        })
        .from(aduan)
        .where(eq(aduan.id, input.aduanId))
        .for("update");
      if (!asal) return { ok: false, pesan: PESAN_BUKAN_PELAPOR };
      const hak = await cekHakMenilai(tx, sesi, asal.id);
      if (!hak.ok) return hak;

      if (input.nilai === "belum_beres") {
        const fotoPath = input.fotoPath ?? null;
        const u = await laporUlangTx(tx, sesi, asal, { alasan: input.alasan, fotoPath });
        await tx.insert(tanggapan).values({
          aduanId: asal.id,
          wargaId: sesi.id,
          nilai: "belum_beres",
          komentar: input.alasan,
          fotoPath,
          laporanId: u.laporanId,
        });
        // Laporan ulang baru sudah memberi tahu operator (laporan_ulang); jangan dobel.
        await notifikasiPenilaian(tx, asal.id, "belum_beres", u.laporanUlang.baru);
        return { ok: true, status: hak.status, laporanUlang: u.laporanUlang, dataPublikBerubah: true };
      }

      await tx.insert(tanggapan).values({
        aduanId: asal.id,
        wargaId: sesi.id,
        nilai: "beres",
        bintang: input.bintang ?? null,
        komentar: input.komentar ?? null,
      });
      let tutup = hak.peran === "utama" && hak.status === "selesai";
      if (tutup) {
        const [b] = await tx
          .select({ id: tanggapan.id })
          .from(tanggapan)
          .where(and(eq(tanggapan.aduanId, asal.id), eq(tanggapan.nilai, "belum_beres")))
          .limit(1);
        tutup = !b;
      }
      await notifikasiPenilaian(tx, asal.id, "beres");
      if (tutup) await ubahStatusAduanTx(tx, "sistem", asal.id, "selesai_terverifikasi", CATATAN_BERES_PELAPOR);
      return { ok: true, status: tutup ? "selesai_terverifikasi" : hak.status, laporanUlang: null, dataPublikBerubah: true };
    });
  } catch (e) {
    // Jaring pengaman: di bawah kunci aduan, penilaian ganda normalnya sudah tertangkap `cekHakMenilai`.
    if (adalahPelanggaranUnik(e, "tanggapan_aduan_warga_unik")) return { ok: false, pesan: PESAN_SUDAH_MENILAI };
    if (adalahKonflikKunci(e)) return { ok: false, pesan: PESAN_SEDANG_DIUBAH };
    throw e;
  }
}

export const CATATAN_MASA_BERAKHIR = "Masa penilaian berakhir tanpa keberatan.";

/**
 * Kandidat penutupan (internal, cron): aduan `selesai`, masa tanggapan lewat, tanpa penilaian `belum_beres`;
 * terlama dulu (`selesaiPada`, lalu id). Hanya penyaring awal tanpa kunci; keputusan ada di `tutupAduanBilaMasaHabis`.
 * `hanya` membatasi ke id tertentu (dipakai test supaya aduan lain tidak ikut ditutup), `kecuali` melewati id.
 */
export async function listAduanPenutupan(
  limit: number,
  o: { hanya?: string[]; kecuali?: string[] } = {},
): Promise<string[]> {
  if (o.hanya && o.hanya.length === 0) return [];
  const { masaTanggapanHari } = await bacaPengaturan();
  const selesai = selesaiPadaSql(sql`a.id`);
  const idDaftar = (ids: string[]) => sql.join(ids.map((i) => sql`${i}::uuid`), sql`, `);
  const baris = await db.execute<{ id: string }>(sql`
    select a.id from aduan a
    where a.status = 'selesai'
      and ${laluMasaTanggapanSql(selesai, masaTanggapanHari)}
      and not exists (select 1 from tanggapan t where t.aduan_id = a.id and t.nilai = 'belum_beres')
      ${o.hanya ? sql`and a.id in (${idDaftar(o.hanya)})` : sql``}
      ${o.kecuali && o.kecuali.length ? sql`and a.id not in (${idDaftar(o.kecuali)})` : sql``}
    order by ${selesai} asc, a.id asc
    limit ${limit}`);
  return baris.map((b) => b.id);
}

/**
 * Tutup satu aduan menjadi `selesai_terverifikasi` (aktor sistem, catatan `CATATAN_MASA_BERAKHIR`) bila
 * SEMUA syarat masih berlaku di bawah kunci: baris aduan dikunci `for update` (kunci yang sama dengan
 * `catatTanggapan`), lalu status `selesai`, masa lewat (jam DB, kebalikan aturan penilaian), dan tidak ada
 * `belum_beres` dicek ulang. Mengembalikan `true` bila ditutup, `false` bila syarat tidak lagi berlaku.
 */
export async function tutupAduanBilaMasaHabis(aduanId: string): Promise<boolean> {
  return db.transaction(async (tx) => {
    await tx.select({ id: aduan.id }).from(aduan).where(eq(aduan.id, aduanId)).for("update");
    const { masaTanggapanHari } = await bacaPengaturan(tx);
    const [r] = await tx.execute<{ ok: boolean }>(sql`
      select (a.status = 'selesai'
              and ${laluMasaTanggapanSql(selesaiPadaSql(sql`a.id`), masaTanggapanHari)}
              and not exists (select 1 from tanggapan t where t.aduan_id = a.id and t.nilai = 'belum_beres')
             ) as ok
      from aduan a where a.id = ${aduanId}`);
    if (r?.ok !== true) return false;
    await ubahStatusAduanTx(tx, "sistem", aduanId, "selesai_terverifikasi", CATATAN_MASA_BERAKHIR);
    return true;
  });
}
