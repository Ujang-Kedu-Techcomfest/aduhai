import { customType } from "drizzle-orm/pg-core";

// drizzle `geometry()` selalu menghasilkan `geometry(point)` tanpa SRID dan tidak
// mendukung multipolygon, jadi tipe kolom ditulis sendiri di sini.

export type Titik = { x: number; y: number };

/** Parse EWKB hex (little/big endian, SRID opsional) untuk satu titik. */
export function parseTitikEwkb(hex: string): Titik {
  const buf = Buffer.from(hex, "hex");
  const le = buf.readUInt8(0) === 1;
  const tipe = le ? buf.readUInt32LE(1) : buf.readUInt32BE(1);
  let offset = 5;
  if (tipe & 0x20000000) offset += 4; // flag SRID
  const baca = (o: number) => (le ? buf.readDoubleLE(o) : buf.readDoubleBE(o));
  return { x: baca(offset), y: baca(offset + 8) };
}

/** `geometry(point, 4326)`; x = longitude, y = latitude. */
export const titik4326 = customType<{ data: Titik; driverData: string }>({
  dataType: () => "geometry(point, 4326)",
  toDriver: (v) => `SRID=4326;POINT(${v.x} ${v.y})`,
  fromDriver: (v) => parseTitikEwkb(v),
});

/** `geometry(multipolygon, 4326)`; nilai dibaca/ditulis sebagai teks EWKT/EWKB apa adanya. */
export const multipolygon4326 = customType<{ data: string; driverData: string }>({
  dataType: () => "geometry(multipolygon, 4326)",
});
