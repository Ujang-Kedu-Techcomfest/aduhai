import "server-only";
import { sql } from "drizzle-orm";
import sharp from "sharp";
import { db } from "@/db";
import { kodeAduanValid, nomorPendukung } from "@/domain/publik";
import { pathFotoSebelumAduan, syaratPendukungPublik } from "@/server/dal/bukti";
import { FotoTidakDapatDibacaError, unduhFoto } from "@/server/foto";

/*
 * Foto publik: foto mentah tidak pernah keluar dari bucket privat. Path dicari di server dari kode aduan
 * (bukan dari klien), foto diunduh, dibersihkan (putar sesuai EXIF, kecilkan, WebP, tanpa metadata), lalu disajikan.
 */

export const JENIS_FOTO_PUBLIK = ["sebelum", "sesudah"] as const;
/** `pendukung-N` = foto laporan pendukung ke-N (urutan sama dengan `DetailAduanPublik.pendukung`). */
export type JenisFotoPublik = (typeof JENIS_FOTO_PUBLIK)[number] | `pendukung-${number}`;

export const SISI_MAKS_PX = 1024;
/** Batas piksel masukan (anti dekompresi bom); foto laporan <= 2 MB, kamera 48 MP masih lolos. */
export const BATAS_PIKSEL_MASUKAN = 50_000_000;
const BATAS_BYTE_MASUKAN = 5 * 1024 * 1024;
const HEADER_CACHE = "public, max-age=300, s-maxage=300";

/** Respons 404 seragam: tidak membedakan kode tak ada, ditolak, tanpa foto, atau foto rusak. */
function tidakAda(): Response {
  return new Response(JSON.stringify({ pesan: "Foto tidak ditemukan." }), {
    status: 404,
    headers: { "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff" },
  });
}

export function jenisFotoPublikValid(j: unknown): j is JenisFotoPublik {
  if (j === "sebelum" || j === "sesudah") return true;
  return typeof j === "string" && j.startsWith("pendukung-") && nomorPendukung(j.slice("pendukung-".length)) !== null;
}

/** Putar sesuai EXIF, muat dalam 1024x1024 (tanpa memperbesar), WebP; metadata (EXIF/GPS/ICC) tidak ikut. */
export async function bersihkanFoto(data: Uint8Array): Promise<Buffer> {
  return sharp(data, { limitInputPixels: BATAS_PIKSEL_MASUKAN, failOn: "error" })
    .rotate()
    .resize({ width: SISI_MAKS_PX, height: SISI_MAKS_PX, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer();
}

/** Cari bucket dan path foto untuk aduan publik (bukan `ditolak`); `null` bila tidak ada. */
async function cariPath(kode: string, jenis: JenisFotoPublik): Promise<{ bucket: "laporan" | "bukti"; path: string } | null> {
  const [a] = await db.execute<{ id: string }>(sql`select id from aduan where kode = ${kode} and status <> 'ditolak'`);
  if (!a) return null;
  if (jenis === "sebelum") {
    const path = await pathFotoSebelumAduan(a.id, { kecualiDitolak: true });
    return path ? { bucket: "laporan", path } : null;
  }
  if (jenis !== "sesudah") {
    const n = nomorPendukung(jenis.slice("pendukung-".length));
    if (!n) return null;
    const [l] = await db.execute<{ foto_path: string | null }>(sql`
      select l.foto_path from laporan l where ${syaratPendukungPublik(sql`${a.id}`)}
      order by l.dibuat_pada, l.id limit 1 offset ${n - 1}`);
    return l?.foto_path ? { bucket: "laporan", path: l.foto_path } : null;
  }
  const [b] = await db.execute<{ foto_path: string }>(sql`
    select foto_path from bukti where aduan_id = ${a.id} and keputusan = 'lolos'
    order by diambil_pada desc, id desc limit 1`);
  return b ? { bucket: "bukti", path: b.foto_path } : null;
}

/**
 * Periksa URL MENTAH (tanpa decode) supaya satu foto hanya punya satu URL kanonis (anti cache busting lewat
 * penulisan ulang yang setara, mis. `%48` untuk `H`). Path harus byte-exact `urlFotoPublik(kode, jenis)`. Query harus
 * kosong atau hanya `nxtPkode=<kode>` / `nxtPjenis=<jenis>` (disisipkan Vercel; byte-exact, tiap kunci paling banyak
 * sekali, urutan bebas). Selain itu, termasuk `&` kosong, terlarang. `?` kosong sudah dibuang Next sebelum sampai sini (`NextURL`), jadi
 * tidak bisa dibedakan; dampaknya paling banyak satu varian tambahan di cache CDN (diterima).
 */
export function urlMentahFotoTerlarang(urlMentah: string, kode: string, jenis: string): boolean {
  const mulaiHost = urlMentah.indexOf("//");
  const awalPath = mulaiHost < 0 ? 0 : urlMentah.indexOf("/", mulaiHost + 2);
  if (awalPath < 0) return true;
  const sisa = urlMentah.slice(awalPath);
  const q = sisa.indexOf("?");
  const path = q < 0 ? sisa : sisa.slice(0, q);
  if (path !== `/api/foto-publik/${kode}/${jenis}`) return true;
  if (q < 0) return false;
  const query = sisa.slice(q + 1);
  if (query === "") return true;
  const dilihat = new Set<string>();
  for (const bagian of query.split("&")) {
    if (bagian !== `nxtPkode=${kode}` && bagian !== `nxtPjenis=${jenis}`) return true;
    if (dilihat.has(bagian)) return true;
    dilihat.add(bagian);
  }
  return false;
}

/**
 * Penyaji untuk route `GET`/`HEAD /api/foto-publik/[kode]/[jenis]`. Semua kegagalan data = 404 `no-store`.
 * Query string selain `nxtPkode`/`nxtPjenis` Vercel (`?x=1`) ditolak 404 sebelum menyentuh DB atau storage, supaya tidak bisa dipakai
 * melewati cache CDN. HEAD hanya memeriksa DB (foto terdaftar), tanpa unduh dan tanpa sharp.
 */
export async function sajikanFotoPublik(
  kode: unknown,
  jenis: unknown,
  opsi: { adaQuery?: boolean; hanyaKepala?: boolean } = {},
): Promise<Response> {
  if (opsi.adaQuery || !kodeAduanValid(kode) || !jenisFotoPublikValid(jenis)) return tidakAda();
  try {
    const lokasi = await cariPath(kode, jenis);
    if (!lokasi) return tidakAda();
    if (opsi.hanyaKepala) {
      return new Response(null, { status: 200, headers: { "content-type": "image/webp", "cache-control": HEADER_CACHE, "x-content-type-options": "nosniff" } });
    }
    const foto = await unduhFoto(lokasi.bucket, lokasi.path);
    if (foto.data.length > BATAS_BYTE_MASUKAN) return tidakAda();
    const webp = await bersihkanFoto(foto.data);
    return new Response(new Uint8Array(webp), {
      status: 200,
      headers: {
        "content-type": "image/webp",
        "cache-control": HEADER_CACHE,
        "content-length": String(webp.length),
        "x-content-type-options": "nosniff",
      },
    });
  } catch (e) {
    if (!(e instanceof FotoTidakDapatDibacaError)) {
      console.error(`[foto-publik] gagal menyajikan foto: ${e instanceof Error ? e.name : typeof e}`);
    }
    return tidakAda();
  }
}
