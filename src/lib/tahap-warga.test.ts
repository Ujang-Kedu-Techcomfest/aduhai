import { describe, expect, it } from "vitest";
import { STATUS_ADUAN } from "@/domain/status";
import { TAHAP_WARGA, tahapWarga } from "./tahap-warga";

describe("tahapWarga", () => {
  it("memetakan semua status ke tahap 1–5, kecuali ditolak", () => {
    for (const s of STATUS_ADUAN) {
      const t = tahapWarga(s);
      if (s === "ditolak") expect(t).toBeNull();
      else {
        expect(t).toBeGreaterThanOrEqual(1);
        expect(t).toBeLessThanOrEqual(TAHAP_WARGA.length);
      }
    }
  });

  it("mengikuti urutan alur", () => {
    expect(tahapWarga("menunggu_verifikasi")).toBe(1);
    expect(tahapWarga("didisposisikan")).toBe(2);
    expect(tahapWarga("menunggu_cek_bukti")).toBe(3);
    expect(tahapWarga("selesai")).toBe(4);
    expect(tahapWarga("selesai_terverifikasi")).toBe(5);
  });
});
