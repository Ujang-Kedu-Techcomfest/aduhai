import { hariIniJakarta, tambahHari } from "@/lib/tanggal";
import { describe, expect, it } from "vitest";
import {
  skemaAbaikanDuplikat,
  skemaAjukanPerpanjangan,
  skemaPutuskanPerpanjangan,
  skemaDisposisi,
  skemaGabung,
  skemaGantiPetugas,
  skemaMulaiKerjakan,
  skemaLaporkanKendala,
  skemaTindaklanjutiKendala,
  skemaCekAwalBukti,
  skemaKirimBukti,
  skemaKembalikan,
  skemaKoreksi,
  skemaAturAktifOpd,
  skemaAturAktifPetugas,
  skemaTambahOperator,
  skemaTambahOpd,
  skemaUbahOpd,
  skemaTambahPetugas,
  skemaTerimaTugaskan,
  skemaUbahPetugas,
  skemaTolak,
} from "@/server/skema-aksi";

const UUID = "5b1c0a3e-1d2f-4b6a-8c9d-0e1f2a3b4c5d";
const pesan = (r: { success: boolean; error?: { issues: { message: string }[] } }) =>
  r.success ? null : r.error!.issues[0].message;

describe("skemaTolak", () => {
  it("menerima alasan 5-500 karakter", () => {
    expect(skemaTolak.safeParse({ aduanId: UUID, alasan: "Bukan wewenang" }).success).toBe(true);
    expect(skemaTolak.safeParse({ aduanId: UUID, alasan: "a".repeat(500) }).success).toBe(true);
  });
  it("menolak alasan < 5 atau > 500", () => {
    expect(pesan(skemaTolak.safeParse({ aduanId: UUID, alasan: "abc" }))).toBe("Alasan penolakan 5–500 karakter.");
    expect(pesan(skemaTolak.safeParse({ aduanId: UUID, alasan: "a".repeat(501) }))).toBe("Alasan penolakan 5–500 karakter.");
    expect(pesan(skemaTolak.safeParse({ aduanId: UUID, alasan: "    a " }))).toBe("Alasan penolakan 5–500 karakter.");
  });
  it("menolak id bukan uuid", () => {
    expect(pesan(skemaTolak.safeParse({ aduanId: "x", alasan: "alasan sah" }))).toBe("Aduan tidak valid.");
  });
});

describe("skemaDisposisi", () => {
  it("menerima input minimal dan lengkap", () => {
    expect(skemaDisposisi.safeParse({ aduanId: UUID, opdId: UUID }).success).toBe(true);
    expect(
      skemaDisposisi.safeParse({ aduanId: UUID, opdId: UUID, targetSelesai: "2026-12-31", catatan: "Segera" }).success,
    ).toBe(true);
  });
  it("targetSelesai: batas 365 hari dari hari ini (Jakarta)", () => {
    const hari = hariIniJakarta();
    const t = (x: string) => skemaDisposisi.safeParse({ aduanId: UUID, opdId: UUID, targetSelesai: x });
    expect(t(tambahHari(hari, 365)).success).toBe(true);
    expect(pesan(t(tambahHari(hari, 366)))).toBe("Target selesai maksimal 365 hari dari hari ini.");
  });
  it("menolak id dan format tanggal salah", () => {
    expect(pesan(skemaDisposisi.safeParse({ aduanId: "x", opdId: UUID }))).toBe("Aduan tidak valid.");
    expect(pesan(skemaDisposisi.safeParse({ aduanId: UUID, opdId: "x" }))).toBe("OPD tidak valid.");
    expect(pesan(skemaDisposisi.safeParse({ aduanId: UUID, opdId: UUID, targetSelesai: "31-12-2026" }))).toBe(
      "Target selesai harus berformat YYYY-MM-DD.",
    );
    expect(pesan(skemaDisposisi.safeParse({ aduanId: UUID, opdId: UUID, targetSelesai: "2026-02-31" }))).toBe(
      "Target selesai harus berformat YYYY-MM-DD.",
    );
  });
  it("menolak catatan > 500 karakter", () => {
    expect(pesan(skemaDisposisi.safeParse({ aduanId: UUID, opdId: UUID, catatan: "a".repeat(501) }))).toBe(
      "Catatan maksimal 500 karakter.",
    );
  });
});

