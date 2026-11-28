import { describe, expect, it } from "vitest";
import { STATUS_ADUAN } from "@/domain/status";
import { getTampilanStatus, STATUS_TAMPILAN } from "./status-tampilan";

describe("STATUS_TAMPILAN", () => {
  it("memiliki label dan varian untuk seluruh 10 StatusAduan", () => {
    expect(Object.keys(STATUS_TAMPILAN).sort()).toEqual([...STATUS_ADUAN].sort());

    for (const status of STATUS_ADUAN) {
      const tampilan = getTampilanStatus(status);
      expect(tampilan.label.trim().length).toBeGreaterThan(0);
      expect([
        "sukses",
        "menunggu",
        "info",
        "dikerjakan",
        "bahaya",
        "eskalasi",
      ]).toContain(tampilan.varian);
    }
  });

  it("memakai label resmi bahasa Indonesia sesuai GAMBARAN.md §3.1", () => {
    expect(getTampilanStatus("menunggu_verifikasi")).toEqual({
      label: "Menunggu Verifikasi",
      varian: "menunggu",
    });
    expect(getTampilanStatus("dikerjakan")).toEqual({
      label: "Dalam Pengerjaan",
      varian: "dikerjakan",
    });
    expect(getTampilanStatus("selesai_terverifikasi")).toEqual({
      label: "Selesai Terverifikasi",
      varian: "sukses",
    });
  });
});
