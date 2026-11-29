import { describe, expect, it } from "vitest";
import { skemaDisposisi, skemaKoreksi, skemaTolak } from "@/server/skema-aksi";

const UUID = "5b1c0a3e-1d2f-4b6a-8c9d-0e1f2a3b4c5d";
const pesan = (r: { success: boolean; error?: { issues: { message: string }[] } }) =>
  r.success ? null : r.error!.issues[0].message;

describe("skemaTolak", () => {
  it("menerima alasan 5-500 karakter", () => {
    expect(skemaTolak.safeParse({ aduanId: UUID, alasan: "Bukan wewenang" }).success).toBe(true);
    expect(skemaTolak.safeParse({ aduanId: UUID, alasan: "a".repeat(500) }).success).toBe(true);
  });
  it("menolak alasan < 5 atau > 500", () => {
    expect(pesan(skemaTolak.safeParse({ aduanId: UUID, alasan: "abc" }))).toBe("Alasan penolakan 5–500 karakter.");
    expect(pesan(skemaTolak.safeParse({ aduanId: UUID, alasan: "a".repeat(501) }))).toBe("Alasan penolakan 5–500 karakter.");
    expect(pesan(skemaTolak.safeParse({ aduanId: UUID, alasan: "    a " }))).toBe("Alasan penolakan 5–500 karakter.");
  });
  it("menolak id bukan uuid", () => {
    expect(pesan(skemaTolak.safeParse({ aduanId: "x", alasan: "alasan sah" }))).toBe("Aduan tidak valid.");
  });
});

describe("skemaDisposisi", () => {
  it("menerima input minimal dan lengkap", () => {
    expect(skemaDisposisi.safeParse({ aduanId: UUID, opdId: UUID }).success).toBe(true);
    expect(
      skemaDisposisi.safeParse({ aduanId: UUID, opdId: UUID, targetSelesai: "2026-12-31", catatan: "Segera" }).success,
    ).toBe(true);
  });
  it("menolak id dan format tanggal salah", () => {
    expect(pesan(skemaDisposisi.safeParse({ aduanId: "x", opdId: UUID }))).toBe("Aduan tidak valid.");
    expect(pesan(skemaDisposisi.safeParse({ aduanId: UUID, opdId: "x" }))).toBe("OPD tidak valid.");
    expect(pesan(skemaDisposisi.safeParse({ aduanId: UUID, opdId: UUID, targetSelesai: "31-12-2026" }))).toBe(
      "Target selesai harus berformat YYYY-MM-DD.",
    );
    expect(pesan(skemaDisposisi.safeParse({ aduanId: UUID, opdId: UUID, targetSelesai: "2026-02-31" }))).toBe(
      "Target selesai harus berformat YYYY-MM-DD.",
    );
  });
  it("menolak catatan > 500 karakter", () => {
    expect(pesan(skemaDisposisi.safeParse({ aduanId: UUID, opdId: UUID, catatan: "a".repeat(501) }))).toBe(
      "Catatan maksimal 500 karakter.",
    );
  });
});

describe("skemaKoreksi", () => {
  it("menerima kategori dan/atau keparahan", () => {
    expect(skemaKoreksi.safeParse({ aduanId: UUID, kategoriKode: "drainase" }).success).toBe(true);
    expect(skemaKoreksi.safeParse({ aduanId: UUID, keparahan: 5 }).success).toBe(true);
  });
  it("menolak nilai tidak valid dan input kosong", () => {
    expect(pesan(skemaKoreksi.safeParse({ aduanId: UUID, kategoriKode: "xx" }))).toBe("Kategori tidak valid.");
    expect(pesan(skemaKoreksi.safeParse({ aduanId: UUID, keparahan: 6 }))).toBe("Keparahan harus 1–5.");
    expect(pesan(skemaKoreksi.safeParse({ aduanId: UUID, keparahan: 2.5 }))).toBe("Keparahan harus 1–5.");
    expect(pesan(skemaKoreksi.safeParse({ aduanId: UUID }))).toBe("Isi kategori atau keparahan yang dikoreksi.");
  });
});