describe("skemaKoreksi", () => {
  it("menerima kategori dan/atau keparahan", () => {
    expect(skemaKoreksi.safeParse({ aduanId: UUID, kategoriKode: "drainase" }).success).toBe(true);
    expect(skemaKoreksi.safeParse({ aduanId: UUID, keparahan: 5 }).success).toBe(true);
  });
  it("menolak nilai tidak valid dan input kosong", () => {
    expect(pesan(skemaKoreksi.safeParse({ aduanId: UUID, kategoriKode: "xx" }))).toBe("Kategori tidak valid.");
    expect(pesan(skemaKoreksi.safeParse({ aduanId: UUID, keparahan: 6 }))).toBe("Keparahan harus 1–5.");
    expect(pesan(skemaKoreksi.safeParse({ aduanId: UUID, keparahan: 2.5 }))).toBe("Keparahan harus 1–5.");
    expect(pesan(skemaKoreksi.safeParse({ aduanId: UUID }))).toBe("Isi kategori, jenis kerusakan, atau keparahan yang dikoreksi.");
  });
});

describe("skemaGabung", () => {
  const U2 = "6c2d1b4f-2e30-4c7b-9dae-1f2a3b4c5d6e";
  it("menerima uuid dan catatan opsional, catatan di-trim", () => {
    const r = skemaGabung.safeParse({ sumberId: UUID, tujuanId: U2, catatan: "  sama  " });
    expect(r.success && r.data.catatan).toBe("sama");
    expect(skemaGabung.safeParse({ sumberId: UUID, tujuanId: U2 }).success).toBe(true);
  });
  it("menolak id bukan uuid", () => {
    expect(pesan(skemaGabung.safeParse({ sumberId: "x", tujuanId: U2 }))).toBe("Aduan tidak valid.");
    expect(pesan(skemaGabung.safeParse({ sumberId: UUID, tujuanId: "x" }))).toBe("Aduan tidak valid.");
  });
  it("menolak catatan lebih dari 500 karakter", () => {
    expect(pesan(skemaGabung.safeParse({ sumberId: UUID, tujuanId: U2, catatan: "a".repeat(501) }))).toBe(
      "Catatan maksimal 500 karakter.",
    );
    expect(skemaGabung.safeParse({ sumberId: UUID, tujuanId: U2, catatan: "a".repeat(500) }).success).toBe(true);
  });
});

describe("skemaAbaikanDuplikat", () => {
  it("menerima uuid, menolak selain itu", () => {
    expect(skemaAbaikanDuplikat.safeParse({ kandidatId: UUID }).success).toBe(true);
    expect(pesan(skemaAbaikanDuplikat.safeParse({ kandidatId: "x" }))).toBe("Kandidat tidak valid.");
  });
});

describe("skema operator", () => {
  it("skemaTerimaTugaskan: uuid wajib", () => {
    expect(skemaTerimaTugaskan.safeParse({ aduanId: UUID, petugasId: UUID }).success).toBe(true);
    expect(pesan(skemaTerimaTugaskan.safeParse({ aduanId: "x", petugasId: UUID }))).toBe("Aduan tidak valid.");
    expect(pesan(skemaTerimaTugaskan.safeParse({ aduanId: UUID, petugasId: "x" }))).toBe("Petugas tidak valid.");
    expect(skemaGantiPetugas.safeParse({ aduanId: UUID, petugasId: UUID }).success).toBe(true);
  });
  it("skemaKembalikan: alasan 5-500 (trim), saran opsional uuid", () => {
    expect(skemaKembalikan.safeParse({ aduanId: UUID, alasan: "  bukan wewenang  " }).success).toBe(true);
    expect(pesan(skemaKembalikan.safeParse({ aduanId: UUID, alasan: "  abc " }))).toBe("Alasan pengembalian 5–500 karakter.");
    expect(pesan(skemaKembalikan.safeParse({ aduanId: UUID, alasan: "a".repeat(501) }))).toBe("Alasan pengembalian 5–500 karakter.");
    expect(skemaKembalikan.safeParse({ aduanId: UUID, alasan: "a".repeat(500), saranOpdId: UUID }).success).toBe(true);
    expect(pesan(skemaKembalikan.safeParse({ aduanId: UUID, alasan: "bukan wewenang", saranOpdId: "x" }))).toBe("OPD saran tidak valid.");
  });
});

