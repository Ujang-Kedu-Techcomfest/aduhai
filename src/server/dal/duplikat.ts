import "server-only";
import { randomUUID } from "node:crypto";
import { and, asc, countDistinct, desc, eq, gte, inArray, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { aduan, cekKemiripan, kandidatDuplikat, kategori, laporan } from "@/db/schema";
import type { KodeKategori } from "@/domain/kategori";
import type { StatusAduan } from "@/domain/status";
import { TransisiTidakSahError } from "@/domain/status";
import type { SesiPengguna } from "@/server/auth";
import { AksesDitolakError, STATUS_NONAKTIF, ubahStatusAduanTx } from "@/server/dal/aduan";
import { hitungUlangSkor } from "@/server/dal/laporan";
import { notifikasiLaporanDigabung } from "@/server/dal/notifikasi";
import { PESAN_SEDANG_DIUBAH, adalahKonflikKunci } from "@/server/konflik-kunci";
import { catatAktivitas } from "@/server/dal/log-aktivitas";

/** Ambang keyakinan AI "sama" untuk dicatat sebagai kandidat duplikat. */
export const AMBANG_KANDIDAT_DUPLIKAT = 0.7;
/** Jendela waktu cek kemiripan yang masih dianggap berlaku saat laporan dikirim. */
export const JENDELA_CEK_MENIT = 60;

export type KandidatSerupa = {
  aduanId: string;
  kode: string;
  status: StatusAduan;
  alamat: string | null;
  jarakM: number;
  jumlahPelapor: number;
  fotoPath: string | null;
};

/** Aduan aktif sekategori dalam radius titik (urut jarak, maks `limit`). Tanpa identitas pelapor. */
export async function listKandidatSerupa(
  titik: { lat: number; lng: number },
  kategoriKode: KodeKategori,
  radiusM: number,
  limit = 3,
): Promise<KandidatSerupa[]> {
  const pusat = sql`ST_SetSRID(ST_MakePoint(${titik.lng}, ${titik.lat}), 4326)::geography`;
  const jarak = sql<number>`ST_Distance(${aduan.lokasi}::geography, ${pusat})`;
  const nonaktif = sql.join(
    STATUS_NONAKTIF.map((s) => sql`${s}`),
    sql`, `,
  );
  const baris = await db
    .select({
      aduanId: aduan.id,
      kode: aduan.kode,
      status: aduan.status,
      alamat: aduan.alamat,
      jarakM: jarak,
    })
    .from(aduan)
    .innerJoin(kategori, eq(kategori.id, aduan.kategoriId))
    .where(
      and(
        eq(kategori.kode, kategoriKode),
        sql`${aduan.status}::text not in (${nonaktif})`,
        sql`ST_DWithin(${aduan.lokasi}::geography, ${pusat}, ${radiusM})`,
      ),
    )
    .orderBy(jarak, asc(aduan.kode))
    .limit(limit);
  if (baris.length === 0) return [];
  const ids = baris.map((b) => b.aduanId);
  const [jumlah, utama] = await Promise.all([
    db
      .select({ aduanId: laporan.aduanId, n: countDistinct(laporan.pelaporId) })
      .from(laporan)
      .where(inArray(laporan.aduanId, ids))
      .groupBy(laporan.aduanId),
    db
      .select({ aduanId: laporan.aduanId, fotoPath: laporan.fotoPath })
      .from(laporan)
      .where(and(inArray(laporan.aduanId, ids), eq(laporan.peran, "utama")))
      .orderBy(asc(laporan.dibuatPada)),
  ]);
  const n = new Map(jumlah.map((j) => [j.aduanId, Number(j.n)]));
  const foto = new Map<string, string | null>();
  for (const u of utama) if (u.aduanId && !foto.has(u.aduanId)) foto.set(u.aduanId, u.fotoPath);
  return baris.map((b) => ({
    ...b,
    jarakM: Number(b.jarakM),
    jumlahPelapor: n.get(b.aduanId) ?? 0,
    fotoPath: foto.get(b.aduanId) ?? null,
  }));
}

export type CekKemiripanBaru = { aduanId: string; sama: boolean; keyakinan: number; alasan: string };

/** Batas pemanggilan AI pembanding foto per pelapor per `JENDELA_CEK_MENIT`. */
export const MAKS_PANGGILAN_AI_PER_JAM = 20;

/**
 * Simpan hasil perbandingan AI (dari server) untuk pelapor + hash foto ini. Satu pemanggilan AI =
 * satu `batch_id` (semua baris `hasil`), dipakai `hitungPanggilanAi` untuk membatasi pemakaian.
 */
export async function simpanCekKemiripan(
  pelaporId: string,
  fotoSha256: string,
  hasil: CekKemiripanBaru[],
  batchId: string = randomUUID(),
): Promise<void> {
  if (hasil.length === 0) return;
  await db.insert(cekKemiripan).values(hasil.map((h) => ({ ...h, pelaporId, fotoSha256, batchId })));
}

/** Penilaian AI terbaru per aduan untuk pelapor + hash foto ini dalam 60 menit terakhir. */
export async function listCekKemiripanBerlaku(
  pelaporId: string,
  fotoSha256: string,
  sekarang: Date = new Date(),
): Promise<Map<string, CekKemiripanBaru>> {
  const sejak = new Date(sekarang.getTime() - JENDELA_CEK_MENIT * 60 * 1000);
  const baris = await db
    .select({
      aduanId: cekKemiripan.aduanId,
      sama: cekKemiripan.sama,
      keyakinan: cekKemiripan.keyakinan,
      alasan: cekKemiripan.alasan,
    })
    .from(cekKemiripan)
    .where(
      and(
        eq(cekKemiripan.pelaporId, pelaporId),
        eq(cekKemiripan.fotoSha256, fotoSha256),
        gte(cekKemiripan.dibuatPada, sejak),
      ),
    )
    .orderBy(desc(cekKemiripan.dibuatPada), desc(cekKemiripan.id));
  const hasil = new Map<string, CekKemiripanBaru>();
  for (const b of baris) if (!hasil.has(b.aduanId)) hasil.set(b.aduanId, b); // terbaru dulu
  return hasil;
}

/** Jumlah pemanggilan AI (batch berbeda) oleh pelapor dalam 60 menit terakhir. */
export async function hitungPanggilanAi(pelaporId: string, sekarang: Date = new Date()): Promise<number> {
  const sejak = new Date(sekarang.getTime() - JENDELA_CEK_MENIT * 60 * 1000);
  const [r] = await db
    .select({ n: countDistinct(cekKemiripan.batchId) })
    .from(cekKemiripan)
    .where(and(eq(cekKemiripan.pelaporId, pelaporId), gte(cekKemiripan.dibuatPada, sejak)));
  return Number(r?.n ?? 0);
}

/**
 * Setelah aduan baru dibuat: cek kemiripan milik pelapor + hash foto ini dalam 60 menit terakhir
 * dengan `sama` dan keyakinan >= 0,7 menjadi `kandidat_duplikat` (terbuka). Pasangan yang sudah
 * ada diabaikan. Mengembalikan jumlah kandidat yang dicatat.
 */
export async function catatKandidatDuplikat(
  pelaporId: string,
  fotoSha256: string,
  aduanBaruId: string,
  sekarang: Date = new Date(),
): Promise<number> {
  const sejak = new Date(sekarang.getTime() - JENDELA_CEK_MENIT * 60 * 1000);
  const cek = await db
    .select({
      aduanId: cekKemiripan.aduanId,
      keyakinan: cekKemiripan.keyakinan,
      alasan: cekKemiripan.alasan,
    })
    .from(cekKemiripan)
    .where(
      and(
        eq(cekKemiripan.pelaporId, pelaporId),
        eq(cekKemiripan.fotoSha256, fotoSha256),
        gte(cekKemiripan.dibuatPada, sejak),
        eq(cekKemiripan.sama, true),
        gte(cekKemiripan.keyakinan, AMBANG_KANDIDAT_DUPLIKAT),
      ),
    );
  // Satu baris per aduan mirip: ambil keyakinan tertinggi bila dicek berulang.
  const terbaik = new Map<string, (typeof cek)[number]>();
  for (const c of cek) {
    if (c.aduanId === aduanBaruId) continue;
    const lama = terbaik.get(c.aduanId);
    if (!lama || c.keyakinan > lama.keyakinan) terbaik.set(c.aduanId, c);
  }
  if (terbaik.size === 0) return 0;
  const masuk = await db
    .insert(kandidatDuplikat)
    .values([...terbaik.values()].map((c) => ({ aduanId: aduanBaruId, aduanMiripId: c.aduanId, keyakinan: c.keyakinan, alasan: c.alasan })))
    .onConflictDoNothing()
    .returning({ id: kandidatDuplikat.id });
  return masuk.length;
}

export type HasilGabung =
  | { ok: true; kodeTujuan: string; jumlahLaporanDipindah: number }
  | { ok: false; pesan: string };

const PESAN_SUMBER = "Hanya aduan yang menunggu verifikasi yang dapat digabung.";
const PESAN_TUJUAN_DITUTUP = "Aduan tujuan sudah ditutup.";

/** Dilempar dari `efek` agar transaksi `ubahStatusAduan` dibatalkan, lalu diubah menjadi `{ ok:false }`. */
class TujuanDitutupError extends Error {}
class TujuanTidakAdaError extends Error {}

function pastikanAdmin(sesi: SesiPengguna): void {
  if (sesi.role !== "admin") throw new AksesDitolakError();
}

/**
 * Gabungkan aduan `sumberId` ke `tujuanId` (admin saja, satu transaksi). Semua laporan sumber pindah
 * ke tujuan sebagai `pendukung` / `digabung`; sumber menjadi `ditolak` lewat `ubahStatusAduan`
 * (catatan "Digabung ke {kode}" + catatan admin); kandidat duplikat pasangan ini (dua arah)
 * menjadi `digabung`; skor tujuan dihitung ulang.
 *
 * Penguncian: sumber dan tujuan dikunci sekaligus dalam urutan id (`for update`), sama dengan kunci massal
 * `hitungUlangSkorAktif`, sehingga tidak ada siklus kunci (juga antar dua gabung silang).
 * Pelanggaran aturan bisnis dikembalikan sebagai `{ ok:false, pesan }` tanpa perubahan.
 */
export async function gabungkanAduan(
  sesi: SesiPengguna,
  sumberId: string,
  tujuanId: string,
  catatan?: string,
): Promise<HasilGabung> {
  pastikanAdmin(sesi);
  if (sumberId === tujuanId) return { ok: false, pesan: "Aduan tidak dapat digabung dengan dirinya sendiri." };

  // Pra-cek tanpa kunci agar kegagalan aturan bisnis tidak mengubah apa pun; diperiksa ulang di bawah kunci.
  const [sumber] = await db.select({ status: aduan.status }).from(aduan).where(eq(aduan.id, sumberId));
  if (sumber && sumber.status !== "menunggu_verifikasi") return { ok: false, pesan: PESAN_SUMBER };
  const [tujuan] = await db.select({ status: aduan.status, kode: aduan.kode }).from(aduan).where(eq(aduan.id, tujuanId));
  if (!tujuan) return { ok: false, pesan: "Aduan tujuan tidak ditemukan." };
  if ((STATUS_NONAKTIF as readonly string[]).includes(tujuan.status)) return { ok: false, pesan: PESAN_TUJUAN_DITUTUP };

  const catatanAdmin = catatan?.trim();
  const kodeTujuan = tujuan.kode;
  const catatanRiwayat = `Digabung ke ${kodeTujuan}${catatanAdmin ? `: ${catatanAdmin}` : ""}`;
  let dipindah = 0;
  try {
    await db.transaction(async (tx0) => {
      // Kunci sumber dan tujuan sekaligus dalam urutan id (sama dengan kunci massal `hitungUlangSkorAktif`): tanpa siklus.
      await tx0.execute(sql`select id from aduan where id in (${sumberId}, ${tujuanId}) order by id for update`);
      await ubahStatusAduanTx(
        tx0,
        { sesi },
        sumberId,
        "ditolak",
        catatanRiwayat,
        undefined,
        async (tx) => {
          const [t] = await tx
            .select({ status: aduan.status })
            .from(aduan)
            .where(eq(aduan.id, tujuanId))
            .for("update");
          if (!t) throw new TujuanTidakAdaError();
          if ((STATUS_NONAKTIF as readonly string[]).includes(t.status)) throw new TujuanDitutupError();
          const pindah = await tx
            .update(laporan)
            .set({ aduanId: tujuanId, peran: "pendukung", statusLaporan: "digabung" })
            .where(eq(laporan.aduanId, sumberId))
            .returning({ id: laporan.id });
          dipindah = pindah.length;
          // Pemilik tiap laporan yang pindah (utama dan pendukung) diberi tahu; sumber tidak lagi punya laporan,
          // jadi notifikasi "ditolak" status aduan tidak sampai ke mereka.
          await notifikasiLaporanDigabung(tx, pindah.map((l) => l.id), tujuanId);
          await tx
            .update(kandidatDuplikat)
            .set({ status: "digabung", diputuskanOleh: sesi.id, diputuskanPada: new Date() })
            .where(
              and(
                eq(kandidatDuplikat.status, "terbuka"),
                or(
                  and(eq(kandidatDuplikat.aduanId, sumberId), eq(kandidatDuplikat.aduanMiripId, tujuanId)),
                  and(eq(kandidatDuplikat.aduanId, tujuanId), eq(kandidatDuplikat.aduanMiripId, sumberId)),
                ),
              ),
            );
          // Kandidat terbuka lain yang menunjuk sumber dialihkan ke tujuan (lewati pasangan diri sendiri
          // dan pasangan yang sudah ada), agar penandanya tetap berlaku terhadap aduan hasil gabungan.
          await tx.execute(sql`
            update kandidat_duplikat k set aduan_mirip_id = ${tujuanId}
            where k.status = 'terbuka' and k.aduan_mirip_id = ${sumberId} and k.aduan_id <> ${tujuanId}
              and not exists (select 1 from kandidat_duplikat x where x.aduan_id = k.aduan_id and x.aduan_mirip_id = ${tujuanId})`);
          await tx.execute(sql`
            update kandidat_duplikat k set aduan_id = ${tujuanId}
            where k.status = 'terbuka' and k.aduan_id = ${sumberId} and k.aduan_mirip_id <> ${tujuanId}
              and not exists (select 1 from kandidat_duplikat x where x.aduan_id = ${tujuanId} and x.aduan_mirip_id = k.aduan_mirip_id)`);
          await hitungUlangSkor(tx, tujuanId);
        },
      );
    });
  } catch (e) {
    if (e instanceof TujuanDitutupError) return { ok: false, pesan: PESAN_TUJUAN_DITUTUP };
    if (e instanceof TujuanTidakAdaError) return { ok: false, pesan: "Aduan tujuan tidak ditemukan." };
    if (e instanceof TransisiTidakSahError) return { ok: false, pesan: PESAN_SUMBER };
    if (adalahKonflikKunci(e)) return { ok: false, pesan: PESAN_SEDANG_DIUBAH };
    throw e;
  }
  return { ok: true, kodeTujuan, jumlahLaporanDipindah: dipindah };
}

/** Abaikan kandidat duplikat yang masih terbuka (admin saja). */
export async function abaikanKandidatDuplikat(
  sesi: SesiPengguna,
  kandidatId: string,
): Promise<{ ok: true } | { ok: false; pesan: string }> {
  pastikanAdmin(sesi);
  return db.transaction(async (tx) => {
    const r = await tx
      .update(kandidatDuplikat)
      .set({ status: "diabaikan", diputuskanOleh: sesi.id, diputuskanPada: new Date() })
      .where(and(eq(kandidatDuplikat.id, kandidatId), eq(kandidatDuplikat.status, "terbuka")))
      .returning({ id: kandidatDuplikat.id, aduanId: kandidatDuplikat.aduanId, miripId: kandidatDuplikat.aduanMiripId });
    if (r.length === 0) return { ok: false as const, pesan: "Kandidat duplikat tidak ditemukan atau sudah diputuskan." };
    const [a] = await tx.select({ kode: aduan.kode }).from(aduan).where(eq(aduan.id, r[0].aduanId));
    const [b] = await tx.select({ kode: aduan.kode }).from(aduan).where(eq(aduan.id, r[0].miripId));
    await catatAktivitas(tx, {
      pelaku: sesi,
      tindakan: "abaikan_kandidat_duplikat",
      objek: { jenis: "aduan", id: r[0].aduanId, label: a?.kode ?? null },
      rincian: { aduanMirip: b?.kode },
    });
    return { ok: true as const };
  });
}
