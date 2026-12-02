import { describe, it, expect, vi } from "vitest";
import { ambilStatistikPengunjung, batasWaktuPengunjung, detikSampaiTengahMalamJakarta } from "./pengunjung";

const TOKEN = "vcp_RAHASIA_TOKEN_123";
const env = { token: TOKEN, projectId: "prj_abc", teamId: "team_xyz" };
// 2026-12-15 03:30 UTC = 10:30 WIB (pertengahan bulan: since hari, bulan, tahun semuanya berbeda)
const now = new Date("2026-12-15T03:30:00Z");

function respons(visitors: number, status = 200) {
  // pageviews sengaja berbeda: yang dipakai harus visitors.
  return new Response(JSON.stringify({ data: { pageviews: visitors * 10 + 3, visitors }, query: { since: "x", until: "y" }, version: 1 }), { status });
}

describe("batasWaktuPengunjung (Asia/Jakarta)", () => {
  it("awal hari, bulan, tahun Jakarta sebagai milidetik UTC", () => {
    const b = batasWaktuPengunjung(now);
    expect(new Date(b.hariIni).toISOString()).toBe("2026-12-14T17:00:00.000Z");
    expect(new Date(b.bulanIni).toISOString()).toBe("2026-11-30T17:00:00.000Z");
    expect(new Date(b.tahunIni).toISOString()).toBe("2025-12-31T17:00:00.000Z");
    expect(b.sampai).toBe(now.getTime());
  });
  it("tepat lewat tengah malam UTC masih hari Jakarta berikutnya", () => {
    const b = batasWaktuPengunjung(new Date("2026-12-31T18:00:00Z")); // 01 Jan 2027 01:00 WIB
    expect(new Date(b.hariIni).toISOString()).toBe("2026-12-31T17:00:00.000Z");
    expect(new Date(b.tahunIni).toISOString()).toBe("2026-12-31T17:00:00.000Z");
  });
});

describe("detikSampaiTengahMalamJakarta", () => {
  it("10:30 WIB -> 13,5 jam; tepat tengah malam -> 24 jam", () => {
    expect(detikSampaiTengahMalamJakarta(now)).toBe(13.5 * 3600);
    expect(detikSampaiTengahMalamJakarta(new Date("2026-12-14T17:00:00Z"))).toBe(86400);
  });
});

