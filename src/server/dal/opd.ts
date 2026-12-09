import "server-only";
import { and, asc, eq, inArray, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { kabupatenKota, kategori, opd, opdKategori } from "@/db/schema";
import { buatAkunDinas } from "@/server/akun-dinas";
import type { SesiPengguna } from "@/server/auth";
import { AksesDitolakError, STATUS_NONAKTIF, type Transaksi } from "@/server/dal/aduan";
import {
  type InputTambahOpd,
  type InputUbahOpd,
  skemaTambahOpd,
  skemaUbahOpd,
} from "@/server/skema-aksi";
import { catatAktivitas } from "@/server/dal/log-aktivitas";

export type HasilOpd = { ok: true } | { ok: false; pesan: string };
export type HasilBuatOpd = { ok: true; opdId: string; operatorId: string } | { ok: false; pesan: string };

const PESAN_SINGKATAN_DUPLIKAT = "Singkatan OPD sudah dipakai.";
const PESAN_TIDAK_ADA = "OPD tidak ditemukan.";
const PESAN_KATEGORI = "Kategori tidak valid.";

function pastikanAdmin(sesi: SesiPengguna): void {
  if (sesi.role !== "admin") throw new AksesDitolakError();
}

const daftarNonaktif = sql.join(STATUS_NONAKTIF.map((s) => sql`${s}`), sql`, `);

export type OpdAdmin = {
  id: string;
  nama: string;
  singkatan: string;
  aktif: boolean;
  kategori: Array<{ kode: string; nama: string }>;
  jumlahOperator: number;
  jumlahPetugas: number;
  /** Aduan milik OPD dengan status selain ditolak/selesai/selesai_terverifikasi. */
  aduanAktif: number;
};

/** Semua OPD (aktif dan nonaktif), urut nama. Hanya dipanggil dari halaman/aksi admin. */
export async function listOpd(sesi: SesiPengguna): Promise<OpdAdmin[]> {
  pastikanAdmin(sesi);
  const [baris, kats] = await Promise.all([
    db
      .select({
        id: opd.id,
        nama: opd.nama,
        singkatan: opd.singkatan,
        aktif: opd.aktif,
        jumlahOperator: sql<number>`(select count(*)::int from profil p where p.opd_id = "opd"."id" and p.role = 'operator')`,
        jumlahPetugas: sql<number>`(select count(*)::int from profil p where p.opd_id = "opd"."id" and p.role = 'petugas')`,
        aduanAktif: sql<number>`(select count(*)::int from aduan a where a.opd_id = "opd"."id" and a.status::text not in (${daftarNonaktif}))`,
      })
      .from(opd)
      .orderBy(asc(opd.nama), asc(opd.id)),
    db
      .select({ opdId: opdKategori.opdId, kode: kategori.kode, nama: kategori.nama })
      .from(opdKategori)
      .innerJoin(kategori, eq(kategori.id, opdKategori.kategoriId))
      .orderBy(asc(kategori.nama)),
  ]);
  return baris.map((b) => ({
    ...b,
    jumlahOperator: Number(b.jumlahOperator),
    jumlahPetugas: Number(b.jumlahPetugas),
    aduanAktif: Number(b.aduanAktif),
    kategori: kats.filter((k) => k.opdId === b.id).map(({ kode, nama }) => ({ kode, nama })),
  }));
}

function adalahPelanggaranUnik(e: unknown): boolean {
  for (let x: unknown = e; x && typeof x === "object"; x = (x as { cause?: unknown }).cause) {
    if ((x as { code?: unknown }).code === "23505") return true;
  }
  return false;
}

/** Singkatan dipakai OPD lain di kabupaten/kota yang sama (tanpa membedakan huruf besar/kecil). */
async function singkatanDipakai(tx: Transaksi, kotaId: string, singkatan: string, kecualiId?: string): Promise<boolean> {
  const [r] = await tx
    .select({ id: opd.id })
    .from(opd)
    .where(and(eq(opd.kabupatenKotaId, kotaId), sql`lower(${opd.singkatan}) = lower(${singkatan})`, kecualiId ? ne(opd.id, kecualiId) : undefined))
    .limit(1);
  return !!r;
}

async function idKategori(tx: Transaksi, kode: string[]): Promise<string[] | null> {
  const unik = [...new Set(kode)];
  const baris = await tx.select({ id: kategori.id }).from(kategori).where(inArray(kategori.kode, unik));
  return baris.length === unik.length ? baris.map((b) => b.id) : null;
}

/**
 * Buat OPD + `opd_kategori`, lalu akun operator pertamanya (`buatAkunDinas`). OPD dan kategori dibuat
 * dalam satu transaksi; bila akun gagal, OPD baru dihapus lagi (`opd_kategori` ikut terhapus) dan pesan
 * akun dikembalikan. `deps.buatAkun` hanya untuk uji.
 */
export async function buatOpd(
  sesi: SesiPengguna,
  input: InputTambahOpd,
  deps: { buatAkun?: typeof buatAkunDinas } = {},
): Promise<HasilBuatOpd> {
  pastikanAdmin(sesi);
  const p = skemaTambahOpd.safeParse(input);
  if (!p.success) return { ok: false, pesan: p.error.issues[0].message };
  const v = p.data;

  let opdId: string;
  try {
    const hasil = await db.transaction(async (tx): Promise<{ id: string } | { pesan: string }> => {
      const [kota] = await tx.select({ id: kabupatenKota.id }).from(kabupatenKota).orderBy(asc(kabupatenKota.nama), asc(kabupatenKota.id)).limit(1);
      if (!kota) throw new Error("kabupaten_kota kosong: jalankan seed");
      if (await singkatanDipakai(tx, kota.id, v.singkatan)) return { pesan: PESAN_SINGKATAN_DUPLIKAT };
      const idKat = await idKategori(tx, v.kategoriKode);
      if (!idKat) return { pesan: PESAN_KATEGORI };
      const [baru] = await tx
        .insert(opd)
        .values({
          kabupatenKotaId: kota.id,
          nama: v.nama,
          singkatan: v.singkatan,
          aktif: false,
          lokasiKantor: v.kantor ? { x: v.kantor.lng, y: v.kantor.lat } : null,
          alamatKantor: v.kantor?.alamat || null,
        })
        .returning({ id: opd.id });
      await tx.insert(opdKategori).values(idKat.map((kategoriId) => ({ opdId: baru.id, kategoriId })));
      return { id: baru.id };
    });
    if ("pesan" in hasil) return { ok: false, pesan: hasil.pesan };
    opdId = hasil.id;
  } catch (e) {
    if (adalahPelanggaranUnik(e)) return { ok: false, pesan: PESAN_SINGKATAN_DUPLIKAT };
    throw e;
  }

  const akun = await (deps.buatAkun ?? buatAkunDinas)({ ...v.operator, role: "operator", opdId, pelaku: sesi });
  if (!akun.ok) {
    try {
      await db.delete(opd).where(eq(opd.id, opdId));
    } catch (e) {
      console.error("buatOpd: gagal menghapus OPD setelah akun gagal", opdId, e);
    }
    return { ok: false, pesan: akun.pesan };
  }
  // Baru aktif setelah akun operator ada: OPD setengah jadi tidak pernah muncul di saran/disposisi.
  await db.transaction(async (tx) => {
    await tx.update(opd).set({ aktif: true }).where(eq(opd.id, opdId));
    await catatAktivitas(tx, {
      pelaku: sesi,
      tindakan: "buat_opd",
      objek: { jenis: "opd", id: opdId, label: v.singkatan },
      rincian: { nama: v.nama, kategori: v.kategoriKode },
    });
  });
  return { ok: true, opdId, operatorId: akun.userId };
}

/** Ubah nama/singkatan dan/atau ganti penuh daftar kategori OPD (satu transaksi, baris OPD dikunci). */
export async function ubahOpd(sesi: SesiPengguna, opdId: string, input: InputUbahOpd): Promise<HasilOpd> {
  pastikanAdmin(sesi);
  const p = skemaUbahOpd.safeParse({ ...input, opdId });
  if (!p.success) return { ok: false, pesan: p.error.issues[0].message };
  const v = p.data;
  try {
    return await db.transaction(async (tx): Promise<HasilOpd> => {
      const [o] = await tx
        .select({ id: opd.id, kotaId: opd.kabupatenKotaId, singkatan: opd.singkatan })
        .from(opd)
        .where(eq(opd.id, opdId))
        .for("update");
      if (!o) return { ok: false, pesan: PESAN_TIDAK_ADA };
      if (v.singkatan !== undefined && (await singkatanDipakai(tx, o.kotaId, v.singkatan, opdId))) {
        return { ok: false, pesan: PESAN_SINGKATAN_DUPLIKAT };
      }
      let idKat: string[] | null = null;
      if (v.kategoriKode !== undefined) {
        idKat = await idKategori(tx, v.kategoriKode);
        if (!idKat) return { ok: false, pesan: PESAN_KATEGORI };
      }
      const set: { nama?: string; singkatan?: string; lokasiKantor?: { x: number; y: number } | null; alamatKantor?: string | null } = {};
      if (v.nama !== undefined) set.nama = v.nama;
      if (v.singkatan !== undefined) set.singkatan = v.singkatan;
      if (v.kantor !== undefined) {
        set.lokasiKantor = v.kantor ? { x: v.kantor.lng, y: v.kantor.lat } : null;
        set.alamatKantor = v.kantor?.alamat || null;
      }
      if (Object.keys(set).length > 0) await tx.update(opd).set(set).where(eq(opd.id, opdId));
      if (idKat) {
        await tx.delete(opdKategori).where(eq(opdKategori.opdId, opdId));
        await tx.insert(opdKategori).values(idKat.map((kategoriId) => ({ opdId, kategoriId })));
      }
      await catatAktivitas(tx, {
        pelaku: sesi,
        tindakan: "ubah_opd",
        objek: { jenis: "opd", id: opdId, label: v.singkatan ?? o.singkatan },
        rincian: {
          nama: v.nama,
          singkatanLama: v.singkatan !== undefined ? o.singkatan : undefined,
          kategori: v.kategoriKode,
          kantor: v.kantor === undefined ? undefined : v.kantor ? "diubah" : "dihapus",
        },
      });
      return { ok: true };
    });
  } catch (e) {
    if (adalahPelanggaranUnik(e)) return { ok: false, pesan: PESAN_SINGKATAN_DUPLIKAT };
    throw e;
  }
}

/**
 * Aktifkan/nonaktifkan OPD. Menonaktifkan ditolak bila OPD masih memiliki aduan aktif (status selain
 * ditolak/selesai/selesai_terverifikasi). Hitung + update dalam satu transaksi dengan baris OPD dikunci
 * `for update`; `disposisikanAduan` mengecek ulang OPD `for share` di transaksinya sehingga keduanya serial. Akun operator/petugas OPD tidak ikut dinonaktifkan.
 */
export async function aturAktifOpd(sesi: SesiPengguna, opdId: string, aktif: boolean): Promise<HasilOpd> {
  pastikanAdmin(sesi);
  return db.transaction(async (tx): Promise<HasilOpd> => {
    const [o] = await tx.select({ id: opd.id, singkatan: opd.singkatan }).from(opd).where(eq(opd.id, opdId)).for("update");
    if (!o) return { ok: false, pesan: PESAN_TIDAK_ADA };
    if (!aktif) {
      const r = await tx.execute(
        sql`select count(*)::int as n from aduan where opd_id = ${opdId} and status::text not in (${daftarNonaktif})`,
      );
      const n = Number((r as unknown as { n: number }[])[0]?.n ?? 0);
      if (n > 0) return { ok: false, pesan: `OPD masih menangani ${n} aduan aktif.` };
    }
    await tx.update(opd).set({ aktif }).where(eq(opd.id, opdId));
    await catatAktivitas(tx, {
      pelaku: sesi,
      tindakan: aktif ? "aktifkan_opd" : "nonaktifkan_opd",
      objek: { jenis: "opd", id: opdId, label: o.singkatan },
    });
    return { ok: true };
  });
}

/** Tambah akun operator ke OPD yang sudah ada. */
export async function tambahOperatorOpd(
  sesi: SesiPengguna,
  opdId: string,
  input: { nama: string; email: string; password: string },
): Promise<{ ok: true; userId: string } | { ok: false; pesan: string }> {
  pastikanAdmin(sesi);
  const [o] = await db.select({ id: opd.id }).from(opd).where(eq(opd.id, opdId)).limit(1);
  if (!o) return { ok: false, pesan: PESAN_TIDAK_ADA };
  return buatAkunDinas({ ...input, role: "operator", opdId, pelaku: sesi });
}

