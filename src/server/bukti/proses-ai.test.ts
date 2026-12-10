import { beforeEach, describe, expect, it, vi } from "vitest";
import type { HasilBandingBukti } from "@/server/ai/bandingkan-bukti";
import type { FotoValid } from "@/server/foto";

const dal = vi.hoisted(() => ({
  listBuktiMenungguAi: vi.fn(),
  catatPercobaanAiBuktiGagal: vi.fn(),
  pathFotoSebelumBukti: vi.fn(),
  putuskanBukti: vi.fn(),
}));
vi.mock("@/server/dal/bukti", () => ({
  ...dal,
  denganKunciCronBukti: <T>(fn: () => Promise<T>) => fn(),
}));

import { prosesBuktiMenungguAi } from "./proses-ai";

const foto: FotoValid = { data: new Uint8Array([0xff, 0xd8, 0xff]), mimeType: "image/jpeg" };
const nol = { diproses: 0, selesai: 0, perluTinjau: 0, tertunda: 0, gagal: 0 };

beforeEach(() => {
  vi.clearAllMocks();
  dal.listBuktiMenungguAi.mockImplementation(async (_limit: number, opsi?: { habis?: boolean }) =>
    opsi?.habis
      ? []
      : [
          { id: "b1", fotoPath: "p1", percobaanAi: 0 },
          { id: "b2", fotoPath: "p2", percobaanAi: 0 },
        ],
  );
  dal.pathFotoSebelumBukti.mockResolvedValue("sebelum");
});

const deps = (bandingkan: (a: FotoValid, b: FotoValid) => Promise<HasilBandingBukti>) => ({
  bandingkan: vi.fn(bandingkan),
  unduhFotoBukti: vi.fn(async () => foto),
  unduhFotoSebelum: vi.fn(async () => foto),
});

describe("prosesBuktiMenungguAi", () => {
  it("waktu_habis -> tertunda, tanpa percobaan_ai, item berikutnya tetap dibandingkan", async () => {
    const d = deps(async () => ({ status: "tidak_tersedia", alasan: "waktu_habis" }));
    const r = await prosesBuktiMenungguAi(10, d);
    expect(r).toEqual({ ...nol, tertunda: 2 });
    expect(d.bandingkan).toHaveBeenCalledTimes(2);
    expect(dal.catatPercobaanAiBuktiGagal).not.toHaveBeenCalled();
  });
  it("kuota tetap berhenti di item pertama", async () => {
    const d = deps(async () => ({ status: "tidak_tersedia", alasan: "kuota" }));
    const r = await prosesBuktiMenungguAi(10, d);
    expect(r).toEqual({ ...nol, tertunda: 1 });
    expect(d.bandingkan).toHaveBeenCalledTimes(1);
  });
  it("tenggat habis setelah unduh -> bandingkan tidak dipanggil, item tidak dihitung", async () => {
    const cek = [true, false];
    const d = deps(async () => ({ status: "tidak_tersedia", alasan: "error" }));
    const r = await prosesBuktiMenungguAi(10, { ...d, masihSempat: () => cek.shift() ?? false });
    expect(d.unduhFotoBukti).toHaveBeenCalledTimes(1);
    expect(d.bandingkan).not.toHaveBeenCalled();
    expect(dal.catatPercobaanAiBuktiGagal).not.toHaveBeenCalled();
    expect(dal.putuskanBukti).not.toHaveBeenCalled();
    expect(r).toEqual(nol);
  });
  it("masihSempat false sejak awal -> bandingkan tidak dipanggil, hasil nol", async () => {
    const d = deps(async () => ({ status: "tidak_tersedia", alasan: "error" }));
    const r = await prosesBuktiMenungguAi(10, { ...d, masihSempat: () => false });
    expect(r).toEqual(nol);
    expect(d.bandingkan).not.toHaveBeenCalled();
    expect(d.unduhFotoBukti).not.toHaveBeenCalled();
    expect(dal.catatPercobaanAiBuktiGagal).not.toHaveBeenCalled();
    expect(dal.putuskanBukti).not.toHaveBeenCalled();
  });
});
