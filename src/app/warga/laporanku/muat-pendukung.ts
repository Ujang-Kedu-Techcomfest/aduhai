import "server-only";
import { and, asc, eq, inArray, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { aduan, laporan } from "@/db/schema";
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
    .orderBy(asc(laporan.dibuatPada));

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
  adaFoto: boolean;
}

/**
 * Memuat ringkasan skor, keparahan, jumlah pelapor, jenis kerusakan utama,
 * dan ketersediaan foto untuk seluruh aduan di daftar Laporanku dalam satu query.
 */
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
      jumlahPelapor: sql<number>`(
        select count(distinct l.pelapor_id)::int
        from laporan l
        where l.aduan_id = ${aduan.id}
      )`,
      jenisKerusakan: sql<string | null>`coalesce((
        select l.hasil_ai->>'jenisKerusakan'
        from laporan l
        where l.aduan_id = ${aduan.id} and l.peran = 'utama'
        order by l.dibuat_pada asc
        limit 1
      ), (
        select l.hasil_ai->>'jenisKerusakan'
        from laporan l
        where l.aduan_id = ${aduan.aduanAsalId} and l.hasil_ai->>'jenisKerusakan' is not null
        order by (l.peran = 'utama') desc, l.dibuat_pada asc
        limit 1
      ))`,
      adaFoto: sql<boolean>`exists (
        select 1
        from laporan l
        where l.aduan_id in (${aduan.id}, ${aduan.aduanAsalId})
          and l.foto_path is not null
          and l.status_laporan <> 'ditolak'
      )`,
    })
    .from(aduan)
    .where(inArray(aduan.id, ids));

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
      adaFoto: Boolean(r.adaFoto),
    };
  }
  return hasil;
}