describe("skema tim petugas", () => {
  const pesan = (r: { success: boolean; error?: { issues: { message: string }[] } }) => r.error?.issues[0].message;
  it("tambah petugas", () => {
    const ok = { nama: "Slamet", email: "s@dinas.go.id", password: "12345678" };
    expect(skemaTambahPetugas.safeParse(ok).success).toBe(true);
    expect(skemaTambahPetugas.safeParse({ ...ok, kecamatanId: UUID }).success).toBe(true);
    expect(pesan(skemaTambahPetugas.safeParse({ ...ok, nama: "S" }))).toBe("Nama 2–80 karakter.");
    expect(pesan(skemaTambahPetugas.safeParse({ ...ok, nama: "a".repeat(81) }))).toBe("Nama 2–80 karakter.");
    expect(pesan(skemaTambahPetugas.safeParse({ ...ok, email: "x" }))).toBe("Format email tidak valid.");
    expect(pesan(skemaTambahPetugas.safeParse({ ...ok, password: "1234567" }))).toBe(
      "Password sementara minimal 8 karakter.",
    );
    expect(pesan(skemaTambahPetugas.safeParse({ ...ok, kecamatanId: "x" }))).toBe("Kecamatan tidak valid.");
  });
  it("ubah petugas", () => {
    expect(skemaUbahPetugas.safeParse({ petugasId: UUID, nama: "Budi" }).success).toBe(true);
    expect(skemaUbahPetugas.safeParse({ petugasId: UUID, kecamatanId: null }).success).toBe(true);
    expect(pesan(skemaUbahPetugas.safeParse({ petugasId: "x", nama: "Budi" }))).toBe("Petugas tidak valid.");
    expect(pesan(skemaUbahPetugas.safeParse({ petugasId: UUID, nama: "B" }))).toBe("Nama 2–80 karakter.");
    expect(pesan(skemaUbahPetugas.safeParse({ petugasId: UUID, kecamatanId: "x" }))).toBe("Kecamatan tidak valid.");
    expect(pesan(skemaUbahPetugas.safeParse({ petugasId: UUID }))).toBe("Isi nama atau kecamatan yang diubah.");
  });
  it("atur aktif", () => {
    expect(skemaAturAktifPetugas.safeParse({ petugasId: UUID, aktif: false }).success).toBe(true);
    expect(pesan(skemaAturAktifPetugas.safeParse({ petugasId: "x", aktif: true }))).toBe("Petugas tidak valid.");
    expect(pesan(skemaAturAktifPetugas.safeParse({ petugasId: UUID, aktif: "ya" }))).toBe("Status aktif tidak valid.");
  });
});

