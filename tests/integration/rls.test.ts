import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { aduan, kategori, profil, riwayatStatus } from "@/db/schema";
import { adminAuthClient, anonClient, closeTestDb, testDb } from "./helpers";

const TABEL = [
  "aduan",
  "laporan",
  "profil",
  "pengaturan",
  "riwayat_status",
  "kabupaten_kota",
  "kecamatan",
  "kategori",
  "opd",
  "opd_kategori",
  "lokasi_penting",
  "bukti",
  "tanggapan",
  "sengketa",
  "perpanjangan",
  "notifikasi",
] as const;

const KODE_KATEGORI = "rls-test";
const KODE_ADUAN = "ADH-RLSTEST";
const EMAIL = "rls-test@aduhai.test";
const auth = adminAuthClient();

async function bersihkan() {
  // riwayat_status append-only: matikan trigger hanya saat pembersihan.
  await testDb.transaction(async (tx) => {
    await tx.execute(sql`alter table riwayat_status disable trigger riwayat_status_append_only`);
    await tx.execute(
      sql`delete from riwayat_status where aduan_id in (select id from aduan where kode = ${KODE_ADUAN})`,
    );
    await tx.execute(sql`alter table riwayat_status enable trigger riwayat_status_append_only`);
  });
  await testDb.delete(aduan).where(eq(aduan.kode, KODE_ADUAN));
  await testDb.delete(kategori).where(eq(kategori.kode, KODE_KATEGORI));
  const { data } = await auth.listUsers({ perPage: 1000 });
  for (const u of data?.users ?? []) {
    if (u.email === EMAIL) await auth.deleteUser(u.id); // profil ikut terhapus (cascade)
  }
  if (!pengaturanAdaSebelumnya) await testDb.execute(sql`delete from pengaturan`);
}

let pengaturanAdaSebelumnya = false;
let aduanId: string;
let profilId: string;

describe("RLS dan skema", () => {
  beforeAll(async () => {
    const [p] = await testDb.execute<{ n: string }>(sql`select count(*)::text n from pengaturan`);
    pengaturanAdaSebelumnya = p.n !== "0";
    await bersihkan();
    const [kat] = await testDb
      .insert(kategori)
      .values({ kode: KODE_KATEGORI, nama: "RLS test", batasWaktuHari: 7 })
      .returning();
    const [a] = await testDb
      .insert(aduan)
      .values({
        kode: KODE_ADUAN,
        kategoriId: kat.id,
        status: "menunggu_verifikasi",
        lokasi: { x: 110.42, y: -6.99 },
        keparahan: 3,
        skorPrioritas: 50,
      })
      .returning();
    aduanId = a.id;
    await testDb.execute(sql`insert into pengaturan (id) values (true) on conflict do nothing`);
    const { data, error } = await auth.createUser({ email: EMAIL, email_confirm: true });
    if (error) throw error;
    profilId = data.user.id;
    await testDb.insert(profil).values({ id: profilId, nama: "RLS test", role: "warga" });
    await testDb.insert(riwayatStatus).values({ aduanId, ke: "menunggu_verifikasi" });
  });

  afterAll(async () => {
    await bersihkan();
    await closeTestDb();
  });

  it("baris benar-benar ada lewat koneksi Drizzle", async () => {
    expect(await testDb.select().from(aduan).where(eq(aduan.kode, KODE_ADUAN))).toHaveLength(1);
    expect(await testDb.select().from(profil).where(eq(profil.id, profilId))).toHaveLength(1);
  });

  it.each(TABEL)("anon select %s kosong atau error", async (t) => {
    const { data, error } = await anonClient().from(t).select("*");
    expect(error !== null || (Array.isArray(data) && data.length === 0)).toBe(true);
  });

  it("RLS aktif di semua tabel public", async () => {
    const rows = await testDb.execute<{ relname: string; relrowsecurity: boolean }>(sql`
      select c.relname, c.relrowsecurity from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind in ('r', 'p')`);
    expect(rows.length).toBeGreaterThanOrEqual(TABEL.length);
    expect(rows.filter((r) => !r.relrowsecurity)).toEqual([]);
    expect(rows.map((r) => r.relname).sort()).toEqual([...TABEL].sort());
  });

  it("satu-satunya policy di public adalah notifikasi_milik_sendiri", async () => {
    const rows = await testDb.execute<{ policyname: string }>(
      sql`select policyname from pg_policies where schemaname = 'public'`,
    );
    expect(rows.map((r) => r.policyname)).toEqual(["notifikasi_milik_sendiri"]);
  });

  it("lokasi: round-trip Drizzle dan SRID 4326", async () => {
    const [a] = await testDb.select().from(aduan).where(eq(aduan.kode, KODE_ADUAN));
    expect(a.lokasi).toEqual({ x: 110.42, y: -6.99 });
    const [r] = await testDb.execute<{ srid: number; x: number; y: number }>(
      sql`select st_srid(lokasi) srid, st_x(lokasi) x, st_y(lokasi) y from aduan where kode = ${KODE_ADUAN}`,
    );
    expect(r).toEqual({ srid: 4326, x: 110.42, y: -6.99 });
  });

  it("riwayat_status tidak bisa diubah atau dihapus", async () => {
    await expect(
      testDb.update(riwayatStatus).set({ catatan: "ubah" }).where(eq(riwayatStatus.aduanId, aduanId)),
    ).rejects.toThrow();
    await expect(
      testDb.delete(riwayatStatus).where(eq(riwayatStatus.aduanId, aduanId)),
    ).rejects.toThrow();
    const rows = await testDb.select().from(riwayatStatus).where(eq(riwayatStatus.aduanId, aduanId));
    expect(rows).toHaveLength(1);
    expect(rows[0].catatan).toBeNull();
  });
});
