import "server-only";
import { notifikasiStatusAduan } from "@/server/dal/notifikasi";
import { and, asc, desc, eq, exists, inArray, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { aduan, kategori, laporan, riwayatStatus } from "@/db/schema";
import {
  type Aktor,
  type StatusAduan,
  assertTransisi,
  catatanWajib,
} from "@/domain/status";
import type { SesiPengguna } from "@/server/auth";

export type AduanRingkas = {
  id: string;
  kode: string;
  status: StatusAduan;
  kategoriNama: string;
  alamat: string | null;
  skorPrioritas: number;
  opdId: string | null;
  petugasId: string | null;
  dibuatPada: Date;
  /** Hanya diisi `listAduan`. */
  targetSelesai?: string | null;
};

/** Aduan di luar cakupan role aktor. */
export class AksesDitolakError extends Error {
  constructor(message = "Akses ke aduan ditolak") {
    super(message);
    this.name = "AksesDitolakError";
  }
}

/** Aduan tidak ada (dilempar untuk admin/sistem; non-admin mendapat `AksesDitolakError`). */
export class AduanTidakDitemukanError extends Error {
  constructor(aduanId: string) {
    super(`Aduan tidak ditemukan: ${aduanId}`);
    this.name = "AduanTidakDitemukanError";
  }
}

export class CatatanWajibError extends Error {
  constructor(message = "Catatan wajib diisi untuk perubahan status ini") {
    super(message);
    this.name = "CatatanWajibError";
  }
}

/** Status akhir: aduan tidak lagi aktif (tidak menerima dukungan, tidak muncul di daftar dekat). */
export const STATUS_NONAKTIF: StatusAduan[] = ["ditolak", "selesai", "selesai_terverifikasi"];
const LIMIT_BAWAAN = 50;

/**
 * Kondisi cakupan per role. `undefined` = tanpa batas (admin).
 * Fail-closed: operator tanpa opdId tidak melihat apa pun.
 */
export function cakupan(sesi: SesiPengguna): SQL | undefined {
  switch (sesi.role) {
    case "admin":
      return undefined;
    case "operator":
      return sesi.opdId ? eq(aduan.opdId, sesi.opdId) : sql`false`;
    case "petugas":
      return eq(aduan.petugasId, sesi.id);
    case "warga":
      return exists(
        db
          .select({ x: sql`1` })
          .from(laporan)
          .where(and(eq(laporan.aduanId, aduan.id), eq(laporan.pelaporId, sesi.id))),
      );
    default:
      return sql`false`;
  }
}

const kolomRingkas = {
  id: aduan.id,
  kode: aduan.kode,
  status: aduan.status,
  kategoriNama: kategori.nama,
  alamat: aduan.alamat,
  skorPrioritas: aduan.skorPrioritas,
  opdId: aduan.opdId,
  petugasId: aduan.petugasId,
  dibuatPada: aduan.dibuatPada,
  targetSelesai: aduan.targetSelesai,
};

export async function listAduan(
  sesi: SesiPengguna,
  filter: { status?: StatusAduan[]; limit?: number } = {},
): Promise<AduanRingkas[]> {
  const where = and(
    cakupan(sesi),
    filter.status && filter.status.length > 0 ? inArray(aduan.status, filter.status) : undefined,
  );
  return db
    .select(kolomRingkas)
    .from(aduan)
    .innerJoin(kategori, eq(kategori.id, aduan.kategoriId))
    .where(where)
    .orderBy(desc(aduan.skorPrioritas), asc(aduan.dibuatPada))
    .limit(filter.limit ?? LIMIT_BAWAAN);
}

export async function getAduan(sesi: SesiPengguna, id: string): Promise<AduanRingkas | null> {
  const [baris] = await db
    .select(kolomRingkas)
    .from(aduan)
    .innerJoin(kategori, eq(kategori.id, aduan.kategoriId))
    .where(and(eq(aduan.id, id), cakupan(sesi)))
    .limit(1);
  return baris ?? null;
}

/**
 * Aduan milik warga pelapor menurut kode: kode aduan (`ADH-…`) atau kode laporannya sendiri (`ADU-…`), tanpa
 * pandang huruf. Cakupan sama dengan `getAduan` untuk warga (hanya aduan yang punya laporan miliknya); role selain
 * warga dan kode tak dikenal mengembalikan `null`. Satu query ber-indeks, menggantikan memuat daftar publik 100 item.
 */
export async function getAduanWargaByKode(sesi: SesiPengguna, kodeMasukan: string): Promise<AduanRingkas | null> {
  if (sesi.role !== "warga") return null;
  const kode = kodeMasukan.trim().toUpperCase();
  if (!kode || kode.length > 40) return null;
  const [baris] = await db
    .select(kolomRingkas)
    .from(aduan)
    .innerJoin(kategori, eq(kategori.id, aduan.kategoriId))
    .where(
      and(
        cakupan(sesi),
        or(
          eq(aduan.kode, kode),
          exists(
            db
              .select({ x: sql`1` })
              .from(laporan)
              .where(and(eq(laporan.aduanId, aduan.id), eq(laporan.kode, kode), eq(laporan.pelaporId, sesi.id))),
          ),
        ),
      ),
    )
    .limit(1);
  return baris ?? null;
}

/** Aduan dalam radius (meter) dari titik, urut jarak. Tanpa pembatasan role: untuk cek duplikat. */
export async function cariAduanDalamRadius(
  titik: { lat: number; lng: number },
  radiusM: number,
  opsi: { statusAktifSaja?: boolean } = {},
): Promise<Array<{ id: string; kode: string; jarakM: number }>> {
  const pusat = sql`ST_SetSRID(ST_MakePoint(${titik.lng}, ${titik.lat}), 4326)::geography`;
  const jarak = sql<number>`ST_Distance(${aduan.lokasi}::geography, ${pusat})`;
  const baris = await db
    .select({ id: aduan.id, kode: aduan.kode, jarakM: jarak })
    .from(aduan)
    .where(
      and(
        sql`ST_DWithin(${aduan.lokasi}::geography, ${pusat}, ${radiusM})`,
        opsi.statusAktifSaja
          ? sql`${aduan.status} not in (${sql.join(
              STATUS_NONAKTIF.map((s) => sql`${s}`),
              sql`, `,
            )})`
          : undefined,
      ),
    )
    .orderBy(jarak);
  return baris.map((b) => ({ ...b, jarakM: Number(b.jarakM) }));
}

/** Tipe transaksi Drizzle yang diteruskan ke `efek` pada `ubahStatusAduan`. */
export type Transaksi = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Kolom penugasan yang ikut di-update dalam `update` yang sama dengan status. */
export type SetPenugasan = {
  opdId?: string | null;
  petugasId?: string | null;
  targetSelesai?: string | null;
};

/**
 * Ubah status dalam satu transaksi (baris dikunci), tegakkan cakupan dinas dan
 * tabel transisi, lalu catat `riwayat_status`. `"sistem"` mencatat `oleh = null`.
 * `set` di-update bersama status; `efek` berjalan dalam transaksi yang sama
 * setelah update + riwayat (error di `efek` membatalkan semuanya).
 */
export async function ubahStatusAduan(
  aktor: { sesi: SesiPengguna } | "sistem",
  aduanId: string,
  ke: StatusAduan,
  catatan?: string,
  set?: SetPenugasan,
  efek?: (tx: Transaksi) => Promise<void>,
): Promise<void> {
  await db.transaction((tx) => ubahStatusAduanTx(tx, aktor, aduanId, ke, catatan, set, efek));
}

/**
 * Isi `ubahStatusAduan` di dalam transaksi milik pemanggil, supaya langkah lain (insert aduan,
 * laporan, tanggapan, dst.) bisa satu transaksi dengan perubahan status. Urutan kunci tetap:
 * baris aduan dikunci (`for update`) lebih dulu, baru `efek` dan penulisan lain. Pemanggil yang
 * mengunci tabel lain wajib melakukannya SETELAH memanggil fungsi ini.
 */
export async function ubahStatusAduanTx(
  tx: Transaksi,
  aktor: { sesi: SesiPengguna } | "sistem",
  aduanId: string,
  ke: StatusAduan,
  catatan?: string,
  set?: SetPenugasan,
  efek?: (tx: Transaksi) => Promise<void>,
): Promise<void> {
  const sesi = aktor === "sistem" ? null : aktor.sesi;
  const peran: Aktor = sesi ? sesi.role : "sistem";

  const [a] = await tx
    .select({ status: aduan.status, opdId: aduan.opdId, petugasId: aduan.petugasId })
    .from(aduan)
    .where(eq(aduan.id, aduanId))
    .for("update");

  const privilese = peran === "admin" || peran === "sistem";
  if (!a) {
    if (privilese) throw new AduanTidakDitemukanError(aduanId);
    throw new AksesDitolakError();
  }
  if (sesi && !privilese) {
    const boleh =
      (peran === "operator" && sesi.opdId !== null && a.opdId === sesi.opdId) ||
      (peran === "petugas" && a.petugasId === sesi.id);
    if (!boleh) throw new AksesDitolakError();
  }

  assertTransisi(a.status, ke, peran);
  if (catatanWajib(a.status, ke, peran) && !catatan?.trim()) {
    throw new CatatanWajibError();
  }

  if (ke === "dikerjakan" && a.status === "didisposisikan" && !set?.petugasId) {
    throw new Error("petugasId wajib untuk dikerjakan");
  }
  if (ke === "didisposisikan" && !set?.opdId) {
    throw new Error("opdId wajib untuk didisposisikan");
  }

  await tx
    .update(aduan)
    .set({ ...set, status: ke, diperbaruiPada: new Date() })
    .where(eq(aduan.id, aduanId));
  await tx.insert(riwayatStatus).values({
    aduanId,
    dari: a.status,
    ke,
    oleh: sesi?.id ?? null,
    catatan: catatan ?? null,
  });
  if (efek) await efek(tx);
  await notifikasiStatusAduan(tx, aduanId, a.status, ke, catatan);
}