describe("skema perpanjangan", () => {
  const ok = { aduanId: UUID, tambahanHari: 7, alasan: "Menunggu material" };
  it("ajukan: terima 1-14 hari dan alasan 5-500", () => {
    expect(skemaAjukanPerpanjangan.safeParse(ok).success).toBe(true);
    expect(skemaAjukanPerpanjangan.safeParse({ ...ok, tambahanHari: 1 }).success).toBe(true);
    expect(skemaAjukanPerpanjangan.safeParse({ ...ok, tambahanHari: 14, alasan: "a".repeat(500) }).success).toBe(true);
  });
  it("ajukan: tolak di luar batas", () => {
    const m = "Tambahan waktu 1–14 hari.";
    for (const t of [0, 15, 2.5, "7"]) expect(pesan(skemaAjukanPerpanjangan.safeParse({ ...ok, tambahanHari: t }))).toBe(m);
    expect(pesan(skemaAjukanPerpanjangan.safeParse({ ...ok, alasan: "abc" }))).toBe("Alasan 5–500 karakter.");
    expect(pesan(skemaAjukanPerpanjangan.safeParse({ ...ok, alasan: "a".repeat(501) }))).toBe("Alasan 5–500 karakter.");
    expect(pesan(skemaAjukanPerpanjangan.safeParse({ ...ok, aduanId: "x" }))).toBe("Aduan tidak valid.");
  });
  it("putuskan: setujui boolean, catatan maks 500", () => {
    expect(skemaPutuskanPerpanjangan.safeParse({ perpanjanganId: UUID, setujui: true }).success).toBe(true);
    expect(skemaPutuskanPerpanjangan.safeParse({ perpanjanganId: UUID, setujui: false, catatan: "a".repeat(500) }).success).toBe(true);
    expect(pesan(skemaPutuskanPerpanjangan.safeParse({ perpanjanganId: UUID, setujui: true, catatan: "a".repeat(501) }))).toBe("Catatan maksimal 500 karakter.");
    expect(pesan(skemaPutuskanPerpanjangan.safeParse({ perpanjanganId: "x", setujui: true }))).toBe("Pengajuan tidak valid.");
    expect(pesan(skemaPutuskanPerpanjangan.safeParse({ perpanjanganId: UUID, setujui: "ya" }))).toBe("Keputusan tidak valid.");
  });
});

describe("skema admin kelola OPD", () => {
  const okOpd = {
    nama: "Dinas Uji",
    singkatan: "DU",
    kategoriKode: ["jalan_jembatan"],
    operator: { nama: "Op Uji", email: "op@uji.test", password: "sementara123" },
  };
  it("tambah OPD: terima input sah dan tolak di luar batas", () => {
    expect(skemaTambahOpd.safeParse(okOpd).success).toBe(true);
    expect(pesan(skemaTambahOpd.safeParse({ ...okOpd, nama: "ab" }))).toBe("Nama OPD 3–120 karakter.");
    expect(pesan(skemaTambahOpd.safeParse({ ...okOpd, nama: "a".repeat(121) }))).toBe("Nama OPD 3–120 karakter.");
    expect(pesan(skemaTambahOpd.safeParse({ ...okOpd, singkatan: "A" }))).toBe("Singkatan 2–20 karakter.");
    expect(pesan(skemaTambahOpd.safeParse({ ...okOpd, singkatan: "a".repeat(21) }))).toBe("Singkatan 2–20 karakter.");
    expect(pesan(skemaTambahOpd.safeParse({ ...okOpd, kategoriKode: [] }))).toBe("Pilih minimal satu kategori.");
    expect(pesan(skemaTambahOpd.safeParse({ ...okOpd, kategoriKode: ["bukan"] }))).toBe("Kategori tidak valid.");
    expect(pesan(skemaTambahOpd.safeParse({ ...okOpd, operator: { ...okOpd.operator, password: "pendek" } }))).toBe(
      "Password sementara minimal 8 karakter.",
    );
    expect(pesan(skemaTambahOpd.safeParse({ ...okOpd, operator: { ...okOpd.operator, email: "x" } }))).toBe(
      "Format email tidak valid.",
    );
  });
  it("ubah OPD", () => {
    expect(skemaUbahOpd.safeParse({ opdId: UUID, nama: "Dinas Baru" }).success).toBe(true);
    expect(skemaUbahOpd.safeParse({ opdId: UUID, kategoriKode: ["drainase"] }).success).toBe(true);
    expect(pesan(skemaUbahOpd.safeParse({ opdId: "x", nama: "Dinas Baru" }))).toBe("OPD tidak valid.");
    expect(pesan(skemaUbahOpd.safeParse({ opdId: UUID }))).toBe("Isi data OPD yang diubah.");
    expect(pesan(skemaUbahOpd.safeParse({ opdId: UUID, singkatan: "A" }))).toBe("Singkatan 2–20 karakter.");
  });
  it("atur aktif OPD", () => {
    expect(skemaAturAktifOpd.safeParse({ opdId: UUID, aktif: false }).success).toBe(true);
    expect(pesan(skemaAturAktifOpd.safeParse({ opdId: "x", aktif: true }))).toBe("OPD tidak valid.");
    expect(pesan(skemaAturAktifOpd.safeParse({ opdId: UUID, aktif: "ya" }))).toBe("Status aktif tidak valid.");
  });
  it("tambah operator", () => {
    const ok = { opdId: UUID, nama: "Op", email: "a@b.test", password: "sementara123" };
    expect(skemaTambahOperator.safeParse(ok).success).toBe(true);
    expect(pesan(skemaTambahOperator.safeParse({ ...ok, opdId: "x" }))).toBe("OPD tidak valid.");
    expect(pesan(skemaTambahOperator.safeParse({ ...ok, nama: "O" }))).toBe("Nama 2–80 karakter.");
  });
});

