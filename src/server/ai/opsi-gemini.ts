import { ThinkingLevel } from "@google/genai";

/**
 * Model Gemini 3 berpikir panjang secara bawaan; untuk klasifikasi foto pendek cukup LOW agar respons
 * cepat. Model lain (mis. 2.5) tidak diberi `thinkingLevel` karena belum tentu mendukungnya.
 */
export function opsiThinking(model: string): { thinkingConfig?: { thinkingLevel: ThinkingLevel } } {
  return model.startsWith("gemini-3") ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {};
}

const NAMA_BATAL = new Set(["TimeoutError", "AbortError"]);

function namaError(e: unknown): string | undefined {
  return typeof e === "object" && e !== null && "name" in e && typeof e.name === "string" ? e.name : undefined;
}

/** Error dari `AbortSignal.timeout`/abort manual, termasuk yang dibungkus SDK lewat `cause`. */
export function adalahWaktuHabis(e: unknown): boolean {
  if (NAMA_BATAL.has(namaError(e) ?? "")) return true;
  const cause = typeof e === "object" && e !== null && "cause" in e ? e.cause : undefined;
  return NAMA_BATAL.has(namaError(cause) ?? "");
}

const STATUS_SIBUK = new Set([429, 500, 503, 504]);
const PESAN_SIBUK = ["UNAVAILABLE", "RESOURCE_EXHAUSTED", "DEADLINE_EXCEEDED", "high demand"];

/**
 * Galat yang layak dicoba ulang dengan model lain: model sedang sibuk (503 UNAVAILABLE), kuota model
 * habis (429), galat sementara di server Google (500/504), atau batas waktu habis. Galat lain (400,
 * kunci salah, bug) tidak akan beres dengan model lain sehingga langsung diteruskan.
 */
export function perluCadangan(e: unknown): boolean {
  if (adalahWaktuHabis(e)) return true;
  const status = typeof e === "object" && e !== null && "status" in e ? e.status : undefined;
  if (typeof status === "number" && STATUS_SIBUK.has(status)) return true;
  const pesan = e instanceof Error ? e.message : typeof e === "string" ? e : "";
  return PESAN_SIBUK.some((p) => pesan.includes(p));
}

/** Daftar model cadangan dari env (dipisah koma), tanpa entri kosong, duplikat, atau model utama. */
export function daftarCadangan(env: string | undefined, utama: string): string[] {
  const hasil: string[] = [];
  for (const m of (env ?? "").split(",").map((x) => x.trim())) {
    if (m && m !== utama && !hasil.includes(m)) hasil.push(m);
  }
  return hasil;
}

/** Tidak memulai percobaan model baru setelah ini, agar total tunggu ~15 dtk + satu batas waktu percobaan. */
const BATAS_MULAI_CADANGAN_MS = 15_000;

/**
 * Jalankan `panggil(utama)`; bila gagal karena model sibuk/lambat (`perluCadangan`), coba model `cadangan`
 * berikutnya satu per satu. Percobaan baru tidak dimulai setelah `batasMulaiMs` sejak awal. Galat yang
 * bukan karena sibuk, atau galat terakhir bila semua gagal, dilempar ke pemanggil.
 */
export async function panggilDenganCadangan<T>(
  utama: string,
  cadangan: string[],
  panggil: (model: string) => Promise<T>,
  opsi: { batasMulaiMs?: number; sekarang?: () => number } = {},
): Promise<T> {
  const sekarang = opsi.sekarang ?? Date.now;
  const batas = opsi.batasMulaiMs ?? BATAS_MULAI_CADANGAN_MS;
  const mulai = sekarang();
  const urutan = [utama, ...cadangan];
  for (let i = 0; ; i++) {
    try {
      return await panggil(urutan[i]);
    } catch (e) {
      const berikut = urutan[i + 1];
      if (!berikut || !perluCadangan(e) || sekarang() - mulai >= batas) throw e;
      console.warn(`[gemini] ${urutan[i]} sibuk/lambat, pindah ke ${berikut}`);
    }
  }
}
