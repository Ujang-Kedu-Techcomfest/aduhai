import { afterAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { kecamatan, profil } from "@/db/schema";
import { buatProfilWarga, cariKecamatanId, cekDataWargaTerpakai } from "@/server/dal/profil";
import { daftarWarga, periksaDataWarga, type DepsDaftar } from "@/server/lapor/daftar";
import { adminAuthClient, closeTestDb, testDb } from "./helpers";

const EMAIL = "daftar-test@aduhai.test";
const INPUT = {
  nama: "  Warga Uji  ",
  nik: "3374 9999 0000 0001",
  noHp: "812-9999-0001",
  email: EMAIL,
  kota: "Kota Semarang",
  kecamatan: "Pedurungan",
  kelurahan: "Tlogosari Kulon",
  setuju: true,
};

async function hapusSisa() {
  const { data } = await adminAuthClient().listUsers({ perPage: 1000 });
  for (const u of data.users.filter((x) => x.email === EMAIL || x.phone === "6281299990001")) {
    await adminAuthClient().deleteUser(u.id);
  }
}

// Sama dengan DEPS di src/app/(auth)/daftar/actions.ts, tapi memakai client admin uji.
const deps: DepsDaftar = {
  cekTerpakai: cekDataWargaTerpakai,
  cariKecamatanId,
  buatProfil: buatProfilWarga,
  buatUser: async ({ email, noHp, nama }) => {
    const { data, error } = await adminAuthClient().createUser({ email, phone: noHp, user_metadata: { nama } });
    if (error) return { sudahAda: true };
    return { userId: data.user!.id };
  },
  hapusUser: async (id) => {
    await adminAuthClient().deleteUser(id);
  },
};

afterAll(async () => {
  await hapusSisa();
  await closeTestDb();
});

describe("cariKecamatanId", () => {
  it("menemukan kecamatan di kota yang benar saja", async () => {
    const [ped] = await testDb.select().from(kecamatan).where(eq(kecamatan.nama, "Pedurungan"));
    expect(await cariKecamatanId("Kota Semarang", "Pedurungan")).toBe(ped.id);
    expect(await cariKecamatanId("Kota Bandung", "Pedurungan")).toBeNull();
  });
});

describe("daftar warga lengkap", () => {
  it("membuat user auth (email + HP) dan profil warga dengan NIK & wilayah", async () => {
    await hapusSisa();
    expect(await periksaDataWarga(INPUT, deps)).toEqual({ ok: true });
    expect(await daftarWarga(INPUT, deps)).toEqual({ ok: true });

    const { data } = await adminAuthClient().listUsers({ perPage: 1000 });
    const user = data.users.find((u) => u.email === EMAIL)!;
    expect(user.phone).toBe("6281299990001");
    const [baris] = await testDb.select().from(profil).where(eq(profil.id, user.id));
    expect(baris).toMatchObject({
      role: "warga",
      aktif: true,
      nama: "Warga Uji",
      nik: "3374999900000001",
      noHp: "6281299990001",
      kelurahan: "Tlogosari Kulon",
    });
    expect(baris.kecamatanId).toBe(await cariKecamatanId("Kota Semarang", "Pedurungan"));
  });

  it("menolak NIK, HP, dan email yang sudah dipakai", async () => {
    expect(await periksaDataWarga(INPUT, deps)).toMatchObject({ ok: false, field: "nik" });
    expect(await periksaDataWarga({ ...INPUT, nik: "3374 9999 0000 0002" }, deps)).toMatchObject({
      ok: false,
      field: "noHp",
    });
    expect(
      await periksaDataWarga({ ...INPUT, nik: "3374 9999 0000 0002", noHp: "812-9999-0002" }, deps),
    ).toMatchObject({ ok: false, field: "email" });
  });

  it("profil gagal dibuat: user auth dihapus lagi", async () => {
    await hapusSisa();
    const hapusUser = vi.fn(deps.hapusUser);
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const hasil = await daftarWarga(INPUT, {
      ...deps,
      hapusUser,
      buatProfil: async () => {
        throw new Error("db mati");
      },
    });
    err.mockRestore();
    expect(hasil).toEqual({ ok: false, pesan: "Pendaftaran gagal. Coba lagi." });
    expect(hapusUser).toHaveBeenCalledTimes(1);
    const { data } = await adminAuthClient().listUsers({ perPage: 1000 });
    expect(data.users.some((u) => u.email === EMAIL)).toBe(false);
  });
});
