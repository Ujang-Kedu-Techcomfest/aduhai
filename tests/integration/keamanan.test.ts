import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { sql } from "drizzle-orm";
import { AKUN_DEMO } from "../../scripts/akun-demo";
import { getSesiDariUserId, type SesiPengguna } from "@/server/auth";
import { ambilKuotaAi, denganKuotaAi } from "@/server/kuota-ai";
import {
  bersihkanCatatanMasuk,
  catatMasukGagal,
  kunciEmail,
  MAKS_GAGAL_MASUK,
  sisaKunciMasuk,
} from "@/server/batas-masuk";
import { seed } from "../../scripts/seed";
import { adminAuthClient, closeTestDb, testDb } from "./helpers";

let warga: SesiPengguna;

beforeAll(async () => {
  await seed(testDb, adminAuthClient());
  const { data } = await adminAuthClient().listUsers({ perPage: 1000 });
  const u = data.users.find((x) => x.email === AKUN_DEMO.warga.email);
  const s = u ? await getSesiDariUserId(u.id) : null;
  if (!s) throw new Error("sesi warga demo tidak ditemukan");
  warga = s;
});

afterAll(async () => {
  await testDb.execute(sql`delete from pemakaian_ai where profil_id = ${warga.id}::uuid`);
  await testDb.execute(sql`delete from percobaan_masuk where kunci in (${kunciEmail("uji.kunci@contoh.id")}, ${kunciEmail("uji.kunci@contoh.id", "pulih")}, ${kunciEmail("uji.kunci@contoh.id", "daftar")})`);
  await closeTestDb();
});

describe("kuota AI per akun per hari", () => {
  it("jatah habis setelah batas; hari berikutnya pulih", async () => {
    const hari = new Date("2030-01-01T03:00:00Z");
    for (let i = 0; i < 3; i++) expect(await ambilKuotaAi(warga.id, 3, hari)).toBe(true);
    expect(await ambilKuotaAi(warga.id, 3, hari)).toBe(false);
    expect(await ambilKuotaAi(warga.id, 3, new Date("2030-01-02T03:00:00Z"))).toBe(true);
  });

  it("panggilan paralel tidak melewati batas (penghitung atomik)", async () => {
    const hari = new Date("2030-02-01T03:00:00Z");
    const hasil = await Promise.all(Array.from({ length: 10 }, () => ambilKuotaAi(warga.id, 4, hari)));
    expect(hasil.filter(Boolean)).toHaveLength(4);
  });

  it("denganKuotaAi: jatah habis → tidak_tersedia/kuota tanpa memanggil Gemini", async () => {
    await testDb.execute(sql`
      insert into pemakaian_ai (profil_id, tanggal, jumlah)
      values (${warga.id}::uuid, (now() at time zone 'Asia/Jakarta')::date, 1000)
      on conflict (profil_id, tanggal) do update set jumlah = 1000`);
    const ai = vi.fn(async () => ({ status: "ok" as const, hasil: 1 }));
    expect(await denganKuotaAi(warga.id, ai)()).toEqual({ status: "tidak_tersedia", alasan: "kuota" });
    expect(ai).not.toHaveBeenCalled();
  });
});

describe("kunci login setelah gagal berulang", () => {
  const email = "Uji.Kunci@contoh.id";
  it(`terkunci setelah ${MAKS_GAGAL_MASUK} gagal, email tidak peka huruf, lepas setelah 15 menit`, async () => {
    const t0 = new Date("2030-03-01T00:00:00Z");
    for (let i = 0; i < MAKS_GAGAL_MASUK - 1; i++) await catatMasukGagal(email, t0);
    expect(await sisaKunciMasuk(email, t0)).toBeNull();
    await catatMasukGagal(email, t0);
    expect(await sisaKunciMasuk("uji.kunci@contoh.id", t0)).toBe(15);
    expect(await sisaKunciMasuk(email, new Date(t0.getTime() + 16 * 60_000))).toBeNull();
    // Satu gagal setelah kunci lewat: jendela baru, belum terkunci lagi.
    const t1 = new Date(t0.getTime() + 20 * 60_000);
    await catatMasukGagal(email, t1);
    expect(await sisaKunciMasuk(email, t1)).toBeNull();
  });

  it("gagal di luar jendela 15 menit tidak menumpuk; login sukses menghapus catatan", async () => {
    const t = new Date("2030-04-01T00:00:00Z");
    await bersihkanCatatanMasuk(email);
    for (let i = 0; i < MAKS_GAGAL_MASUK - 1; i++) await catatMasukGagal(email, t);
    await catatMasukGagal(email, new Date(t.getTime() + 16 * 60_000));
    expect(await sisaKunciMasuk(email, new Date(t.getTime() + 16 * 60_000))).toBeNull();
    await bersihkanCatatanMasuk(email);
    const [r] = await testDb.execute(sql`select count(*)::int as n from percobaan_masuk where kunci = ${kunciEmail(email)}`);
    expect(r.n).toBe(0);
  });

  it("kode OTP lupa sandi/daftar dikunci terpisah dari login", async () => {
    const t = new Date("2030-05-01T00:00:00Z");
    for (let i = 0; i < MAKS_GAGAL_MASUK; i++) await catatMasukGagal(email, t, "pulih");
    expect(await sisaKunciMasuk(email, t, "pulih")).toBe(15);
    expect(await sisaKunciMasuk(email, t, "daftar")).toBeNull();
    expect(await sisaKunciMasuk(email, t)).toBeNull();
    await bersihkanCatatanMasuk(email, "pulih");
    expect(await sisaKunciMasuk(email, t, "pulih")).toBeNull();
  });

  it("email tidak disimpan mentah", async () => {
    await catatMasukGagal(email, new Date());
    const rows = await testDb.execute(sql`select kunci from percobaan_masuk where kunci ilike ${"%contoh%"}`);
    expect(rows).toHaveLength(0);
  });
});
