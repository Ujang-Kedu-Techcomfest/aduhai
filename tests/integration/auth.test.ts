import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { profil } from "@/db/schema";
import { AKUN_DEMO } from "../../scripts/akun-demo";
import type { Role } from "@/lib/role";
import { getSesiDariUserId } from "@/server/auth";
import { bacaProfil } from "@/server/dal/profil";
import { seed } from "../../scripts/seed";
import { adminAuthClient, anonClient, closeTestDb, testDb } from "./helpers";

const auth = adminAuthClient();

afterAll(async () => {
  await closeTestDb();
});

describe("getSesiDariUserId (user sementara)", () => {
  const EMAIL = "auth-test@aduhai.test";

  async function hapusSisa() {
    const { data } = await auth.listUsers({ perPage: 1000 });
    for (const u of data.users.filter((x) => x.email === EMAIL)) await auth.deleteUser(u.id);
  }

  it("memetakan role, opdId, nama; aktif=false atau id tak dikenal → null", async () => {
    await hapusSisa();
    const { data, error } = await auth.createUser({
      email: EMAIL,
      password: "rahasia-123456",
      email_confirm: true,
    });
    expect(error).toBeNull();
    const id = data.user!.id;
    try {
      await testDb.insert(profil).values({ id, nama: "Tester Auth", role: "operator" });

      expect(await getSesiDariUserId(id)).toEqual({
        id,
        role: "operator",
        opdId: null,
        nama: "Tester Auth",
      });

      await testDb.update(profil).set({ aktif: false }).where(eq(profil.id, id));
      expect(await getSesiDariUserId(id)).toBeNull();

      expect(await getSesiDariUserId("00000000-0000-0000-0000-000000000000")).toBeNull();
    } finally {
      await auth.deleteUser(id); // profil ikut terhapus (cascade)
    }
  });
});

describe("akun demo (hasil seed)", () => {
  beforeAll(async () => {
    await seed(testDb, auth); // idempoten; membuat suite mandiri tanpa db:reset
  }, 60000);

  for (const role of Object.keys(AKUN_DEMO) as Role[]) {
    it(`login ${role} dan profil berperan sama`, async () => {
      const { data, error } = await anonClient().auth.signInWithPassword({
        email: AKUN_DEMO[role].email,
        password: AKUN_DEMO[role].password,
      });
      expect(error).toBeNull();
      const p = await bacaProfil(data.user!.id);
      expect(p?.role).toBe(role);
    });
  }

  it("petugas demo aktif=false → getSesiDariUserId null", async () => {
    const { data, error } = await anonClient().auth.signInWithPassword({
      email: AKUN_DEMO.petugas.email,
      password: AKUN_DEMO.petugas.password,
    });
    expect(error).toBeNull();
    const id = data.user!.id;
    try {
      await testDb.update(profil).set({ aktif: false }).where(eq(profil.id, id));
      expect(await getSesiDariUserId(id)).toBeNull();
    } finally {
      await testDb.update(profil).set({ aktif: true }).where(eq(profil.id, id));
    }
  });
});
