import { describe, expect, it, vi } from "vitest";
import {
  daftarWarga,
  hasilEmailTerpakai,
  periksaDataWarga,
  PESAN_EMAIL_GOOGLE,
  PESAN_TERPAKAI,
  type DepsDaftar,
} from "./daftar";

const INPUT = {
  nama: "Sumiyati",
  nik: "3374 0123 4567 0021",
  noHp: "812-3456-7890",
  email: "sumiyati@contoh.id",
  kota: "Kota Semarang",
  kecamatan: "Pedurungan",
  kelurahan: "Tlogosari Kulon",
  setuju: true,
};

function buatDeps(timpa: Partial<DepsDaftar> = {}): DepsDaftar {
  return {
    cekTerpakai: vi.fn(async () => null),
    cariKecamatanId: vi.fn(async () => "kec-1"),
    buatUser: vi.fn(async () => ({ userId: "user-1" })),
    buatProfil: vi.fn(async () => {}),
    hapusUser: vi.fn(async () => {}),
    ...timpa,
  };
}

describe("periksaDataWarga", () => {
  it("menolak data tidak sah tanpa menyentuh database", async () => {
    const deps = buatDeps();
    expect(await periksaDataWarga({ ...INPUT, nik: "12" }, deps)).toEqual({
      ok: false,
      field: "nik",
      pesan: "NIK harus 16 digit angka.",
    });
    expect(deps.cekTerpakai).not.toHaveBeenCalled();
  });

  it("melaporkan NIK, HP, atau email yang sudah dipakai", async () => {
    const pesan = {
      nik: "NIK sudah terdaftar. Silakan masuk dengan nomor HP Anda.",
      noHp: "Nomor HP sudah dipakai akun lain.",
      email: "Email sudah dipakai akun lain.",
    } as const;
    for (const field of ["nik", "noHp", "email"] as const) {
      const deps = buatDeps({ cekTerpakai: vi.fn(async () => field) });
      expect(await periksaDataWarga(INPUT, deps)).toEqual({ ok: false, field, pesan: pesan[field] });
    }
  });

  it("mengecek keunikan dengan data yang sudah dinormalkan", async () => {
    const deps = buatDeps();
    expect(await periksaDataWarga(INPUT, deps)).toEqual({ ok: true });
    expect(deps.cekTerpakai).toHaveBeenCalledWith({
      nik: "3374012345670021",
      noHp: "6281234567890",
      email: "sumiyati@contoh.id",
    });
  });
});

describe("daftarWarga", () => {
  it("membuat user auth lalu profil warga lengkap", async () => {
    const deps = buatDeps();
    expect(await daftarWarga(INPUT, deps)).toEqual({ ok: true });
    expect(deps.buatUser).toHaveBeenCalledWith({
      email: "sumiyati@contoh.id",
      noHp: "6281234567890",
      nama: "Sumiyati",
    });
    expect(deps.buatProfil).toHaveBeenCalledWith("user-1", "Sumiyati", {
      nik: "3374012345670021",
      noHp: "6281234567890",
      kecamatanId: "kec-1",
      kelurahan: "Tlogosari Kulon",
    });
  });

  it("tidak membuat user bila data sudah dipakai", async () => {
    const deps = buatDeps({ cekTerpakai: vi.fn(async () => "noHp" as const) });
    expect(await daftarWarga(INPUT, deps)).toMatchObject({ ok: false, field: "noHp" });
    expect(deps.buatUser).not.toHaveBeenCalled();
  });

  it("memetakan user auth yang ternyata sudah ada (balapan) ke pesan email", async () => {
    const deps = buatDeps({ buatUser: vi.fn(async () => ({ sudahAda: true as const })) });
    expect(await daftarWarga(INPUT, deps)).toEqual({
      ok: false,
      field: "email",
      pesan: "Email atau nomor HP sudah dipakai akun lain.",
    });
  });

  it("menghapus user auth bila profil gagal dibuat", async () => {
    const deps = buatDeps({
      buatProfil: vi.fn(async () => {
        throw new Error("duplicate key");
      }),
    });
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await daftarWarga(INPUT, deps)).toEqual({ ok: false, pesan: "Pendaftaran gagal. Coba lagi." });
    expect(deps.hapusUser).toHaveBeenCalledWith("user-1");
    err.mockRestore();
  });

  it("mencari kecamatan di dalam kota yang dipilih", async () => {
    const deps = buatDeps();
    await daftarWarga(INPUT, deps);
    expect(deps.cariKecamatanId).toHaveBeenCalledWith("Kota Semarang", "Pedurungan");
  });

  it("menolak kecamatan yang tidak ada di kota itu", async () => {
    const deps = buatDeps({ cariKecamatanId: vi.fn(async () => null) });
    expect(await daftarWarga(INPUT, deps)).toEqual({ ok: false, field: "kecamatan", pesan: "Pilih kecamatan." });
    expect(deps.buatUser).not.toHaveBeenCalled();
  });
});

describe("hasilEmailTerpakai", () => {
  it("akun hanya Google → arahkan ke tombol Google", async () => {
    const provider = vi.fn(async () => ["google"]);
    expect(await hasilEmailTerpakai("A@x.id", provider)).toEqual({ ok: false, field: "email", pesan: PESAN_EMAIL_GOOGLE });
    expect(provider).toHaveBeenCalledWith("A@x.id");
  });

  it("akun email (dengan atau tanpa Google) → email sudah dipakai", async () => {
    const pesan = { ok: false, field: "email", pesan: PESAN_TERPAKAI.email };
    expect(await hasilEmailTerpakai("a@x.id", async () => ["email"])).toEqual(pesan);
    expect(await hasilEmailTerpakai("a@x.id", async () => ["email", "google"])).toEqual(pesan);
    expect(await hasilEmailTerpakai("a@x.id", async () => [])).toEqual(pesan);
  });
});
