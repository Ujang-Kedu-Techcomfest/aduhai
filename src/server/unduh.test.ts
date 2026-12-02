import { describe, expect, it, vi } from "vitest";
import type { SesiPengguna } from "@/server/auth";
import { unduhAduan, unduhRiwayat, type DepsUnduh } from "./unduh";

const sesi = (role: SesiPengguna["role"]): SesiPengguna => ({ id: "00000000-0000-4000-8000-000000000001", role, opdId: role === "operator" ? "o1" : null, nama: "Uji" });
const req = (path: string) => new Request(`http://localhost${path}`);
const galat = (name: string) => Object.assign(new Error("x"), { name });

function deps(s: SesiPengguna | null, o: Partial<DepsUnduh> = {}): DepsUnduh {
  return {
    sesi: async () => s,
    bacaAduan: vi.fn(async () => ({ baris: [["ADH-1", "Jalan", "=cmd", "K", "OPD", "Selesai", 90, "Kritis", 2, "2031-03-01 10:00"]], total: 1 })),
    bacaRiwayat: vi.fn(async () => ({ baris: [["ADH-2", "Jalan", "Jl", "2031-03-01 10:00", 1.5, "Lolos", 1, 0, 5, "Slamet", ""]], total: 1 })),
    hariIni: () => "2031-03-05",
    ...o,
  };
}

describe("route unduh", () => {
  it("tanpa sesi 401 dan peran salah 403 (bukan redirect)", async () => {
    const a = await unduhAduan(req("/api/unduh/aduan"), deps(null));
    expect([a.status, a.headers.get("location")]).toEqual([401, null]);
    expect((await a.json()).pesan).toBeTruthy();
    for (const role of ["warga", "operator", "petugas"] as const) expect((await unduhAduan(req("/api/unduh/aduan"), deps(sesi(role)))).status).toBe(403);
    expect((await unduhRiwayat(req("/api/unduh/riwayat"), deps(null))).status).toBe(401);
    for (const role of ["warga", "admin"] as const) expect((await unduhRiwayat(req("/api/unduh/riwayat"), deps(sesi(role)))).status).toBe(403);
  });
  it("tidak membaca data bila akses ditolak", async () => {
    const d = deps(sesi("warga"));
    await unduhAduan(req("/api/unduh/aduan"), d);
    expect(d.bacaAduan).not.toHaveBeenCalled();
  });
  it("admin: CSV dengan header, BOM, nama berkas tanggal Jakarta, no-store, nosniff; sel rumus dinetralkan", async () => {
    const r = await unduhAduan(req("/api/unduh/aduan?status=selesai"), deps(sesi("admin")));
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(r.headers.get("content-disposition")).toBe('attachment; filename="aduan-2031-03-05.csv"');
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(r.headers.get("x-content-type-options")).toBe("nosniff");
    const b = new Uint8Array(await r.clone().arrayBuffer());
    expect([...b.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const t = await r.text();
    expect(t.startsWith('"No. aduan"')).toBe(true);
    expect(t).toContain('"\'=cmd"');
    expect(t).toContain(",90,");
  });
  it("filter aduan diteruskan; filter tidak sah 400 dengan pesan", async () => {
    const d = deps(sesi("admin"));
    await unduhAduan(req("/api/unduh/aduan?status=selesai&cari=Mawar"), d);
    expect(d.bacaAduan).toHaveBeenCalledWith(expect.anything(), { status: "selesai", cari: "Mawar" });
    const r = await unduhAduan(req("/api/unduh/aduan?status=ngawur"), d);
    expect(r.status).toBe(400);
    expect(typeof (await r.json()).pesan).toBe("string");
  });
  it("riwayat: operator/petugas; galat filter DAL 400, akses DAL 403, galat lain 500 tanpa bocor", async () => {
    for (const role of ["operator", "petugas"] as const) {
      const r = await unduhRiwayat(req("/api/unduh/riwayat?hasil=lolos&dari=2031-03-01"), deps(sesi(role)));
      expect(r.status).toBe(200);
      expect(r.headers.get("content-disposition")).toBe('attachment; filename="riwayat-pekerjaan-2031-03-05.csv"');
    }
    expect((await unduhRiwayat(req("/api/unduh/riwayat"), deps(sesi("operator"), { bacaRiwayat: async () => { throw galat("RiwayatFilterTidakSahError"); } }))).status).toBe(400);
    expect((await unduhRiwayat(req("/api/unduh/riwayat"), deps(sesi("operator"), { bacaRiwayat: async () => { throw galat("AksesDitolakError"); } }))).status).toBe(403);
    const e = await unduhRiwayat(req("/api/unduh/riwayat"), deps(sesi("operator"), { bacaRiwayat: async () => { throw new Error("password=rahasia"); } }));
    expect(e.status).toBe(500);
    expect(await e.text()).not.toContain("rahasia");
  });
  it("memberi tahu bila hasil dipotong", async () => {
    const r = await unduhAduan(req("/api/unduh/aduan"), deps(sesi("admin"), { bacaAduan: async () => ({ baris: [], total: 12_345 }) }));
    expect([r.headers.get("x-baris-total"), r.headers.get("x-dipotong")]).toEqual(["12345", "ya"]);
  });
});