describe("skemaMulaiKerjakan", () => {
  it("uuid aduan wajib", () => {
    expect(skemaMulaiKerjakan.safeParse({ aduanId: UUID }).success).toBe(true);
    expect(pesan(skemaMulaiKerjakan.safeParse({ aduanId: "x" }))).toBe("Aduan tidak valid.");
  });
});

describe("skemaCekAwalBukti", () => {
  const ok = { aduanId: UUID, lat: -7.6, lng: 110.6, akurasiM: 8 };
  it("input valid lolos, batas inklusif", () => {
    expect(skemaCekAwalBukti.safeParse(ok).success).toBe(true);
    expect(skemaCekAwalBukti.safeParse({ ...ok, lat: 90, lng: -180, akurasiM: 0 }).success).toBe(true);
  });
  it("pesan tiap field", () => {
    expect(pesan(skemaCekAwalBukti.safeParse({ ...ok, aduanId: "x" }))).toBe("Aduan tidak valid.");
    expect(pesan(skemaCekAwalBukti.safeParse({ ...ok, lat: 91 }))).toBe("Lokasi GPS tidak valid.");
    expect(pesan(skemaCekAwalBukti.safeParse({ ...ok, lat: Number.NaN }))).toBe("Lokasi GPS tidak valid.");
    expect(pesan(skemaCekAwalBukti.safeParse({ ...ok, lng: 180.1 }))).toBe("Lokasi GPS tidak valid.");
    expect(pesan(skemaCekAwalBukti.safeParse({ ...ok, akurasiM: -1 }))).toBe("Akurasi GPS tidak valid.");
    expect(pesan(skemaCekAwalBukti.safeParse({ ...ok, akurasiM: Number.NaN }))).toBe("Akurasi GPS tidak valid.");
  });
});

describe("skemaKirimBukti", () => {
  const ok = { aduanId: UUID, lat: -7.6, lng: 110.6, akurasiM: 8 };
  it("catatan opsional, dipangkas, kosong jadi undefined, maksimal 500", () => {
    expect(skemaKirimBukti.safeParse(ok).success).toBe(true);
    expect(skemaKirimBukti.parse({ ...ok, catatan: "  Sudah ditambal  " }).catatan).toBe("Sudah ditambal");
    expect(skemaKirimBukti.parse({ ...ok, catatan: "   " }).catatan).toBeUndefined();
    expect(skemaKirimBukti.safeParse({ ...ok, catatan: "a".repeat(500) }).success).toBe(true);
    expect(pesan(skemaKirimBukti.safeParse({ ...ok, catatan: "a".repeat(501) }))).toBe("Catatan maksimal 500 karakter.");
  });
  it("field lain memakai pesan cek awal", () => {
    expect(pesan(skemaKirimBukti.safeParse({ ...ok, aduanId: "x" }))).toBe("Aduan tidak valid.");
    expect(pesan(skemaKirimBukti.safeParse({ ...ok, lat: 91 }))).toBe("Lokasi GPS tidak valid.");
    expect(pesan(skemaKirimBukti.safeParse({ ...ok, akurasiM: -1 }))).toBe("Akurasi GPS tidak valid.");
  });
});

