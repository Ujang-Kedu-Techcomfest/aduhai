import { beforeEach, describe, expect, it, vi } from "vitest";

// Setiap perubahan data yang tampil di publik (statistik: total laporan, laporan digabung, dukungan, penilaian,
// status) harus memanggil revalidateTag("aduan-publik", "max"). Tahap-tahapnya dipalsukan agar tanpa DB/AI.
const m = vi.hoisted(() => ({
  revalidateTag: vi.fn(),
  kirim: vi.fn(),
  laporan: vi.fn(),
}));
vi.mock("next/cache", async (impor) => ({ ...(await impor<typeof import("next/cache")>()), revalidateTag: m.revalidateTag }));
vi.mock("@/server/auth", async (impor) => ({
  ...(await impor<typeof import("@/server/auth")>()),
  requireRole: vi.fn(async () => ({ id: "00000000-0000-0000-0000-000000000001", role: "warga" })),
}));
vi.mock("@/server/lapor/kirim", async (impor) => ({
  ...(await impor<typeof import("@/server/lapor/kirim")>()),
  prosesKirimLaporan: m.kirim,
}));
vi.mock("@/server/tanggapan/tutup", () => ({ tutupMasaTanggapan: vi.fn(async () => ({ diproses: 0, ditutup: 0, gagal: 0 })) }));
vi.mock("@/server/lapor/proses-ai", () => ({ prosesLaporanMenungguAi: m.laporan }));
vi.mock("@/server/bukti/proses-ai", () => ({
  prosesBuktiMenungguAi: vi.fn(async () => ({ diproses: 0, lolos: 0, perluTinjau: 0, gagal: 0, tertunda: 0 })),
}));

import { GET } from "@/app/api/cron/proses-ai/route";
import { kirimLaporan } from "@/app/warga/lapor/actions";

const nol = { diproses: 0, jadiAduan: 0, ditolak: 0, tertunda: 0, gagal: 0 };
const req = () => new Request("http://x/api/cron/proses-ai", { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } });

beforeEach(() => {
  m.revalidateTag.mockClear();
  m.kirim.mockReset();
  m.laporan.mockReset();
});

describe("kirimLaporan (laporan baru, dukungan)", () => {
  it("laporan baru tanpa aduan (menunggu AI) menambah total laporan: revalidate", async () => {
    m.kirim.mockResolvedValue({ ok: true, laporanKode: "LPR-1", aduanKode: null, menungguAi: true });
    await kirimLaporan(null, new FormData());
    expect(m.revalidateTag).toHaveBeenCalledWith("aduan-publik", "max");
  });
  it("dukungan/aduan baru: revalidate; gagal: tidak", async () => {
    m.kirim.mockResolvedValue({ ok: true, laporanKode: "LPR-1", aduanKode: "ADH-1", menungguAi: false });
    await kirimLaporan(null, new FormData());
    expect(m.revalidateTag).toHaveBeenCalledTimes(1);
    m.revalidateTag.mockClear();
    m.kirim.mockResolvedValue({ ok: false, pesan: "x" });
    await kirimLaporan(null, new FormData());
    expect(m.revalidateTag).not.toHaveBeenCalled();
  });
});

describe("cron proses-ai: tahap laporan", () => {
  it("laporan ditolak otomatis mengubah total laporan: revalidate", async () => {
    m.laporan.mockResolvedValue({ ...nol, diproses: 1, ditolak: 1 });
    await GET(req());
    expect(m.revalidateTag).toHaveBeenCalledWith("aduan-publik", "max");
  });
  it("jadi aduan: revalidate; tidak ada perubahan: tidak", async () => {
    m.laporan.mockResolvedValue({ ...nol, diproses: 1, jadiAduan: 1 });
    await GET(req());
    expect(m.revalidateTag).toHaveBeenCalledTimes(1);
    m.revalidateTag.mockClear();
    m.laporan.mockResolvedValue({ ...nol, tertunda: 2, gagal: 1 });
    await GET(req());
    expect(m.revalidateTag).not.toHaveBeenCalled();
  });
});
