import { describe, expect, it } from "vitest";
import {
  STATUS_ADUAN,
  TransisiTidakSahError,
  assertTransisi,
  bolehTransisi,
  buktiDisahkanAdmin,
  catatanWajib,
} from "./status";

describe("bolehTransisi", () => {
  it("mengizinkan transisi sesuai spec §7", () => {
    expect(bolehTransisi(null, "menunggu_verifikasi", "sistem")).toBe(true);
    expect(bolehTransisi("menunggu_verifikasi", "didisposisikan", "admin")).toBe(true);
    expect(bolehTransisi("menunggu_verifikasi", "ditolak", "admin")).toBe(true);
    expect(bolehTransisi("didisposisikan", "dikerjakan", "operator")).toBe(true);
    expect(bolehTransisi("didisposisikan", "menunggu_verifikasi", "operator")).toBe(true);
    for (const dari of ["dikerjakan", "foto_ulang", "dibuka_kembali"] as const) {
      expect(bolehTransisi(dari, "menunggu_cek_bukti", "petugas")).toBe(true);
    }
    for (const ke of ["selesai", "perlu_tinjau_bukti", "dikerjakan"] as const) {
      expect(bolehTransisi("menunggu_cek_bukti", ke, "sistem")).toBe(true);
    }
    expect(bolehTransisi("perlu_tinjau_bukti", "selesai", "admin")).toBe(true);
    expect(bolehTransisi("perlu_tinjau_bukti", "foto_ulang", "admin")).toBe(true);
    expect(bolehTransisi("selesai", "selesai_terverifikasi", "sistem")).toBe(true);
  });

  it("transisi buka kembali dan verifikasi manual admin dihapus (§16)", () => {
    expect(bolehTransisi("selesai", "dibuka_kembali", "sistem")).toBe(false);
    expect(bolehTransisi("selesai", "dibuka_kembali", "admin")).toBe(false);
    expect(bolehTransisi("selesai", "selesai_terverifikasi", "admin")).toBe(false);
    expect(bolehTransisi("dibuka_kembali", "selesai_terverifikasi", "admin")).toBe(false);
  });

  it("menolak transisi di luar tabel", () => {
    expect(bolehTransisi("menunggu_verifikasi", "didisposisikan", "operator")).toBe(false);
    expect(bolehTransisi("selesai", "dibuka_kembali", "warga")).toBe(false);
    expect(bolehTransisi(null, "menunggu_verifikasi", "admin")).toBe(false);
    expect(bolehTransisi("ditolak", "didisposisikan", "admin")).toBe(false);
    expect(bolehTransisi("selesai_terverifikasi", "dibuka_kembali", "admin")).toBe(false);
    expect(bolehTransisi("dibuka_kembali", "menunggu_cek_bukti", "petugas")).toBe(true);
    expect(bolehTransisi("dikerjakan", "menunggu_cek_bukti", "operator")).toBe(false);
  });

  it("menolak self-loop dibuka_kembali oleh admin (sengaja dikecualikan)", () => {
    expect(bolehTransisi("dibuka_kembali", "dibuka_kembali", "admin")).toBe(false);
  });

  it("warga tidak punya transisi sama sekali", () => {
    for (const dari of [null, ...STATUS_ADUAN]) {
      for (const ke of STATUS_ADUAN) {
        expect(bolehTransisi(dari, ke, "warga")).toBe(false);
      }
    }
  });

  it("dinas tidak pernah ke selesai (Review Focus 2)", () => {
    for (const dari of STATUS_ADUAN) {
      expect(bolehTransisi(dari, "selesai", "operator")).toBe(false);
      expect(bolehTransisi(dari, "selesai", "petugas")).toBe(false);
    }
    expect(bolehTransisi(null, "selesai", "operator")).toBe(false);
    expect(bolehTransisi(null, "selesai", "petugas")).toBe(false);
  });
});

describe("assertTransisi", () => {
  it("tidak melempar untuk transisi sah", () => {
    expect(() => assertTransisi("dikerjakan", "menunggu_cek_bukti", "petugas")).not.toThrow();
  });

  it("melempar TransisiTidakSahError dengan field dari, ke, aktor", () => {
    expect(() => assertTransisi("dikerjakan", "selesai", "petugas")).toThrow(TransisiTidakSahError);
    try {
      assertTransisi("dikerjakan", "selesai", "petugas");
    } catch (e) {
      const err = e as TransisiTidakSahError;
      expect(err.dari).toBe("dikerjakan");
      expect(err.ke).toBe("selesai");
      expect(err.aktor).toBe("petugas");
    }
  });
});

describe("catatanWajib", () => {
  it("wajib: operator mengembalikan disposisi", () => {
    expect(catatanWajib("didisposisikan", "menunggu_verifikasi", "operator")).toBe(true);
  });

  it("wajib: admin keluar dari perlu_tinjau_bukti", () => {
    expect(catatanWajib("perlu_tinjau_bukti", "selesai", "admin")).toBe(true);
    expect(catatanWajib("perlu_tinjau_bukti", "foto_ulang", "admin")).toBe(true);
  });

  it("tidak wajib: admin keluar dari selesai atau dibuka_kembali", () => {
    expect(catatanWajib("selesai", "selesai_terverifikasi", "admin")).toBe(false);
    expect(catatanWajib("dibuka_kembali", "selesai_terverifikasi", "admin")).toBe(false);
  });

  it("tidak wajib: transisi biasa", () => {
    expect(catatanWajib("didisposisikan", "dikerjakan", "operator")).toBe(false);
    expect(catatanWajib("menunggu_verifikasi", "didisposisikan", "admin")).toBe(false);
    expect(catatanWajib("menunggu_verifikasi", "ditolak", "admin")).toBe(false);
    expect(catatanWajib("dikerjakan", "menunggu_cek_bukti", "petugas")).toBe(false);
    expect(catatanWajib(null, "menunggu_verifikasi", "sistem")).toBe(false);
  });

  it("tidak wajib untuk sistem meski keluar dari selesai", () => {
    expect(catatanWajib("selesai", "dibuka_kembali", "sistem")).toBe(false);
    expect(catatanWajib("selesai", "selesai_terverifikasi", "sistem")).toBe(false);
  });
});

describe("buktiDisahkanAdmin", () => {
  const alur = (...ke: Array<(typeof STATUS_ADUAN)[number]>) => ke.map((k) => ({ ke: k }));

  it("benar bila bukti ditinjau dulu sebelum selesai, juga setelah terverifikasi", () => {
    expect(buktiDisahkanAdmin(alur("dikerjakan", "menunggu_cek_bukti", "perlu_tinjau_bukti", "selesai"))).toBe(true);
    expect(buktiDisahkanAdmin(alur("perlu_tinjau_bukti", "selesai", "selesai_terverifikasi"))).toBe(true);
  });

  it("salah bila lolos otomatis, termasuk setelah foto ulang", () => {
    expect(buktiDisahkanAdmin(alur("dikerjakan", "menunggu_cek_bukti", "selesai"))).toBe(false);
    expect(
      buktiDisahkanAdmin(alur("perlu_tinjau_bukti", "foto_ulang", "menunggu_cek_bukti", "selesai")),
    ).toBe(false);
  });

  it("salah bila belum selesai", () => {
    expect(buktiDisahkanAdmin(alur("menunggu_cek_bukti", "perlu_tinjau_bukti"))).toBe(false);
    expect(buktiDisahkanAdmin([])).toBe(false);
  });
});
