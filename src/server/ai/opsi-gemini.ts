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
