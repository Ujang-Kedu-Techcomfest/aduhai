import { afterAll, describe, expect, it } from "vitest";
import { AKUN_DEMO } from "../../scripts/akun-demo";
import { type SesiPengguna, getSesiDariUserId } from "@/server/auth";
import { getProfilSaya } from "@/server/dal/profil";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, testDb } from "./helpers";

const auth = adminAuthClient();

async function sesiDari(email: string): Promise<SesiPengguna> {
  const { data } = await auth.listUsers({ perPage: 1000 });
  const u = data.users.find((x) => x.email === email);
  const s = u ? await getSesiDariUserId(u.id) : null;
  if (!s) throw new Error(`sesi demo tidak ditemukan: ${email}`);
  return s;
}

afterAll(async () => {
  await closeTestDb();
});

describe("getProfilSaya", () => {
  it("petugas DPU: OPD, kecamatan, email dari auth.users", async () => {
    await seed(testDb, auth);
    const sesi = await sesiDari(AKUN_DEMO.petugas.email);
    const p = await getProfilSaya(sesi);
    expect(p.id).toBe(sesi.id);
    expect(p.role).toBe("petugas");
    expect(p.email).toBe(AKUN_DEMO.petugas.email);
    expect(p.aktif).toBe(true);
    expect(p.opd?.singkatan).toBe("DPU");
    expect(p.opd?.id).toBe(sesi.opdId);
    expect(typeof p.opd?.nama).toBe("string");
    expect(p.kecamatanNama === null || typeof p.kecamatanNama === "string").toBe(true);
  });

  it("warga: opd dan kecamatan null", async () => {
    const sesi = await sesiDari(AKUN_DEMO.warga.email);
    const p = await getProfilSaya(sesi);
    expect(p).toEqual({
      id: sesi.id,
      nama: sesi.nama,
      email: AKUN_DEMO.warga.email,
      role: "warga",
      opd: null,
      kecamatanNama: null,
      aktif: true,
    });
  });

  it("hanya membaca sesi.id: id lain tidak bocor", async () => {
    const warga = await sesiDari(AKUN_DEMO.warga.email);
    const petugas = await sesiDari(AKUN_DEMO.petugas.email);
    expect((await getProfilSaya(warga)).email).not.toBe((await getProfilSaya(petugas)).email);
  });
});
