export type SelCsv = string | number | Date | null | undefined;

// Spasi, kontrol, dan karakter tak terlihat di depan sel yang tetap dianggap spreadsheet sebagai awal rumus.
const AWAL_RUMUS = /^[\s\x00-\x1f\x7f\u{a0}\u{180e}\u{200b}-\u{200f}\u{2028}\u{2029}\u{202f}\u{205f}\u{2060}\u{3000}\u{feff}]*[=+\-@\t\r\u{ff1d}\u{ff0b}\u{ff0d}\u{ff20}]/u;

function selTeks(s: string): string {
  const aman = AWAL_RUMUS.test(s) ? `'${s}` : s;
  return `"${aman.replace(/"/g, '""')}"`;
}

function sel(v: SelCsv): string {
  if (v === null || v === undefined) return "";
  // Angka buatan sistem tetap angka (negatif tidak diberi awalan); hanya teks yang dinetralkan.
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "";
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? "" : selTeks(v.toISOString());
  return selTeks(v);
}

/**
 * CSV untuk spreadsheet: BOM UTF-8, pemisah baris CRLF, teks selalu dikutip (kutip digandakan), angka apa adanya.
 * Teks yang diawali `= + - @`, tab, CR (juga setelah spasi/kontrol di depan, dan varian lebar penuh) diberi awalan `'`
 * supaya tidak dieksekusi sebagai rumus.
 */
export function keCsv(kolom: readonly string[], baris: readonly (readonly SelCsv[])[]): string {
  const semua = [kolom.map(selTeks), ...baris.map((b) => b.map(sel))];
  return `﻿${semua.map((b) => b.join(",")).join("\r\n")}\r\n`;
}
