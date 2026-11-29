import { describe, expect, it } from "vitest";
import { CatatanWajibError, AksesDitolakError, AduanTidakDitemukanError } from "@/server/dal/aduan";
import { TransisiTidakSahError } from "@/domain/status";
import { idSchema, jalankanAksi } from "./aksi";

describe("jalankanAksi", () => {
  it("sukses → { ok: true, data }", async () => {
    expect(await jalankanAksi(async () => 42)).toEqual({ ok: true, data: 42 });
  });

  it("TransisiTidakSahError → pesan status", async () => {
    const r = await jalankanAksi(async () => {
      throw new TransisiTidakSahError("a" as never, "b" as never, "admin");
    });
    expect(r).toEqual({
      ok: false,
      pesan: "Aksi ini tidak dapat dilakukan pada status aduan saat ini.",
    });
  });

  it("AksesDitolakError dan AduanTidakDitemukanError → pesan wewenang", async () => {
    for (const e of [new AksesDitolakError(), new AduanTidakDitemukanError("x")]) {
      expect(
        await jalankanAksi(async () => {
          throw e;
        }),
      ).toEqual({ ok: false, pesan: "Aduan tidak ditemukan atau bukan wewenang Anda." });
    }
  });

  it("CatatanWajibError → pesan catatan", async () => {
    expect(
      await jalankanAksi(async () => {
        throw new CatatanWajibError();
      }),
    ).toEqual({ ok: false, pesan: "Catatan wajib diisi untuk aksi ini." });
  });

  it("error lain dilempar ulang", async () => {
    await expect(
      jalankanAksi(async () => {
        throw new Error("bug");
      }),
    ).rejects.toThrow("bug");
  });
});

describe("idSchema", () => {
  it("menerima uuid, menolak selain itu", () => {
    expect(idSchema.safeParse(crypto.randomUUID()).success).toBe(true);
    expect(idSchema.safeParse("abc").success).toBe(false);
  });
});
