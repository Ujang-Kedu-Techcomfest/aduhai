import { describe, expect, it } from "vitest";
import { rapikanJenisPetugas } from "./jenis-label";

describe("rapikanJenisPetugas", () => {
  it("memetakan slug AI yang dikenal ke istilah rapi bahasa Indonesia", () => {
    expect(rapikanJenisPetugas("jalan_berlubang")).toBe("Jalan berlubang");
    expect(rapikanJenisPetugas("amblas")).toBe("Jalan amblas");
    expect(rapikanJenisPetugas("saluran_tersumbat")).toBe("Saluran tersumbat");
    expect(rapikanJenisPetugas("ubin_rusak")).toBe("Trotoar rusak");
  });

  it("merapikan underscore untuk slug bebas dan mengembalikan null untuk kosong/lainnya", () => {
    expect(rapikanJenisPetugas("pagar_jembatan_patah")).toBe("Pagar jembatan patah");
    expect(rapikanJenisPetugas("lainnya")).toBeNull();
    expect(rapikanJenisPetugas("  ")).toBeNull();
    expect(rapikanJenisPetugas(null)).toBeNull();
  });
});
