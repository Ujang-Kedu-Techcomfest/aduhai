import { describe, expect, it, vi } from "vitest";

// Harness hook minimal (tanpa jsdom/testing-library): useEffect/useRef disimulasikan, termasuk StrictMode.
const h = vi.hoisted(() => ({
  refs: [] as { current: unknown }[],
  efek: [] as (() => void | (() => void))[],
  idx: 0,
  fake: null as unknown,
}));
vi.mock("react", () => ({
  useRef: (awal: unknown) => (h.refs[h.idx] ??= { current: awal }) && h.refs[h.idx++],
  useEffect: (fn: () => void | (() => void), deps?: unknown[]) => {
    h.efek.push(fn);
    void deps;
  },
}));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => h.fake }));

import { berlanggananNotifikasi, namaKanalNotifikasi, useNotifikasiRealtime } from "./notifikasi-realtime";

const USER = "11111111-1111-4111-8111-111111111111";
const LAIN = "22222222-2222-4222-8222-222222222222";

type Pendengar = { jenis: string; opsi: Record<string, string>; cb: (p: { new: unknown }) => void };

function klienTiruan() {
  const pendengar: Pendengar[] = [];
  const kanal = {
    on: vi.fn((jenis: string, opsi: Record<string, string>, cb: Pendengar["cb"]) => {
      pendengar.push({ jenis, opsi, cb });
      return kanal;
    }),
    subscribe: vi.fn(() => kanal),
  };
  const klien = { channel: vi.fn(() => kanal), removeChannel: vi.fn(async () => "ok") };
  return { klien, kanal, pendengar };
}

describe("berlanggananNotifikasi", () => {
  it("satu kanal, filter penerima_id=eq.<id> untuk INSERT dan UPDATE di tabel notifikasi", () => {
    const { klien, kanal, pendengar } = klienTiruan();
    berlanggananNotifikasi(klien as never, USER, { onBaru: vi.fn(), onBerubah: vi.fn() });
    expect(klien.channel).toHaveBeenCalledTimes(1);
    expect(klien.channel).toHaveBeenCalledWith(expect.stringContaining(namaKanalNotifikasi(USER)));
    expect(kanal.subscribe).toHaveBeenCalledTimes(1);
    expect(pendengar.map((p) => p.opsi.event).sort()).toEqual(["INSERT", "UPDATE"]);
    for (const p of pendengar) {
      expect(p.jenis).toBe("postgres_changes");
      expect(p.opsi).toMatchObject({ schema: "public", table: "notifikasi", filter: `penerima_id=eq.${USER}` });
    }
  });

  it("meneruskan baris milik pengguna ke onBaru dan onBerubah", () => {
    const { klien, pendengar } = klienTiruan();
    const onBaru = vi.fn();
    const onBerubah = vi.fn();
    berlanggananNotifikasi(klien as never, USER, { onBaru, onBerubah });
    const baris = { id: "n1", penerima_id: USER, judul: "x", dibaca: false };
    pendengar.find((p) => p.opsi.event === "INSERT")!.cb({ new: baris });
    pendengar.find((p) => p.opsi.event === "UPDATE")!.cb({ new: { ...baris, dibaca: true } });
    expect(onBaru).toHaveBeenCalledWith(baris);
    expect(onBerubah).toHaveBeenCalledWith({ ...baris, dibaca: true });
  });

  it("mengabaikan payload milik orang lain atau tanpa penerima_id", () => {
    const { klien, pendengar } = klienTiruan();
    const onBaru = vi.fn();
    const onBerubah = vi.fn();
    berlanggananNotifikasi(klien as never, USER, { onBaru, onBerubah });
    for (const p of pendengar) {
      p.cb({ new: { id: "x", penerima_id: LAIN } });
      p.cb({ new: { id: "y" } });
      p.cb({ new: null });
    }
    expect(onBaru).not.toHaveBeenCalled();
    expect(onBerubah).not.toHaveBeenCalled();
  });

  it("fungsi berhenti melepas kanal tepat sekali", () => {
    const { klien, kanal } = klienTiruan();
    const berhenti = berlanggananNotifikasi(klien as never, USER, {});
    berhenti();
    berhenti();
    expect(klien.removeChannel).toHaveBeenCalledTimes(1);
    expect(klien.removeChannel).toHaveBeenCalledWith(kanal);
  });

  it("tanpa userId tidak berlangganan", () => {
    const { klien } = klienTiruan();
    const berhenti = berlanggananNotifikasi(klien as never, "", {});
    expect(klien.channel).not.toHaveBeenCalled();
    expect(() => berhenti()).not.toThrow();
    expect(klien.removeChannel).not.toHaveBeenCalled();
  });

  it("galat di callback tidak merusak pendengar", () => {
    const { klien, pendengar } = klienTiruan();
    const onBaru = vi.fn(() => {
      throw new Error("boom");
    });
    berlanggananNotifikasi(klien as never, USER, { onBaru });
    expect(() => pendengar[0].cb({ new: { penerima_id: USER } })).not.toThrow();
  });
});

