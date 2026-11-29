import { describe, expect, it } from "vitest";
import { adalahKonflikKunci } from "@/server/konflik-kunci";

describe("adalahKonflikKunci", () => {
  it("mengenali deadlock dan kegagalan serialisasi, juga lewat cause", () => {
    expect(adalahKonflikKunci({ code: "40P01" })).toBe(true);
    expect(adalahKonflikKunci({ code: "40001" })).toBe(true);
    expect(adalahKonflikKunci(Object.assign(new Error("gagal"), { cause: { code: "40P01" } }))).toBe(true);
  });
  it("mengabaikan error lain", () => {
    expect(adalahKonflikKunci({ code: "23505" })).toBe(false);
    expect(adalahKonflikKunci(new Error("x"))).toBe(false);
    expect(adalahKonflikKunci(null)).toBe(false);
  });
});
