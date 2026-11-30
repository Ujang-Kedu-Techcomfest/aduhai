import { describe, expect, it } from "vitest";
import { bolehTransisi, STATUS_ADUAN, type Aktor } from "../../src/domain/status";
import { ALUR_STATUS, PERAN_PELAKU } from "./semarang";

const AKTOR: Aktor[] = ["sistem", "admin", "operator", "petugas"];

describe("ALUR_STATUS seed", () => {
  for (const [akhir, alur] of Object.entries(ALUR_STATUS)) {
    it(`alur ${akhir} hanya berisi transisi sah`, () => {
      expect(alur[alur.length - 1]).toBe(akhir);
      alur.forEach((ke, i) => {
        const dari = i === 0 ? null : alur[i - 1];
        // Baris demo lama `dibuka_kembali` (spec §16: tidak ada transisi baru ke sana) dipertahankan
        // sebagai data warisan untuk alur petugas; langkah terakhirnya sengaja tidak lagi sah.
        if (ke === "dibuka_kembali") {
          expect(i).toBe(alur.length - 1);
          expect(dari).toBe("selesai");
          return;
        }
        const sah = AKTOR.some((a) => bolehTransisi(dari, ke, a));
        expect(sah, `${dari ?? "(baru)"} -> ${ke}`).toBe(true);
        const peran = PERAN_PELAKU[ke];
        if (peran) {
          expect(bolehTransisi(dari, ke, peran), `${dari} -> ${ke} oleh ${peran}`).toBe(true);
        }
      });
    });
  }

  it("mencakup semua status", () => {
    expect(Object.keys(ALUR_STATUS).sort()).toEqual([...STATUS_ADUAN].sort());
  });
});
