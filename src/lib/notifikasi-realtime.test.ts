import { describe, expect, it, vi } from "vitest";
import { berlanggananNotifikasi, namaKanalNotifikasi } from "./notifikasi-realtime";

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
    expect(klien.channel).toHaveBeenCalledWith(namaKanalNotifikasi(USER));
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
