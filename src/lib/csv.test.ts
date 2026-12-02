import { describe, expect, it } from "vitest";
import { keCsv } from "./csv";

const isi = (s: string) => s.replace(/^﻿/, "");

describe("keCsv", () => {
  it("BOM di awal, CRLF antar baris dan di akhir", () => {
    const s = keCsv(["a", "b"], [["x", 1]]);
    expect(s.startsWith("﻿")).toBe(true);
    expect(isi(s)).toBe('"a","b"\r\n"x",1\r\n');
  });
  it("tanpa baris: hanya header", () => {
    expect(isi(keCsv(["a"], []))).toBe('"a"\r\n');
  });
  it("kutip digandakan; koma dan baris baru tetap dalam sel", () => {
    expect(isi(keCsv(["k"], [['a "b", c\r\nd']]))).toBe('"k"\r\n"a ""b"", c\r\nd"\r\n');
  });
  it("angka tetap angka (tanpa kutip, negatif tidak diberi awalan); null/undefined kosong", () => {
    expect(isi(keCsv(["n"], [[-5], [3.5], [0], [null], [undefined]]))).toBe('"n"\r\n-5\r\n3.5\r\n0\r\n\r\n\r\n');
  });
  it("angka tak hingga atau NaN menjadi kosong", () => {
    expect(isi(keCsv(["n"], [[Number.NaN], [Infinity]]))).toBe('"n"\r\n\r\n\r\n');
  });
  it.each([
    "=1+1", "+1", "-1", "@SUM(A1)", "\tx", "\rx", " =1", "\t=1", "\r\n=1", "  \t@x", "＝1", "＋1", "－1", "＠x", " =1", "　=1", "​=1",
  ])("sel teks berbahaya %j diberi awalan '", (v) => {
    const sel = isi(keCsv(["k"], [[v]])).split("\r\n")[1];
    expect(sel.startsWith(`"'`)).toBe(true);
  });
  it("teks aman tidak diberi awalan", () => {
    expect(isi(keCsv(["k"], [["Jl. Mawar - 5", "a=b", "1-2"]]))).toBe('"k"\r\n"Jl. Mawar - 5","a=b","1-2"\r\n');
  });
  it("header juga dinetralkan", () => {
    expect(isi(keCsv(["=x"], []))).toBe(`"'=x"\r\n`);
  });
  it("Date ditulis ISO", () => {
    expect(isi(keCsv(["d"], [[new Date("2031-01-01T00:00:00Z")]]))).toBe('"d"\r\n"2031-01-01T00:00:00.000Z"\r\n');
  });
});
