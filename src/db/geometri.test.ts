import { describe, expect, it } from "vitest";
import { parseTitikEwkb } from "./geometri";

function ewkb(le: boolean, srid: number | null, x: number, y: number): string {
  const b = Buffer.alloc(1 + 4 + (srid === null ? 0 : 4) + 16);
  const u32 = (v: number, o: number) => (le ? b.writeUInt32LE(v, o) : b.writeUInt32BE(v, o));
  const f64 = (v: number, o: number) => (le ? b.writeDoubleLE(v, o) : b.writeDoubleBE(v, o));
  b.writeUInt8(le ? 1 : 0, 0);
  u32((srid === null ? 1 : 1 | 0x20000000) >>> 0, 1);
  let o = 5;
  if (srid !== null) {
    u32(srid, o);
    o += 4;
  }
  f64(x, o);
  f64(y, o + 8);
  return b.toString("hex");
}

describe("parseTitikEwkb", () => {
  it("little-endian dengan SRID", () => {
    expect(parseTitikEwkb(ewkb(true, 4326, 110.42, -6.99))).toEqual({ x: 110.42, y: -6.99 });
  });
  it("little-endian tanpa SRID", () => {
    expect(parseTitikEwkb(ewkb(true, null, 110.42, -6.99))).toEqual({ x: 110.42, y: -6.99 });
  });
  it("big-endian dengan SRID", () => {
    expect(parseTitikEwkb(ewkb(false, 4326, 110.42, -6.99))).toEqual({ x: 110.42, y: -6.99 });
  });
  it("big-endian tanpa SRID", () => {
    expect(parseTitikEwkb(ewkb(false, null, 110.42, -6.99))).toEqual({ x: 110.42, y: -6.99 });
  });
});
