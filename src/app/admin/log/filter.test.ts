import { describe, expect, it } from "vitest";
import { bacaFilter } from "./filter";

describe("bacaFilter periode", () => {
  it("dari/sampai valid dibaca, tidak valid diabaikan", () => {
    const f = bacaFilter({ dari: "2026-12-01", sampai: "2026-12-05" });
    expect(f.dari).toBe("2026-12-01");
    expect(f.sampai).toBe("2026-12-05");
    const g = bacaFilter({ dari: "2026-13-45", sampai: "bukan" });
    expect(g.dari).toBeUndefined();
    expect(g.sampai).toBeUndefined();
  });
  it("jenis baru dikenal", () => {
    expect(bacaFilter({ jenis: "akun" }).jenis).toBe("akun");
    expect(bacaFilter({ jenis: "pengaturan" }).jenis).toBe("pengaturan");
    expect(bacaFilter({ jenis: "x" }).jenis).toBeUndefined();
  });
});