describe("kanal unik dan hook", () => {
  it("topik kanal unik per langganan (mount ulang tidak memakai kanal yang sedang leave)", () => {
    const { klien } = klienTiruan();
    berlanggananNotifikasi(klien as never, USER, {});
    berlanggananNotifikasi(klien as never, USER, {});
    const [a, b] = klien.channel.mock.calls.map((c) => (c as unknown as string[])[0]);
    expect(a).not.toBe(b);
    expect(a.startsWith(namaKanalNotifikasi(USER))).toBe(true);
  });

  it("StrictMode: efek jalan, dibersihkan, jalan lagi -> tepat satu kanal hidup", () => {
    const { klien } = klienTiruan();
    // Kanal berbeda per panggilan, supaya identitas kanal yang dilepas bisa diperiksa.
    const kanalKe: object[] = [];
    klien.channel.mockImplementation((() => {
      const k = { on: () => k, subscribe: () => k };
      kanalKe.push(k);
      return k;
    }) as never);
    h.fake = klien;
    h.refs = [];
    h.idx = 0;
    h.efek = [];
    useNotifikasiRealtime({ userId: USER, onBaru: vi.fn() });
    const jalankan = h.efek[1]; // efek kedua = langganan
    const bersih1 = jalankan() as () => void;
    bersih1();
    jalankan();
    expect(klien.channel).toHaveBeenCalledTimes(2);
    expect(klien.removeChannel).toHaveBeenCalledTimes(1);
    expect(klien.removeChannel).toHaveBeenCalledWith(kanalKe[0]);
    expect(klien.removeChannel).not.toHaveBeenCalledWith(kanalKe[1]);
  });

  it("userId kosong: efek tidak berlangganan", () => {
    const { klien } = klienTiruan();
    h.fake = klien;
    h.refs = [];
    h.idx = 0;
    h.efek = [];
    useNotifikasiRealtime({ userId: null });
    expect(h.efek[1]()).toBeUndefined();
    expect(klien.channel).not.toHaveBeenCalled();
  });

  it("onTersambung dipanggil pada SUBSCRIBED pertama dan setiap sambung ulang", () => {
    const { klien, kanal } = klienTiruan();
    const onTersambung = vi.fn();
    berlanggananNotifikasi(klien as never, USER, { onTersambung });
    const status = (kanal.subscribe.mock.calls[0] as unknown as [(s: string) => void])[0];
    status("SUBSCRIBED");
    expect(onTersambung).toHaveBeenCalledTimes(1); // event tepat setelah mount bisa terlewat: muat ulang sekali
    status("CHANNEL_ERROR");
    status("SUBSCRIBED");
    expect(onTersambung).toHaveBeenCalledTimes(2);
  });
});
