import { describe, expect, it } from "vitest";
import {
  normalisasiHp,
  normalisasiNik,
  validasiDataWarga,
  validasiPembaruanProfilWarga,
} from "./data-warga";

const SAH = {
  nama: "  Sumiyati  ",
  nik: "3374 0123 4567 0021",
  noHp: "812-3456-7890",
  email: " Sumiyati.Pdr@Gmail.com ",
  kota: "Kota Semarang",
  kecamatan: "Pedurungan",
  kelurahan: "Tlogosari Kulon",
  setuju: true,
};

describe("normalisasiNik", () => {
  it("membuang spasi dan menerima 16 digit", () => {
    expect(normalisasiNik("3374 0123 4567 0021")).toBe("3374012345670021");
  });
  it("menolak bukan 16 digit atau semua nol", () => {
    expect(normalisasiNik("12345")).toBeNull();
    expect(normalisasiNik("3374a12345670021")).toBeNull();
    expect(normalisasiNik("0000000000000000")).toBeNull();
  });
});

describe("normalisasiHp", () => {
  it("menyeragamkan ke format 62 tanpa plus", () => {
    expect(normalisasiHp("812-3456-7890")).toBe("6281234567890");
    expect(normalisasiHp("0812 3456 7890")).toBe("6281234567890");
    expect(normalisasiHp("+62 812 3456 7890")).toBe("6281234567890");
  });
  it("menolak nomor yang bukan HP Indonesia", () => {
    expect(normalisasiHp("212345678")).toBeNull();
    expect(normalisasiHp("81234")).toBeNull();
    expect(normalisasiHp("81234567890123")).toBeNull();
  });
});

describe("validasiDataWarga", () => {
  it("menormalkan data yang sah", () => {
    expect(validasiDataWarga(SAH)).toEqual({
      ok: true,
      data: {
        nama: "Sumiyati",
        nik: "3374012345670021",
        noHp: "6281234567890",
        email: "sumiyati.pdr@gmail.com",
        kota: "Kota Semarang",
        kecamatan: "Pedurungan",
        kelurahan: "Tlogosari Kulon",
      },
    });
  });

  it("mengembalikan pesan dan nama field yang salah pertama", () => {
    expect(validasiDataWarga({ ...SAH, nama: "A" })).toEqual({
      ok: false,
      field: "nama",
      pesan: "Nama minimal 2 karakter.",
    });
    expect(validasiDataWarga({ ...SAH, nik: "123" })).toEqual({
      ok: false,
      field: "nik",
      pesan: "NIK harus 16 digit angka.",
    });
    expect(validasiDataWarga({ ...SAH, noHp: "21234" })).toEqual({
      ok: false,
      field: "noHp",
      pesan: "Nomor HP tidak valid. Contoh: 812-3456-7890.",
    });
    expect(validasiDataWarga({ ...SAH, email: "bukan-email" })).toEqual({
      ok: false,
      field: "email",
      pesan: "Format email tidak valid.",
    });
    expect(validasiDataWarga({ ...SAH, kota: "Kota Bandung" })).toEqual({
      ok: false,
      field: "kota",
      pesan: "Pilih kota/kabupaten.",
    });
    expect(validasiDataWarga({ ...SAH, kecamatan: "Atlantis" })).toEqual({
      ok: false,
      field: "kecamatan",
      pesan: "Pilih kecamatan.",
    });
    expect(validasiDataWarga({ ...SAH, kelurahan: " " })).toEqual({
      ok: false,
      field: "kelurahan",
      pesan: "Isi kelurahan.",
    });
    expect(validasiDataWarga({ ...SAH, setuju: false })).toEqual({
      ok: false,
      field: "setuju",
      pesan: "Setujui Ketentuan Layanan dan Kebijakan Privasi.",
    });
  });
});

describe("validasiPembaruanProfilWarga", () => {
  it("menormalkan data pembaruan profil tanpa field setuju", () => {
    const { setuju: _, ...tanpaSetuju } = SAH;
    void _;
    expect(validasiPembaruanProfilWarga(tanpaSetuju)).toEqual({
      ok: true,
      data: {
        nama: "Sumiyati",
        nik: "3374012345670021",
        noHp: "6281234567890",
        email: "sumiyati.pdr@gmail.com",
        kota: "Kota Semarang",
        kecamatan: "Pedurungan",
        kelurahan: "Tlogosari Kulon",
      },
    });
  });

  it("mengembalikan galat field pertama yang tidak valid", () => {
    const { setuju: _, ...tanpaSetuju } = SAH;
    void _;
    expect(validasiPembaruanProfilWarga({ ...tanpaSetuju, email: "salah" })).toEqual({
      ok: false,
      field: "email",
      pesan: "Format email tidak valid.",
    });
  });
});
