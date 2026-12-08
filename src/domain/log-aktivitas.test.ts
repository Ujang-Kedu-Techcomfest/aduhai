import { describe, expect, it } from "vitest";
import {
  JENIS_TINDAKAN,
  TINDAKAN_PER_JENIS,
  kalimatAktivitas,
  kalimatTindakan,
  type KodeTindakan,
} from "./log-aktivitas";

const SEMUA: KodeTindakan[] = [
  "koreksi_aduan",
  "abaikan_kandidat_duplikat",
  "ajukan_perpanjangan",
  "putuskan_perpanjangan",
  "laporkan_kendala",
  "tindaklanjuti_kendala",
  "buat_akun_dinas",
  "ubah_petugas",
  "aktifkan_akun",
  "nonaktifkan_akun",
  "tangguhkan_warga",
  "pulihkan_warga",
  "daftarkan_warga",
  "ganti_petugas",
  "buat_opd",
  "ubah_opd",
  "aktifkan_opd",
  "nonaktifkan_opd",
];

describe("kalimatAktivitas", () => {
  it("setiap kode punya kalimat dan tepat satu jenis", () => {
    for (const k of SEMUA) {
      expect(kalimatAktivitas(k, "X", null).length).toBeGreaterThan(5);
      const jenis = JENIS_TINDAKAN.filter((j) => (TINDAKAN_PER_JENIS[j] as string[]).includes(k));
      expect(jenis, k).toHaveLength(1);
    }
  });

  it("memakai rincian untuk keputusan perpanjangan", () => {
    expect(kalimatAktivitas("putuskan_perpanjangan", "ADH-1", { setujui: true, tambahanHari: 3 })).toBe(
      "Menyetujui perpanjangan 3 hari",
    );
    expect(kalimatAktivitas("putuskan_perpanjangan", "ADH-1", { setujui: false, tambahanHari: 3 })).toBe(
      "Menolak perpanjangan 3 hari",
    );
  });

  it("ganti_petugas memakai rincian petugas lama dan baru", () => {
    expect(kalimatAktivitas("ganti_petugas", "ADH-1", { petugasLama: "Budi", petugasBaru: "Sari" })).toBe(
      "Mengganti petugas Budi dengan Sari",
    );
    expect(kalimatAktivitas("ganti_petugas", "ADH-1", null)).toBe("Mengganti petugas aduan");
  });

  it("kode tak dikenal tidak melempar", () => {
    expect(kalimatAktivitas("entah", "Z", null)).toBe("entah");
  });
});

describe("kalimatTindakan gabung", () => {
  it("penolakan dengan catatan Digabung ke dibaca sebagai penggabungan", () => {
    expect(kalimatTindakan("menunggu_verifikasi", "ditolak", null, "Digabung ke ADH-9: sama")).toBe("Menggabungkan aduan ke aduan lain");
    expect(kalimatTindakan("menunggu_verifikasi", "ditolak", null, "Foto buram")).toBe("Menolak aduan");
  });
});

describe("kalimatTindakan ubah disposisi", () => {
  it("membedakan disposisi pertama dan perpindahan OPD", () => {
    expect(kalimatTindakan("menunggu_verifikasi", "didisposisikan", "DPU")).toBe("Mendisposisikan aduan ke DPU");
    expect(kalimatTindakan("didisposisikan", "didisposisikan", "Dishub")).toBe("Mengubah disposisi aduan ke Dishub");
  });
});