describe("skemaLaporkanKendala", () => {
  const ok = { aduanId: UUID, alasan: "cuaca", catatan: "Hujan deras sejak pagi" };
  it("input valid; catatan dipangkas; usulanHari opsional", () => {
    const r = skemaLaporkanKendala.parse({ ...ok, catatan: "  Hujan deras  " });
    expect(r.catatan).toBe("Hujan deras");
    expect(r.usulanHari).toBeUndefined();
    for (const a of ["menunggu_material", "cuaca", "koordinasi_dinas", "lainnya"]) {
      expect(skemaLaporkanKendala.safeParse({ ...ok, alasan: a }).success).toBe(true);
    }
  });
  it("usulanHari: kosong/absen = tidak ada; string angka diterima; hanya 1, 3, 7", () => {
    for (const v of [undefined, null, ""]) {
      expect(skemaLaporkanKendala.parse({ ...ok, usulanHari: v }).usulanHari).toBeUndefined();
    }
    expect(skemaLaporkanKendala.parse({ ...ok, usulanHari: "3" }).usulanHari).toBe(3);
    expect(skemaLaporkanKendala.parse({ ...ok, usulanHari: 7 }).usulanHari).toBe(7);
    for (const v of [0, 2, 5, 14, "2", "abc", 1.5, -1]) {
      expect(pesan(skemaLaporkanKendala.safeParse({ ...ok, usulanHari: v }))).toBe("Usulan tambahan waktu hanya 1, 3, atau 7 hari.");
    }
  });
  it("pesan tiap field", () => {
    expect(pesan(skemaLaporkanKendala.safeParse({ ...ok, aduanId: "x" }))).toBe("Aduan tidak valid.");
    expect(pesan(skemaLaporkanKendala.safeParse({ ...ok, alasan: "malas" }))).toBe("Alasan kendala tidak valid.");
    expect(pesan(skemaLaporkanKendala.safeParse({ ...ok, alasan: undefined }))).toBe("Alasan kendala tidak valid.");
    expect(pesan(skemaLaporkanKendala.safeParse({ ...ok, catatan: "abcd" }))).toBe("Catatan 5–500 karakter.");
    expect(pesan(skemaLaporkanKendala.safeParse({ ...ok, catatan: "     " }))).toBe("Catatan 5–500 karakter.");
    expect(pesan(skemaLaporkanKendala.safeParse({ ...ok, catatan: "a".repeat(501) }))).toBe("Catatan 5–500 karakter.");
    expect(pesan(skemaLaporkanKendala.safeParse({ ...ok, catatan: null }))).toBe("Catatan 5–500 karakter.");
    expect(skemaLaporkanKendala.safeParse({ ...ok, catatan: "a".repeat(500) }).success).toBe(true);
    expect(skemaLaporkanKendala.safeParse({ ...ok, catatan: "abcde" }).success).toBe(true);
  });
});

describe("skemaTindaklanjutiKendala", () => {
  it("uuid wajib", () => {
    expect(skemaTindaklanjutiKendala.safeParse({ kendalaId: UUID }).success).toBe(true);
    expect(pesan(skemaTindaklanjutiKendala.safeParse({ kendalaId: "x" }))).toBe("Kendala tidak valid.");
  });
});
