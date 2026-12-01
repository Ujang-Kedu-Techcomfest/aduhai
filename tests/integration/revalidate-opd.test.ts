import { beforeEach, describe, expect, it, vi } from "vitest";

// Nama/singkatan OPD tampil di detail publik, jadi mengubah OPD harus menyegarkan cache "aduan-publik".
const m = vi.hoisted(() => ({ revalidateTag: vi.fn(), ubahOpd: vi.fn(), aturAktifOpd: vi.fn() }));
vi.mock("next/cache", async (impor) => ({ ...(await impor<typeof import("next/cache")>()), revalidateTag: m.revalidateTag }));
vi.mock("@/server/auth", async (impor) => ({
  ...(await impor<typeof import("@/server/auth")>()),
  requireRole: vi.fn(async () => ({ id: "00000000-0000-0000-0000-000000000001", role: "admin" })),
}));
vi.mock("@/server/dal/opd", async (impor) => ({
  ...(await impor<typeof import("@/server/dal/opd")>()),
  ubahOpd: m.ubahOpd,
  aturAktifOpd: m.aturAktifOpd,
}));

import { aturAktifOpdAksi, ubahOpdAksi } from "@/app/admin/actions";

const OPD = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";
beforeEach(() => {
  m.revalidateTag.mockClear();
  m.ubahOpd.mockReset();
  m.aturAktifOpd.mockReset();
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
  it("aturAktifOpdAksi tidak mengubah data tampil publik: tanpa revalidate", async () => {
    m.aturAktifOpd.mockResolvedValue(undefined);
    await aturAktifOpdAksi({ opdId: OPD, aktif: false });
    expect(m.revalidateTag).not.toHaveBeenCalled();
  });
});