describe("ambilStatistikPengunjung", () => {
  it("permintaan yang masih berjalan dibatalkan setelah satu gagal", async () => {
    const sinyal: AbortSignal[] = [];
    let n = 0;
    const f = vi.fn((_u: RequestInfo | URL, init?: RequestInit) => {
      sinyal.push(init!.signal!);
      if (++n === 1) return Promise.resolve(respons(0, 500));
      return new Promise<Response>(() => {}); // menggantung
    });
    expect(await ambilStatistikPengunjung({ env, fetch: f as unknown as typeof fetch, warn: vi.fn(), now })).toBeNull();
    expect(sinyal.every((s) => s.aborted)).toBe(true);
  });
  it("env kosong -> null, satu warn, tanpa fetch", async () => {
    const f = vi.fn();
    const warn = vi.fn();
    expect(await ambilStatistikPengunjung({ env: { token: undefined, projectId: undefined, teamId: undefined }, fetch: f, warn, now })).toBeNull();
    expect(f).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(1);
  });
  it("token ada tetapi projectId kosong -> null", async () => {
    const f = vi.fn();
    expect(await ambilStatistikPengunjung({ env: { token: TOKEN, projectId: "", teamId: undefined }, fetch: f, warn: vi.fn(), now })).toBeNull();
    expect(f).not.toHaveBeenCalled();
  });
  it("sukses: empat permintaan paralel, angka dipetakan, token hanya di header", async () => {
    const urls: string[] = [];
    const headers: Array<string | null> = [];
    const f = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const u = new URL(String(input));
      urls.push(u.toString());
      headers.push(new Headers(init?.headers).get("authorization"));
      if (!u.searchParams.has("since")) return respons(4000);
      const since = Number(u.searchParams.get("since"));
      if (since === Date.parse("2026-12-14T17:00:00Z")) return respons(10);
      if (since === Date.parse("2026-11-30T17:00:00Z")) return respons(100);
      return respons(1000);
    });
    const hasil = await ambilStatistikPengunjung({ env, fetch: f as unknown as typeof fetch, warn: vi.fn(), now });
    expect(f).toHaveBeenCalledTimes(4);
    expect(hasil).not.toBeNull();
    expect(hasil).toEqual({ hariIni: 10, bulanIni: 100, tahunIni: 1000, total: 4000 });
    expect(hasil!.total).toBe(4000);
    expect(hasil!.tahunIni).toBe(1000);
    for (const u of urls) {
      expect(u).toContain("https://api.vercel.com/v1/query/web-analytics/visits/count");
      expect(u).toContain("projectId=prj_abc");
      expect(u).toContain("teamId=team_xyz");
      expect(u).not.toContain(TOKEN);
    }
    expect(urls.filter((u) => !u.includes("since="))).toHaveLength(1); // total tanpa since
    expect(headers.every((h) => h === `Bearer ${TOKEN}`)).toBe(true);
  });
  it("teamId kosong -> parameter teamId tidak dikirim", async () => {
    const f = vi.fn(async () => respons(1));
    await ambilStatistikPengunjung({ env: { ...env, teamId: undefined }, fetch: f as unknown as typeof fetch, warn: vi.fn(), now });
    for (const c of f.mock.calls) expect(String((c as unknown[])[0])).not.toContain("teamId");
  });
  it("hari/bulan/tahun memakai since yang benar", async () => {
    const since: Record<string, number> = {};
    const f = vi.fn(async (input: RequestInfo | URL) => {
      const u = new URL(String(input));
      const s = u.searchParams.get("since");
      if (s) since[s] = Number(u.searchParams.get("until"));
      return respons(1);
    });
    await ambilStatistikPengunjung({ env, fetch: f as unknown as typeof fetch, warn: vi.fn(), now });
    expect(Object.keys(since).sort()).toEqual(
      [Date.parse("2025-12-31T17:00:00Z"), Date.parse("2026-11-30T17:00:00Z"), Date.parse("2026-12-14T17:00:00Z")]
        .map(String)
        .sort(),
    );
    expect(Object.values(since).every((v) => v === now.getTime())).toBe(true);
  });
  it("4xx pada salah satu -> null untuk semua, satu warn tanpa token", async () => {
    let n = 0;
    const f = vi.fn(async () => (++n === 2 ? respons(0, 403) : respons(5)));
    const warn = vi.fn();
    expect(await ambilStatistikPengunjung({ env, fetch: f as unknown as typeof fetch, warn, now })).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(warn.mock.calls)).not.toContain(TOKEN);
    expect(JSON.stringify(warn.mock.calls)).not.toContain("prj_abc");
  });
  it("timeout -> null, satu warn", async () => {
    const f = vi.fn(
      (_u: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_res, rej) => {
          init?.signal?.addEventListener("abort", () => rej(new DOMException("aborted", "AbortError")));
        }),
    );
    const warn = vi.fn();
    expect(await ambilStatistikPengunjung({ env, fetch: f as unknown as typeof fetch, warn, now, timeoutMs: 20 })).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(warn.mock.calls)).not.toContain(TOKEN);
  });
  it("bentuk respons salah -> null", async () => {
    for (const body of [{ data: { visitors: "10" } }, { data: { pageviews: 10 } }, { data: {} }, { foo: 1 }, { data: { visitors: -1 } }, { data: { visitors: 1.5 } }]) {
      const f = vi.fn(async () => new Response(JSON.stringify(body), { status: 200 }));
      expect(await ambilStatistikPengunjung({ env, fetch: f as unknown as typeof fetch, warn: vi.fn(), now })).toBeNull();
    }
  });
  it("bukan JSON -> null", async () => {
    const f = vi.fn(async () => new Response("<html>", { status: 200 }));
    expect(await ambilStatistikPengunjung({ env, fetch: f as unknown as typeof fetch, warn: vi.fn(), now })).toBeNull();
  });
  it("galat jaringan yang pesannya memuat token tidak bocor ke log", async () => {
    const f = vi.fn(async () => {
      throw new Error(`boom ${TOKEN}`);
    });
    const warn = vi.fn();
    expect(await ambilStatistikPengunjung({ env, fetch: f as unknown as typeof fetch, warn, now })).toBeNull();
    expect(JSON.stringify(warn.mock.calls)).not.toContain(TOKEN);
  });
});
