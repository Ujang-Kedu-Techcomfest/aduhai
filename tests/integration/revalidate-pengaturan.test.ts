import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ revalidateTag: vi.fn(), updateTag: vi.fn(), simpan: vi.fn(), tambahKat: vi.fn(), ubahKat: vi.fn() }));
vi.mock("next/cache", async (impor) => ({ ...(await impor<typeof import("next/cache")>()), revalidateTag: m.revalidateTag, updateTag: m.updateTag }));
vi.mock("@/server/auth", async (impor) => ({
  ...(await impor<typeof import("@/server/auth")>()),
  requireRole: vi.fn(async () => ({ id: "00000000-0000-0000-0000-000000000001", role: "admin" })),
}));
vi.mock("@/server/dal/admin-kelola", async (impor) => ({
  ...(await impor<typeof import("@/server/dal/admin-kelola")>()),
  simpanPengaturan: m.simpan,
  tambahKategoriAdmin: m.tambahKat,
  ubahKategoriAdmin: m.ubahKat,
}));

import { simpanPengaturanAksi, tambahKategoriAksi, ubahKategoriAksi } from "@/app/admin/actions";

// `pengaturan` memakai updateTag (baca-tulis sendiri langsung segar), `aduan-publik` memakai revalidateTag.
const tags = () => [...m.updateTag.mock.calls, ...m.revalidateTag.mock.calls].map((c) => c[0]);
beforeEach(() => {
  for (const f of Object.values(m)) f.mockReset();
});

describe("revalidasi pengaturan", () => {
  it("ambang/bobot/jam berhenti berubah: pengaturan + aduan-publik", async () => {
    for (const k of ["ambangKritis", "bobotUmur", "jamBerhentiSaatCek"]) {
      m.revalidateTag.mockClear();
      m.updateTag.mockClear();
      m.simpan.mockResolvedValue({ ok: true, kunciBerubah: [k] });
      expect((await simpanPengaturanAksi({ bagian: "prioritas", ubah: {}, versi: "v" })).ok).toBe(true);
      expect(tags()).toEqual(expect.arrayContaining(["pengaturan", "aduan-publik"]));
    }
  });
  it("radius saja: hanya pengaturan", async () => {
    m.simpan.mockResolvedValue({ ok: true, kunciBerubah: ["radiusBuktiM"] });
    await simpanPengaturanAksi({ bagian: "verifikasi", ubah: {}, versi: "v" });
    expect(tags()).toEqual(["pengaturan"]);
  });
  it("gagal atau tanpa perubahan: tidak revalidate; versi diteruskan", async () => {
    m.simpan.mockResolvedValue({ ok: false, pesan: "x" });
    await simpanPengaturanAksi({ bagian: "verifikasi", ubah: {}, versi: "abc" });
    m.simpan.mockResolvedValue({ ok: true, kunciBerubah: [] });
    await simpanPengaturanAksi({ bagian: "verifikasi", ubah: {}, versi: "abc" });
    expect(m.revalidateTag).not.toHaveBeenCalled();
    expect(m.simpan.mock.calls[0][3]).toBe("abc");
  });
  it("versi wajib", async () => {
    const h = await simpanPengaturanAksi({ bagian: "verifikasi", ubah: {} } as never);
    expect(h.ok).toBe(false);
    expect(m.simpan).not.toHaveBeenCalled();
  });
  it("ambang AI di luar tiga tingkat ditolak di aksi", async () => {
    const h = await simpanPengaturanAksi({ bagian: "verifikasi", ubah: { ambangKeyakinanAi: 0.7 }, versi: "v" });
    expect(h.ok).toBe(false);
    expect(m.simpan).not.toHaveBeenCalled();
  });
  it("kategori tambah/ubah/aktif: pengaturan + aduan-publik", async () => {
    m.tambahKat.mockResolvedValue({ ok: true });
    await tambahKategoriAksi({ nama: "Kategori Uji", deskripsi: null, batasWaktuHari: 5, opdId: null });
    expect(tags()).toEqual(expect.arrayContaining(["pengaturan", "aduan-publik"]));
    m.revalidateTag.mockClear();
    m.ubahKat.mockResolvedValue({ ok: true });
    await ubahKategoriAksi({ id: "00000000-0000-4000-8000-000000000009", aktif: false });
    expect(tags()).toEqual(expect.arrayContaining(["pengaturan", "aduan-publik"]));
    m.revalidateTag.mockClear();
    m.ubahKat.mockResolvedValue({ ok: false, pesan: "x" });
    await ubahKategoriAksi({ id: "00000000-0000-4000-8000-000000000009", aktif: true });
    expect(m.revalidateTag).not.toHaveBeenCalled();
  });
});
