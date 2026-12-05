import { describe, expect, it } from "vitest";
import { MAKS_BARIS_IMPOR, netralkanNama, validasiDaftarLokasi, validasiLokasi } from "./lokasi-penting";

const ok = { nama: "RS Uji", jenis: "rumah_sakit", lat: -6.99, lng: 110.42, radiusM: 200, tambahanSkor: 10 };

describe("validasiDaftarLokasi", () => {
  it("menerima baris sah dan merapikan nama", () => {
    const h = validasiDaftarLokasi([{ ...ok, nama: "  RS Uji  " }]);
    expect(h).toEqual({ ok: true, data: [{ ...ok, nama: "RS Uji" }] });
  });
  it("pesan menyebut nomor baris pertama yang salah (baris file bila ada)", () => {
    const daftar = Array.from({ length: 40 }, (_, i) => ({ ...ok, nama: `Lokasi ${i}`, lat: -6 - i * 0.001 }));
    daftar[36] = { ...daftar[36], radiusM: 5 };
    const h = validasiDaftarLokasi(daftar);
    expect(h.ok).toBe(false);
    if (!h.ok) expect(h.pesan).toMatch(/Baris 37\b/);
    const h2 = validasiDaftarLokasi([{ ...ok, radiusM: 5, baris: 12 } as never]);
    if (!h2.ok) expect(h2.pesan).toMatch(/Baris 12\b/);
  });
  it("menolak koordinat di luar Indonesia, radius dan skor di luar batas, jenis salah", () => {
    for (const salah of [
      { lat: 10 }, { lat: -12 }, { lng: 94 }, { lng: 142 }, { lat: Number.NaN },
      { radiusM: 9 }, { radiusM: 2001 }, { radiusM: 10.5 }, { tambahanSkor: -1 }, { tambahanSkor: 31 },
      { jenis: "pasar" }, { nama: "ab" }, { nama: "x".repeat(121) },
    ]) {
      expect(validasiDaftarLokasi([{ ...ok, ...salah }]).ok).toBe(false);
    }
    expect(validasiLokasi({ ...ok, lat: 6, lng: 141, radiusM: 2000, tambahanSkor: 30 }).ok).toBe(true);
    expect(validasiLokasi({ ...ok, lat: -11, lng: 95, radiusM: 10, tambahanSkor: 0 }).ok).toBe(true);
  });
  it("menetralkan awalan rumus di nama", () => {
    expect(netralkanNama("=HYPERLINK(1)")).toBe("HYPERLINK(1)");
    expect(netralkanNama("  +@-Jalan Baru")).toBe("Jalan Baru");
    const h = validasiDaftarLokasi([{ ...ok, nama: "=cmd|x" }]);
    expect(h.ok && h.data[0].nama).toBe("cmd|x");
  });
  it("menetralkan awalan fullwidth dan karakter tak terlihat", () => {
    expect(netralkanNama("＝SUM(1)")).toBe("SUM(1)");
    expect(netralkanNama("＋＠－＝Pasar Johar")).toBe("Pasar Johar");
    expect(netralkanNama("\u200B\uFEFF\u202E=Taman")).toBe("Taman");
    expect(netralkanNama("Pasar =Johar")).toBe("Pasar =Johar");
  });
  it("menolak duplikat nama+koordinat dalam berkas, menyebut kedua baris", () => {
    const h = validasiDaftarLokasi([ok, { ...ok, nama: "Lain" }, { ...ok, nama: " rs uji " }]);
    expect(h.ok).toBe(false);
    if (!h.ok) expect(h.pesan).toMatch(/Baris 3.*Baris 1/);
  });
  it("maksimal 500 baris dan tidak boleh kosong", () => {
    const banyak = Array.from({ length: MAKS_BARIS_IMPOR + 1 }, (_, i) => ({ ...ok, nama: `L ${i}` }));
    expect(validasiDaftarLokasi(banyak).ok).toBe(false);
    expect(validasiDaftarLokasi(banyak.slice(0, MAKS_BARIS_IMPOR)).ok).toBe(true);
    expect(validasiDaftarLokasi([]).ok).toBe(false);
    expect(validasiDaftarLokasi("bukan array").ok).toBe(false);
  });
});
