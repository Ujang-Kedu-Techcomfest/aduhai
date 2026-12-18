import "server-only";
import { and, asc, eq, inArray, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { aduan, laporan, opd } from "@/db/schema";
import { urlFotoLaporan } from "@/server/foto";
import { pathFotoSebelumAduan } from "@/server/dal/bukti";
import { formatWaktuIndonesia } from "@/components/warga/detail-aduan-helper";
import type { ItemPendukungLaporanku } from "@/components/warga/laporanku-helper";

/**
 * Memuat daftar laporan warga (utama + pendukung) pada aduan yang sama tanpa PII pelapor.
 * Menandatangani URL foto secara batch melalui bucket privat `laporan`.
 */
export async function muatLaporanPendukungUntukAduan(
  aduanId: string,
  pelaporIdSaatIni: string,
): Promise<ItemPendukungLaporanku[]> {
  const baris = await db
    .select({
      kode: laporan.kode,
      peran: laporan.peran,
      fotoPath: laporan.fotoPath,
      deskripsi: laporan.deskripsi,
      alamat: laporan.alamat,
      dibuatPada: laporan.dibuatPada,
      pelaporId: laporan.pelaporId,
    })
    .from(laporan)
    .where(and(eq(laporan.aduanId, aduanId), ne(laporan.statusLaporan, "ditolak")))
    .orderBy(asc(laporan.dibuatPada), asc(laporan.id));

  // Laporan ulang ("belum beres") boleh tanpa foto: laporan tanpa foto memakai foto aduan asal (rantai).
  const [induk] = (await db.execute(sql`
    select a.aduan_asal_id as "asalId", asal.kode as "asalKode"
    from aduan a left join aduan asal on asal.id = a.aduan_asal_id
    where a.id = ${aduanId}::uuid`)) as unknown as Array<{ asalId: string | null; asalKode: string | null }>;
  const pathAsal =
    induk?.asalId && baris.some((r) => !r.fotoPath) ? await pathFotoSebelumAduan(aduanId).catch(() => null) : null;

  const daftarPath = Array.from(
    new Set(
      [...baris.map((r) => r.fotoPath), pathAsal]
        .filter((p): p is string => typeof p === "string" && p.length > 0),
    ),
  );

  const petaFoto =
    daftarPath.length > 0
      ? await urlFotoLaporan(daftarPath).catch(
          (): Record<string, string> => ({}),
        )
      : {};

  let urutanPendukung = 0;

  return baris.map((row) => {
    const adalahUtama = row.peran === "utama";
    if (!adalahUtama) {
      urutanPendukung += 1;
    }

    return {
      kode: row.kode,
      peran: row.peran,
      label: adalahUtama ? "Laporan Induk" : `Laporan Pendukung #${urutanPendukung}`,
      tag: adalahUtama ? "Pelapor Utama" : `Pendukung #${urutanPendukung}`,
      waktu: formatWaktuIndonesia(new Date(row.dibuatPada)),
      deskripsi: row.deskripsi,
      alamat: row.alamat,
      fotoUrl: row.fotoPath ? (petaFoto[row.fotoPath] ?? null) : pathAsal ? (petaFoto[pathAsal] ?? null) : null,
      fotoAsalKode: !row.fotoPath && pathAsal && petaFoto[pathAsal] ? induk?.asalKode ?? null : null,
      milikSaya: row.pelaporId === pelaporIdSaatIni,
    };
  });
}

export interface RingkasanAduanItem {
  skorPrioritas: number;
  keparahan: 1 | 2 | 3 | 4 | 5;
  jumlahPelapor: number;
  jenisKerusakan: string | null;
  /** OPD yang benar-benar ditugaskan; null bila belum didisposisikan. */
  opd: { nama: string; singkatan: string } | null;
  adaFoto: boolean;
  /** Signed URL foto kartu (foto laporan sendiri, atau foto aduan asal untuk laporan ulang tanpa foto). */
  fotoUrl: string | null;
  /** Laporan ulang terbaru yang tidak ditolak dari aduan ini (penilaian "belum beres" atau laporan dekat aduan selesai). */
  laporanUlang: { id: string; kode: string; dibuatPada: string } | null;
}

/**
 * Memuat ringkasan skor, keparahan, jumlah pelapor, jenis kerusakan utama,
 * dan ketersediaan foto untuk seluruh aduan di daftar Laporanku dalam satu query.
 */
// Di subquery, Drizzle menulis kolom tanpa nama tabel ("id"), yang lalu terbaca sebagai kolom tabel dalam
// (mis. laporan.id). Kolom aduan luar ditulis lengkap.
const A_ID = sql.raw(`"aduan"."id"`);
const A_ASAL = sql.raw(`"aduan"."aduan_asal_id"`);

export async function muatRingkasanAduanWarga(
  aduanIds: string[],
): Promise<Record<string, RingkasanAduanItem>> {
  const ids = Array.from(new Set(aduanIds.filter(Boolean)));
  if (ids.length === 0) return {};

  const baris = await db
    .select({
      id: aduan.id,
      skorPrioritas: aduan.skorPrioritas,
      keparahan: aduan.keparahan,
      opdNama: opd.nama,
      opdSingkatan: opd.singkatan,
      jumlahPelapor: sql<number>`(
        select count(distinct l.pelapor_id)::int
        from laporan l
        where l.aduan_id = ${A_ID}
      )`,
      jenisKerusakan: sql<string | null>`coalesce((
        select coalesce(l.hasil_ai->>'jenisKerusakan', l.hasil_ai->>'jenis_kerusakan')
        from laporan l
        where l.aduan_id = ${A_ID}
          and coalesce(l.hasil_ai->>'jenisKerusakan', l.hasil_ai->>'jenis_kerusakan') is not null
        order by (l.peran = 'utama') desc, l.dibuat_pada asc
        limit 1
      ), (
        select coalesce(l.hasil_ai->>'jenisKerusakan', l.hasil_ai->>'jenis_kerusakan')
        from laporan l
        where l.aduan_id = ${A_ASAL}
          and coalesce(l.hasil_ai->>'jenisKerusakan', l.hasil_ai->>'jenis_kerusakan') is not null
        order by (l.peran = 'utama') desc, l.dibuat_pada asc
        limit 1
      ))`,
      fotoPath: sql<string | null>`coalesce((
        select l.foto_path from laporan l
        where l.aduan_id = ${A_ID} and l.foto_path is not null and l.status_laporan <> 'ditolak'
        order by (l.peran = 'utama') desc, l.dibuat_pada asc limit 1
      ), (
        select l.foto_path from laporan l
        where l.aduan_id = ${A_ASAL} and l.foto_path is not null and l.status_laporan <> 'ditolak'
        order by (l.peran = 'utama') desc, l.dibuat_pada asc limit 1
      ))`,
      laporanUlang: sql<{ id: string; kode: string; dibuatPada: string } | null>`(
        select json_build_object('id', c.id, 'kode', c.kode, 'dibuatPada', c.dibuat_pada)
        from aduan c
        where c.aduan_asal_id = ${A_ID} and c.status <> 'ditolak'
        order by c.dibuat_pada desc, c.id desc limit 1
      )`,
      adaFoto: sql<boolean>`exists (
        select 1
        from laporan l
        where l.aduan_id in (${A_ID}, ${A_ASAL})
          and l.foto_path is not null
          and l.status_laporan <> 'ditolak'
      )`,
    })
    .from(aduan)
    .leftJoin(opd, eq(opd.id, aduan.opdId))
    .where(inArray(aduan.id, ids));

  const daftarPath = Array.from(new Set(baris.map((r) => r.fotoPath).filter((p): p is string => !!p)));
  const petaFoto =
    daftarPath.length > 0 ? await urlFotoLaporan(daftarPath).catch((): Record<string, string> => ({})) : {};

  const hasil: Record<string, RingkasanAduanItem> = {};
  for (const r of baris) {
    hasil[r.id] = {
      skorPrioritas: Number(r.skorPrioritas ?? 0),
      keparahan: Math.min(5, Math.max(1, Math.round(Number(r.keparahan ?? 3)))) as
        | 1
        | 2
        | 3
        | 4
        | 5,
      jumlahPelapor: Math.max(1, Number(r.jumlahPelapor ?? 1)),
      jenisKerusakan: r.jenisKerusakan ?? null,
      opd: r.opdNama ? { nama: r.opdNama, singkatan: r.opdSingkatan ?? "" } : null,
      adaFoto: Boolean(r.adaFoto),
      fotoUrl: r.fotoPath ? (petaFoto[r.fotoPath] ?? null) : null,
      laporanUlang: r.laporanUlang
        ? { id: r.laporanUlang.id, kode: r.laporanUlang.kode, dibuatPada: String(r.laporanUlang.dibuatPada) }
        : null,
    };
  }
  return hasil;
}
