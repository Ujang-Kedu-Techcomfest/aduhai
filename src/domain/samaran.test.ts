import { describe, expect, it } from "vitest";
import { samarkanEmail, samarkanHp, samarkanNik } from "./samaran";

describe("samaran data pribadi", () => {
  it("HP 62… jadi format lokal tersamar", () => {
    expect(samarkanHp("6281234565678")).toBe("0812-••••-5678");
    expect(samarkanHp(null)).toBeNull();
  });
  it("NIK hanya 4 digit awal & akhir terlihat", () => {
    expect(samarkanNik("3374012345670001")).toBe("3374••••••••0001");
  });
  it("email menyisakan 2 huruf awal dan domain", () => {
    expect(samarkanEmail("budi.utomo@gmail.com")).toBe("bu••••••@gmail.com");
    expect(samarkanEmail("ab@x.id")).toBe("ab••••••@x.id");
    expect(samarkanEmail(null)).toBeNull();
  });
});
