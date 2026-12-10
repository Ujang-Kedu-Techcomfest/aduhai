import { beforeEach, describe, expect, it, vi } from "vitest";
import type { HasilAnalisis } from "@/server/ai/analisis-laporan";
import type { FotoValid } from "@/server/foto";

const dal = vi.hoisted(() => ({
  listLaporanMenungguAi: vi.fn(),
  catatPercobaanAiGagal: vi.fn(),
  jadikanAduanDariLaporan: vi.fn(),
  tolakLaporanMenungguAi: vi.fn(),
}));
vi.mock("@/server/dal/laporan", () => ({
  ...dal,
  denganKunciCronAi: <T>(fn: () => Promise<T>) => fn(),
}));

import { prosesLaporanMenungguAi } from "./proses-ai";

const foto: FotoValid = { data: new Uint8Array([0xff, 0xd8, 0xff]), mimeType: "image/jpeg" };
const nol = { diproses: 0, jadiAduan: 0, ditolak: 0, tertunda: 0, gagal: 0 };

beforeEach(() => {
  vi.clearAllMocks();
  dal.listLaporanMenungguAi.mockResolvedValue([
    { id: "l1", kode: "K1", fotoPath: "p1" },
    { id: "l2", kode: "K2", fotoPath: "p2" },
  ]);
});

describe("prosesLaporanMenungguAi", () => {
  it("waktu_habis -> tertunda, tanpa percobaan_ai, item berikutnya tetap dianalisis", async () => {
    const analisis = vi.fn(async (): Promise<HasilAnalisis> => ({ status: "tidak_tersedia", alasan: "waktu_habis" }));
    const r = await prosesLaporanMenungguAi(10, { analisis, unduhFoto: async () => foto });
    expect(r).toEqual({ ...nol, tertunda: 2 });
    expect(analisis).toHaveBeenCalledTimes(2);
    expect(dal.catatPercobaanAiGagal).not.toHaveBeenCalled();
  });
  it("kuota tetap berhenti di item pertama", async () => {
    const analisis = vi.fn(async (): Promise<HasilAnalisis> => ({ status: "tidak_tersedia", alasan: "kuota" }));
    const r = await prosesLaporanMenungguAi(10, { analisis, unduhFoto: async () => foto });
    expect(r).toEqual({ ...nol, tertunda: 1 });
    expect(analisis).toHaveBeenCalledTimes(1);
  });
  it("tenggat habis setelah unduh -> analisis tidak dipanggil, item tidak dihitung", async () => {
    const cek = [true, false];
    const analisis = vi.fn(async (): Promise<HasilAnalisis> => ({ status: "tidak_tersedia", alasan: "error" }));
    const unduhFoto = vi.fn(async () => foto);
    const r = await prosesLaporanMenungguAi(10, { analisis, unduhFoto, masihSempat: () => cek.shift() ?? false });
    expect(unduhFoto).toHaveBeenCalledTimes(1);
    expect(analisis).not.toHaveBeenCalled();
    expect(dal.catatPercobaanAiGagal).not.toHaveBeenCalled();
    expect(r).toEqual(nol);
  });
  it("masihSempat false sejak awal -> analisis tidak dipanggil, hasil nol", async () => {
    const analisis = vi.fn(async (): Promise<HasilAnalisis> => ({ status: "tidak_tersedia", alasan: "error" }));
    const unduhFoto = vi.fn(async () => foto);
    const r = await prosesLaporanMenungguAi(10, { analisis, unduhFoto, masihSempat: () => false });
    expect(r).toEqual(nol);
    expect(analisis).not.toHaveBeenCalled();
    expect(unduhFoto).not.toHaveBeenCalled();
    expect(dal.catatPercobaanAiGagal).not.toHaveBeenCalled();
  });
  it("masihSempat habis di tengah -> sisa item tidak disentuh", async () => {
    let sisa = 2;
    const analisis = vi.fn(async (): Promise<HasilAnalisis> => ({ status: "tidak_tersedia", alasan: "error" }));
    dal.catatPercobaanAiGagal.mockResolvedValue(1);
    const r = await prosesLaporanMenungguAi(10, { analisis, unduhFoto: async () => foto, masihSempat: () => sisa-- > 0 });
    expect(analisis).toHaveBeenCalledTimes(1);
    expect(r).toEqual({ ...nol, gagal: 1 });
  });
});
