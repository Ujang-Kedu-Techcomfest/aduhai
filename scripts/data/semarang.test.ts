import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { bolehTransisi, STATUS_ADUAN, type Aktor } from "../../src/domain/status";
import { ADUAN_CONTOH, BUKTI_CONTOH, ALUR_STATUS, PERAN_PELAKU } from "./semarang";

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

describe("ADUAN_CONTOH sub-rencana 05", () => {
  const per = (n: number) => ADUAN_CONTOH.find((c) => c.n === n)!;

  it("n=8 sudah dikerjakan (bukan menunggu cek) dan n=9 perlu tinjau bukti", () => {
    expect(per(8).status).toBe("dikerjakan");
    expect(per(9).status).toBe("perlu_tinjau_bukti");
  });

  it("setiap aduan contoh yang sudah melewati tahap bukti punya bukti, dan fotonya ada", () => {
    const perlu = ADUAN_CONTOH.filter((a) => ["perlu_tinjau_bukti", "foto_ulang", "selesai", "selesai_terverifikasi"].includes(a.status));
    expect(BUKTI_CONTOH.map((b) => b.n).sort((x, y) => x - y)).toEqual(perlu.map((a) => a.n).sort((x, y) => x - y));
    for (const b of BUKTI_CONTOH) {
      expect(existsSync(new URL(`./foto/${b.foto}.jpg`, import.meta.url)), b.foto).toBe(true);
      expect(b.catatanAi.length <= 200).toBe(true);
    }
  });

  it("n=13 adalah laporan ulang didisposisikan dari n=10 (selesai) dengan kategori dan lokasi sama", () => {
    const asal = per(10);
    const ulang = per(13);
    expect(asal.status).toBe("selesai");
    expect(ulang.status).toBe("didisposisikan");
    expect(ulang.asalN).toBe(10);
    expect(ulang.kategori).toBe(asal.kategori);
    expect([ulang.x, ulang.y, ulang.alamat, ulang.kecamatan, ulang.keparahan]).toEqual([asal.x, asal.y, asal.alamat, asal.kecamatan, asal.keparahan]);
  });

  it("tidak ada aduan contoh yang masih dibuka_kembali; asalN menunjuk aduan yang ada", () => {
    expect(ADUAN_CONTOH.some((c) => c.status === "dibuka_kembali")).toBe(false);
    for (const c of ADUAN_CONTOH) if (c.asalN) expect(ADUAN_CONTOH.some((x) => x.n === c.asalN && x.n < c.n)).toBe(true);
  });
});
