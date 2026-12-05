import { describe, expect, it } from "vitest";
import {
  KATEGORI_NOTIFIKASI,
  harusDikirim,
  jenisDalamKategori,
  kategoriNotifikasi,
  kunciPrefJenis,
  normalisasiPref,
  PREF_NOTIFIKASI,
} from "./notifikasi";

describe("kategori notifikasi per role", () => {
  it("daftar tab sesuai Figma", () => {
    expect(KATEGORI_NOTIFIKASI.admin).toEqual(["laporan", "verifikasi_bukti", "persetujuan", "batas_waktu"]);
    expect(KATEGORI_NOTIFIKASI.operator).toEqual(["tugas", "hasil_cek", "keputusan_admin"]);
    expect(KATEGORI_NOTIFIKASI.petugas).toEqual(["tugas", "hasil_cek", "keputusan_admin"]);
    expect(KATEGORI_NOTIFIKASI.warga).toEqual(["status", "penilaian"]);
  });

  it("memetakan jenis ke kategori bergantung role penerima", () => {
    expect(kategoriNotifikasi("admin", "laporan_baru")).toBe("laporan");
    expect(kategoriNotifikasi("admin", "laporan_kritis")).toBe("laporan");
    expect(kategoriNotifikasi("admin", "bukti_ditinjau")).toBe("verifikasi_bukti");
    expect(kategoriNotifikasi("admin", "perpanjangan")).toBe("persetujuan");
    expect(kategoriNotifikasi("admin", "lewat_batas")).toBe("batas_waktu");
    expect(kategoriNotifikasi("operator", "aduan_disposisi")).toBe("tugas");
    expect(kategoriNotifikasi("operator", "lewat_batas")).toBe("tugas");
    expect(kategoriNotifikasi("operator", "aduan_selesai")).toBe("hasil_cek");
    expect(kategoriNotifikasi("operator", "foto_ulang")).toBe("keputusan_admin");
    expect(kategoriNotifikasi("petugas", "tugas_baru")).toBe("tugas");
    expect(kategoriNotifikasi("petugas", "foto_ulang")).toBe("keputusan_admin");
    expect(kategoriNotifikasi("warga", "aduan_selesai")).toBe("penilaian");
    expect(kategoriNotifikasi("warga", "laporan_diterima")).toBe("status");
    expect(kategoriNotifikasi("warga", "laporan_ditolak")).toBe("status");
  });

  it("jenis tak dikenal jatuh ke kategori pertama role", () => {
    expect(kategoriNotifikasi("admin", "entah")).toBe("laporan");
    expect(kategoriNotifikasi("warga", "entah")).toBe("status");
  });

  it("jenisDalamKategori kebalikan kategoriNotifikasi", () => {
    for (const peran of ["admin", "operator", "petugas", "warga"] as const)
      for (const k of KATEGORI_NOTIFIKASI[peran])
        for (const j of jenisDalamKategori(peran, k)) expect(kategoriNotifikasi(peran, j)).toBe(k);
    expect(jenisDalamKategori("warga", "penilaian")).toEqual(["aduan_selesai", "masa_penilaian"]);
  });
});

describe("preferensi notifikasi per role", () => {
  it("bawaan admin kompatibel dengan format tersimpan tim", () => {
    expect(normalisasiPref("admin", null)).toEqual({
      laporanBaru: true,
      laporanKritis: true,
      buktiDitinjau: true,
      perpanjangan: true,
      lewatBatas: true,
      ringkasanHarian: false,
      browser: true,
      email: true,
      whatsapp: false,
    });
  });

  it("kunci wajib selalu true, nilai bukan boolean diabaikan, kunci asing dibuang", () => {
    const p = normalisasiPref("admin", { perpanjangan: false, buktiDitinjau: false, laporanBaru: "x", asing: true, lewatBatas: false });
    expect(p.perpanjangan).toBe(true);
    expect(p.buktiDitinjau).toBe(true);
    expect(p.laporanBaru).toBe(true);
    expect(p.lewatBatas).toBe(false);
    expect(p).not.toHaveProperty("asing");
  });

  it("operator memakai kunci tim; petugas dan warga punya kunci sendiri", () => {
    expect(Object.keys(PREF_NOTIFIKASI.operator).sort()).toEqual(["batasWaktu", "fotoUlang", "hasilCek", "kendalaPetugas", "tugasBaru"]);
    expect(normalisasiPref("petugas", [])).toMatchObject({ tugasBaru: true, fotoUlang: true });
    expect(normalisasiPref("warga", "rusak")).toMatchObject({ statusLaporan: true, penilaian: true });
  });

  it("kunciPrefJenis dan harusDikirim menghormati preferensi kecuali wajib", () => {
    expect(kunciPrefJenis("operator", "aduan_disposisi")).toBe("tugasBaru");
    expect(harusDikirim("operator", "aduan_disposisi", { tugasBaru: false })).toBe(false);
    expect(harusDikirim("operator", "aduan_disposisi", {})).toBe(true);
    expect(harusDikirim("admin", "perpanjangan", { perpanjangan: false })).toBe(true);
    expect(harusDikirim("admin", "ringkasan_harian", {})).toBe(false);
    expect(harusDikirim("admin", "ringkasan_harian", { ringkasanHarian: true })).toBe(true);
    expect(harusDikirim("petugas", "tugas_baru", { tugasBaru: false })).toBe(true);
    expect(harusDikirim("warga", "aduan_selesai", { penilaian: false })).toBe(false);
    expect(harusDikirim("warga", "entah", { statusLaporan: false })).toBe(true);
  });
});

describe("jenis event 07A", () => {
  it("setiap jenis baru punya kategori dan pref sesuai role penerima", () => {
    expect(kategoriNotifikasi("operator", "laporan_ulang")).toBe("hasil_cek");
    expect(kategoriNotifikasi("operator", "keputusan_perpanjangan")).toBe("keputusan_admin");
    expect(kategoriNotifikasi("petugas", "tindak_lanjut_kendala")).toBe("tugas");
    expect(kategoriNotifikasi("petugas", "tanggapan")).toBe("hasil_cek");
    expect(kategoriNotifikasi("warga", "laporan_digabung")).toBe("status");
    expect(kategoriNotifikasi("warga", "masa_penilaian")).toBe("penilaian");
    expect(harusDikirim("warga", "masa_penilaian", { penilaian: false })).toBe(false);
    expect(harusDikirim("petugas", "akun_dinonaktifkan", { hasilCek: false })).toBe(true);
  });
});
