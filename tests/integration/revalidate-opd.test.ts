import { beforeEach, describe, expect, it, vi } from "vitest";

// Nama/singkatan OPD tampil di detail publik; status aktif, OPD baru, dan lewat batas tampil di papan transparansi.
// Semuanya harus menyegarkan cache "aduan-publik".
const m = vi.hoisted(() => ({ revalidateTag: vi.fn(), ubahOpd: vi.fn(), aturAktifOpd: vi.fn(), buatOpd: vi.fn(), putuskan: vi.fn() }));
vi.mock("next/cache", async (impor) => ({ ...(await impor<typeof import("next/cache")>()), revalidateTag: m.revalidateTag }));
vi.mock("@/server/auth", async (impor) => ({
  ...(await impor<typeof import("@/server/auth")>()),
  requireRole: vi.fn(async () => ({ id: "00000000-0000-0000-0000-000000000001", role: "admin" })),
}));
vi.mock("@/server/dal/opd", async (impor) => ({
  ...(await impor<typeof import("@/server/dal/opd")>()),
  ubahOpd: m.ubahOpd,
  aturAktifOpd: m.aturAktifOpd,
  buatOpd: m.buatOpd,
}));
vi.mock("@/server/dal/perpanjangan", async (impor) => ({
  ...(await impor<typeof import("@/server/dal/perpanjangan")>()),
  putuskanPerpanjangan: m.putuskan,
}));

import { aturAktifOpdAksi, putuskanPerpanjanganAksi, tambahOpd, ubahOpdAksi } from "@/app/admin/actions";

const OPD = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";
beforeEach(() => {
  m.revalidateTag.mockClear();
  m.ubahOpd.mockReset();
  m.aturAktifOpd.mockReset();
  m.buatOpd.mockReset();
  m.putuskan.mockReset();
});

describe("aksi OPD dan cache publik", () => {
  it("ubahOpdAksi sukses: revalidate; gagal: tidak", async () => {
    m.ubahOpd.mockResolvedValue({ ok: true });
    const h = await ubahOpdAksi({ opdId: OPD, nama: "Dinas Baru" });
    expect(h.ok).toBe(true);
    expect(m.revalidateTag).toHaveBeenCalledWith("aduan-publik", "max");
    m.revalidateTag.mockClear();
    m.ubahOpd.mockRejectedValue(new Error("gagal"));
    await ubahOpdAksi({ opdId: OPD, nama: "Dinas Lain" }).catch(() => {});
    expect(m.revalidateTag).not.toHaveBeenCalled();
  });
  const dataOpd = { nama: "Dinas Baru", singkatan: "DBR", kategoriKode: ["drainase"], operator: { nama: "Operator", email: "op@aduhai.test", password: "sementara123" } };
  it.each([
    ["aturAktifOpdAksi", m.aturAktifOpd, () => aturAktifOpdAksi({ opdId: OPD, aktif: false })],
    ["tambahOpd", m.buatOpd, () => tambahOpd(dataOpd)],
    ["putuskanPerpanjanganAksi", m.putuskan, () => putuskanPerpanjanganAksi({ perpanjanganId: OPD, setujui: true })],
  ] as const)("%s sukses: revalidate sekali; gagal atau galat: tidak", async (_nama, dal, aksi) => {
    dal.mockResolvedValue({ ok: true });
    expect((await aksi()).ok).toBe(true);
    expect(m.revalidateTag.mock.calls).toEqual([["aduan-publik", "max"]]);
    m.revalidateTag.mockClear();
    dal.mockResolvedValue({ ok: false, pesan: "x" });
    expect(await aksi()).toEqual({ ok: false, pesan: "x" });
    dal.mockRejectedValue(new Error("gagal"));
    await aksi().catch(() => {});
    expect(m.revalidateTag).not.toHaveBeenCalled();
  });
});
