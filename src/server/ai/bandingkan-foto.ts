import "server-only";
import { z } from "zod";
import { GoogleGenAI } from "@google/genai";
import { serverEnv } from "@/lib/env";
import { adalahWaktuHabis, daftarCadangan, opsiThinking, panggilDenganCadangan } from "@/server/ai/opsi-gemini";
import type { AlasanTidakTersedia } from "@/server/ai/analisis-laporan";
import type { FotoValid } from "@/server/foto";

export const hasilBandingSchema = z.object({
  hasil: z.array(
    z.object({
      aduanId: z.string().min(1),
      sama: z.boolean(),
      keyakinan: z.number().min(0).max(1),
      alasan: z.string().max(200),
    }),
  ),
});

export type HasilBanding = z.infer<typeof hasilBandingSchema>["hasil"];

export type HasilBandingFoto =
  | { status: "ok"; hasil: HasilBanding }
  | { status: "tidak_tersedia"; alasan: AlasanTidakTersedia };

export type GenerateBandingFn = (args: {
  model: string;
  /** Foto berurutan; `label` dikirim sebagai teks tepat sebelum fotonya. */
  bagian: Array<{ label: string; foto: FotoValid }>;
  prompt: string;
  jsonSchema: unknown;
}) => Promise<string>;

export const PROMPT_BANDING = `Kamu membantu mendeteksi laporan ganda kerusakan fasilitas umum di Indonesia. Kamu menerima satu "FOTO BARU" dari warga dan beberapa "KANDIDAT" (foto laporan yang sudah ada di dekat lokasi yang sama). Untuk setiap kandidat, nilai apakah FOTO BARU dan foto kandidat itu memperlihatkan kerusakan yang sama di lokasi yang sama.

Aturan:
- sama = true hanya bila kerusakan yang sama di lokasi yang sama (objek, bentuk kerusakan, dan sekitarnya cocok). Kerusakan sejenis di titik berbeda adalah sama = false.
- Bila ragu, pilih sama = false dengan keyakinan rendah.
- keyakinan: bilangan 0 sampai 1, seberapa yakin kamu pada nilai sama.
- alasan: satu kalimat singkat bahasa Indonesia (maksimal 200 karakter). Jangan menyebut identitas atau ciri pribadi orang.
- aduanId: salin persis dari label kandidat. Keluarkan tepat satu hasil per kandidat, tanpa tambahan.`;

function bangunJsonSchema(): unknown {
  const schema = z.toJSONSchema(hasilBandingSchema) as Record<string, unknown>;
  delete schema.$schema;
  return schema;
}

// Per percobaan model; lihat `panggilDenganCadangan` untuk total tunggu (~15 dtk + satu percobaan).
const WAKTU_HABIS_MS = 10_000;

function buatGenerateBawaan(apiKey: string): GenerateBandingFn {
  return async ({ model, bagian, prompt, jsonSchema }) => {
    const ai = new GoogleGenAI({ apiKey });
    const parts = bagian.flatMap(({ label, foto }) => [
      { text: `${label}:` },
      { inlineData: { mimeType: foto.mimeType, data: Buffer.from(foto.data).toString("base64") } },
    ]);
    const response = await ai.models.generateContent({
      model,
      contents: [{ role: "user", parts: [...parts, { text: prompt }] }],
      config: {
        responseMimeType: "application/json",
        responseJsonSchema: jsonSchema,
        ...opsiThinking(model),
        // Timeout -> `waktu_habis` (tidak_tersedia), bukan `error`.
        abortSignal: AbortSignal.timeout(WAKTU_HABIS_MS),
      },
    });
    return response.text ?? "";
  };
}

function adalahKuota(e: unknown): boolean {
  if (typeof e === "object" && e !== null && "status" in e && (e as { status: unknown }).status === 429) {
    return true;
  }
  const pesan = e instanceof Error ? e.message : typeof e === "string" ? e : "";
  return pesan.includes("RESOURCE_EXHAUSTED");
}

function tidakTersedia(alasan: AlasanTidakTersedia, detail?: string): HasilBandingFoto {
  console.warn(`[bandingkanFotoLaporan] tidak tersedia: ${alasan}${detail ? ` (${detail})` : ""}`);
  return { status: "tidak_tersedia", alasan };
}

/**
 * Bandingkan foto baru dengan foto kandidat aduan dalam satu panggilan Gemini. Tidak pernah
 * melempar. Tanpa kandidat: `ok` kosong tanpa memanggil AI. Hasil harus tepat satu per kandidat.
 */
export async function bandingkanFotoLaporan(
  fotoBaru: FotoValid,
  kandidat: Array<{ aduanId: string; foto: FotoValid }>,
  deps: { generate?: GenerateBandingFn; model?: string; modelCadangan?: string; apiKey?: string } = {},
): Promise<HasilBandingFoto> {
  if (kandidat.length === 0) return { status: "ok", hasil: [] };
  let generate = deps.generate;
  if (!generate || "apiKey" in deps) {
    const kunci = ("apiKey" in deps ? deps.apiKey : serverEnv.GEMINI_API_KEY)?.trim();
    if (!kunci) return tidakTersedia("tanpa_kunci");
    generate ??= buatGenerateBawaan(kunci);
  }

  let teks: string;
  try {
    const gen = generate;
    const utama = deps.model ?? serverEnv.GEMINI_MODEL;
    teks = await panggilDenganCadangan(
      utama,
      daftarCadangan(deps.modelCadangan ?? serverEnv.GEMINI_MODEL_CADANGAN, utama),
      (model) =>
        gen({
          model,
          bagian: [
            { label: "FOTO BARU", foto: fotoBaru },
            ...kandidat.map((k, i) => ({ label: `KANDIDAT ${i + 1} (aduanId: ${k.aduanId})`, foto: k.foto })),
          ],
          prompt: PROMPT_BANDING,
          jsonSchema: bangunJsonSchema(),
        }),
    );
  } catch (e) {
    if (adalahKuota(e)) return tidakTersedia("kuota");
    if (adalahWaktuHabis(e)) return tidakTersedia("waktu_habis");
    return tidakTersedia("error", e instanceof Error ? e.name : typeof e);
  }

  let mentah: unknown;
  try {
    mentah = JSON.parse(teks);
  } catch {
    return tidakTersedia("format", "bukan JSON");
  }
  const parsed = hasilBandingSchema.safeParse(mentah);
  if (!parsed.success) return tidakTersedia("format", "skema tidak cocok");
  const hasil = parsed.data.hasil;
  const id = new Set(kandidat.map((k) => k.aduanId));
  if (hasil.length !== kandidat.length || new Set(hasil.map((h) => h.aduanId)).size !== id.size || !hasil.every((h) => id.has(h.aduanId))) {
    return tidakTersedia("format", "jumlah atau id hasil tidak cocok");
  }
  return { status: "ok", hasil };
}
