import { describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ baca: vi.fn() }));
vi.mock("next/cache", () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
vi.mock("@/server/dal/pengaturan", () => ({ bacaPengaturan: m.baca }));

import { bacaAmbangTersimpan } from "./ambang-prioritas";

describe("bacaAmbangTersimpan", () => {
  it("galat DB dilempar (tidak mengembalikan bawaan yang akan di-cache)", async () => {
    m.baca.mockRejectedValue(new Error("db mati"));
    await expect(bacaAmbangTersimpan()).rejects.toThrow("db mati");
  });
  it("sukses mengembalikan ambang tersimpan", async () => {
    m.baca.mockResolvedValue({ ambang: { kritis: 90, tinggi: 70, sedang: 50 } });
    await expect(bacaAmbangTersimpan()).resolves.toEqual({ kritis: 90, tinggi: 70, sedang: 50 });
  });
});
