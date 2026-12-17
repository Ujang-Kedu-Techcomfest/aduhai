import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AKUN_DEMO } from "../../scripts/akun-demo";
import { type SesiPengguna, getSesiDariUserId } from "@/server/auth";
import { AksesDitolakError } from "@/server/dal/aduan";
import { listAduanAdmin, listLaporanAdmin } from "@/server/dal/admin-daftar";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, testDb } from "./helpers";

let sesiAdmin: SesiPengguna;
let sesiOperator: SesiPengguna;
let sesiWarga: SesiPengguna;

async function sesiDari(email: string): Promise<SesiPengguna> {
  const { data } = await adminAuthClient().listUsers({ perPage: 1000 });
  const u = data.users.find((x) => x.email === email);
  const s = u ? await getSesiDariUserId(u.id) : null;
  if (!s) throw new Error(`sesi demo tidak ditemukan: ${email}`);
  return s;
}

const tanpaFoto = { urlFoto: async () => ({}) };

beforeAll(async () => {
  await seed(testDb, adminAuthClient());
  sesiAdmin = await sesiDari(AKUN_DEMO.admin.email);
  sesiOperator = await sesiDari(AKUN_DEMO.operator.email);
  sesiWarga = await sesiDari(AKUN_DEMO.warga.email);
});

afterAll(async () => {
  await closeTestDb();
});

describe("listAduanAdmin", () => {
  it("hanya admin", async () => {
    await expect(listAduanAdmin(sesiOperator, {}, tanpaFoto)).rejects.toBeInstanceOf(AksesDitolakError);
    await expect(listAduanAdmin(sesiWarga, {}, tanpaFoto)).rejects.toBeInstanceOf(AksesDitolakError);
  });

  it("mengembalikan titik, jumlah laporan, dan urut skor menurun", async () => {
    const hasil = await listAduanAdmin(sesiAdmin, {}, tanpaFoto);
    expect(hasil.length).toBeGreaterThan(0);
    for (const a of hasil) {
      expect(a.titik.lat).toBeGreaterThan(-8);
      expect(a.titik.lat).toBeLessThan(-6);
      expect(a.titik.lng).toBeGreaterThan(110);
      expect(a.jumlahLaporan).toBeGreaterThanOrEqual(1);
      expect(a.fotoUrl).toBeNull();
    }
    const skor = hasil.map((a) => a.skorPrioritas);
    expect(skor).toEqual([...skor].sort((x, y) => y - x));
  });
});

describe("listLaporanAdmin", () => {
  it("hanya admin", async () => {
    await expect(listLaporanAdmin(sesiOperator, {}, tanpaFoto)).rejects.toBeInstanceOf(AksesDitolakError);
  });

  it("pelapor tersamar 4 karakter dan tertaut ke aduannya, terbaru dulu", async () => {
    const hasil = await listLaporanAdmin(sesiAdmin, {}, tanpaFoto);
    expect(hasil.length).toBeGreaterThan(0);
    for (const l of hasil) {
      expect(l.pelaporSamaran).toMatch(/^[0-9A-F]{4}$/);
      if (l.statusLaporan === "jadi_aduan" || l.statusLaporan === "digabung") expect(l.aduan).not.toBeNull();
    }
    const waktu = hasil.map((l) => l.dibuatPada.getTime());
    expect(waktu).toEqual([...waktu].sort((x, y) => y - x));
  });
});
