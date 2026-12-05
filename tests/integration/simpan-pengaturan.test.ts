import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pengaturan, profil } from "@/db/schema";
import type { SesiPengguna } from "@/server/auth";
import { bacaPengaturanLengkap, simpanPengaturan } from "@/server/dal/admin-kelola";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, testDb } from "./helpers";

const auth = adminAuthClient();
let admin: SesiPengguna;
let awal: typeof pengaturan.$inferSelect;

beforeAll(async () => {
  await seed(testDb, auth);
  const [a] = await testDb.select({ id: profil.id, nama: profil.nama }).from(profil).where(eq(profil.role, "admin")).limit(1);
  admin = { id: a.id, role: "admin", opdId: null, nama: a.nama } as SesiPengguna;
  [awal] = await testDb.select().from(pengaturan).limit(1);
});

afterAll(async () => {
  await testDb.update(pengaturan).set(awal).where(eq(pengaturan.id, true));
  await testDb.execute(sql`delete from riwayat_pengaturan where oleh = ${admin.id} and dibuat_pada > now() - interval '10 minutes' and ringkasan like 'Mengubah%'`);
  await closeTestDb();
});

describe("simpanPengaturan: versi dan penguncian", () => {
  it("bacaPengaturanLengkap mengembalikan versi stabil; berubah setelah simpan", async () => {
    const a = await bacaPengaturanLengkap(admin);
    expect(typeof a.versi).toBe("string");
    expect(a.versi.length).toBeGreaterThan(8);
    expect((await bacaPengaturanLengkap(admin)).versi).toBe(a.versi);
    const h = await simpanPengaturan(admin, "verifikasi", { radiusBuktiM: a.radiusBuktiM + 1 }, a.versi);
    expect(h.ok).toBe(true);
    const b = await bacaPengaturanLengkap(admin);
    expect(b.versi).not.toBe(a.versi);
    expect(b.radiusBuktiM).toBe(a.radiusBuktiM + 1);
  });

  it("versi usang ditolak dengan pesan tetap dan tidak menyimpan apa pun", async () => {
    const a = await bacaPengaturanLengkap(admin);
    await simpanPengaturan(admin, "verifikasi", { radiusDuplikatM: a.radiusDuplikatM + 1 }, a.versi);
    const h = await simpanPengaturan(admin, "verifikasi", { radiusBuktiM: 77 }, a.versi);
    expect(h).toEqual({ ok: false, pesan: "Pengaturan sudah diubah admin lain. Muat ulang." });
    expect((await bacaPengaturanLengkap(admin)).radiusBuktiM).not.toBe(77);
  });

  it("dua simpan bersamaan dengan versi sama: tepat satu berhasil", async () => {
    const a = await bacaPengaturanLengkap(admin);
    const [x, y] = await Promise.all([
      simpanPengaturan(admin, "verifikasi", { radiusBuktiM: 41 }, a.versi),
      simpanPengaturan(admin, "verifikasi", { radiusDuplikatM: 42 }, a.versi),
    ]);
    expect([x.ok, y.ok].filter(Boolean)).toHaveLength(1);
    const b = await bacaPengaturanLengkap(admin);
    const menang = x.ok ? { radiusBuktiM: 41, radiusDuplikatM: a.radiusDuplikatM } : { radiusBuktiM: a.radiusBuktiM, radiusDuplikatM: 42 };
    expect({ radiusBuktiM: b.radiusBuktiM, radiusDuplikatM: b.radiusDuplikatM }).toEqual(menang);
  });

  it("mengembalikan kunci yang berubah", async () => {
    const a = await bacaPengaturanLengkap(admin);
    const h = await simpanPengaturan(admin, "prioritas", { ambangSedang: a.ambangSedang === 41 ? 42 : 41 }, a.versi);
    expect(h).toEqual({ ok: true, kunciBerubah: ["ambangSedang"], skorDihitungUlang: 0 });
    const b = await bacaPengaturanLengkap(admin);
    expect(await simpanPengaturan(admin, "prioritas", {}, b.versi)).toEqual({ ok: true, kunciBerubah: [], skorDihitungUlang: 0 });
  });

  it("ambang AI hanya 0,65 / 0,75 / 0,85", async () => {
    for (const bad of [0.6, 0.7, 0.9, 0.5]) {
      const a = await bacaPengaturanLengkap(admin);
      const h = await simpanPengaturan(admin, "verifikasi", { ambangKeyakinanAi: bad }, a.versi);
      expect(h.ok).toBe(false);
    }
    const a = await bacaPengaturanLengkap(admin);
    expect((await simpanPengaturan(admin, "verifikasi", { ambangKeyakinanAi: 0.85 }, a.versi)).ok).toBe(true);
    expect((await bacaPengaturanLengkap(admin)).ambangKeyakinanAi).toBe(0.85);
  });

  it("ambang AI dinormalkan sebelum ditulis: simpan ulang nilai sama bukan perubahan, nilai nyaris dibulatkan ke himpunan", async () => {
    let a = await bacaPengaturanLengkap(admin);
    expect(await simpanPengaturan(admin, "verifikasi", { ambangKeyakinanAi: 0.65 }, a.versi)).toMatchObject({ ok: true });
    a = await bacaPengaturanLengkap(admin);
    // float4 membaca balik 0,65 dengan selisih kecil; menyimpan nilai yang sama lagi bukan perubahan.
    expect(await simpanPengaturan(admin, "verifikasi", { ambangKeyakinanAi: 0.65 }, a.versi)).toEqual({ ok: true, kunciBerubah: [], skorDihitungUlang: 0 });
    const nyaris = await simpanPengaturan(admin, "verifikasi", { ambangKeyakinanAi: 0.75 + 5e-5 }, a.versi);
    expect(nyaris).toMatchObject({ ok: true, kunciBerubah: ["ambangKeyakinanAi"] });
    const [b] = await testDb.execute<{ v: number }>(sql`select ambang_keyakinan_ai::float8 as v from pengaturan`);
    expect(b.v).toBeCloseTo(0.75, 6);
    expect(Math.abs(b.v - 0.75)).toBeLessThan(1e-6);
  });

  it("nilai AI lama di luar himpunan tidak ditulis ulang saat bagian lain disimpan", async () => {
    await testDb.update(pengaturan).set({ ambangKeyakinanAi: 0.9 }).where(eq(pengaturan.id, true));
    const a = await bacaPengaturanLengkap(admin);
    expect((await simpanPengaturan(admin, "verifikasi", { radiusBuktiM: 55 }, a.versi)).ok).toBe(true);
    expect((await bacaPengaturanLengkap(admin)).ambangKeyakinanAi).toBeCloseTo(0.9, 5);
  });

  it("validasi bobot/ambang tetap berlaku", async () => {
    const a = await bacaPengaturanLengkap(admin);
    expect((await simpanPengaturan(admin, "prioritas", { bobotUmur: 1 }, a.versi)).ok).toBe(false);
    expect((await simpanPengaturan(admin, "prioritas", { ambangSedang: 99 }, a.versi)).ok).toBe(false);
  });
});
