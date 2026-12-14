import "server-only";
import { z } from "zod";
import { GoogleGenAI } from "@google/genai";
import { serverEnv } from "@/lib/env";
import { adalahWaktuHabis, daftarCadangan, opsiThinking, panggilDenganCadangan } from "@/server/ai/opsi-gemini";
import type { AlasanTidakTersedia } from "@/server/ai/analisis-laporan";
import type { FotoValid } from "@/server/foto";

export const JENIS_INDIKASI = ["tidak_ada", "foto_layar", "tangkapan_layar", "editan", "buatan_ai"] as const;

export const hasilBuktiSchema = z
  .object({
    perbaikanTerlihat: z.boolean(),
    keyakinan: z.number().min(0).max(1),
    indikasiEditan: z.boolean(),
    jenisIndikasi: z.enum(JENIS_INDIKASI),
    catatan: z.string().min(1).max(200),
  })
  .refine((h) => (h.jenisIndikasi === "tidak_ada") === !h.indikasiEditan, {
    message: "jenisIndikasi tidak konsisten dengan indikasiEditan",
  });

export type HasilBukti = z.infer<typeof hasilBuktiSchema>;

export type HasilBandingBukti =
  | { status: "ok"; hasil: HasilBukti }
  | { status: "tidak_tersedia"; alasan: AlasanTidakTersedia };

export type GenerateBuktiFn = (args: {
  model: string;
  /** Foto berurutan; `label` dikirim sebagai teks tepat sebelum fotonya. */
  bagian: Array<{ label: string; foto: FotoValid }>;
  prompt: string;
  jsonSchema: unknown;
}) => Promise<string>;

export const PROMPT_BUKTI = `Kamu membantu memeriksa bukti perbaikan kerusakan fasilitas umum di Indonesia. Kamu menerima "FOTO SEBELUM" (dari warga, memperlihatkan kerusakan) dan "FOTO SESUDAH" (bukti dari petugas lapangan setelah bekerja).

Aturan:
- perbaikanTerlihat = true hanya bila kerusakan spesifik di FOTO SEBELUM tampak sudah diperbaiki di lokasi yang sama pada FOTO SESUDAH. Perbaikan di titik lain, atau kerusakan yang masih ada, adalah false. Bila ragu, pilih false.
- Perbedaan sudut, jarak, atau pencahayaan saja bukan tanda editan dan bukan bukti perbaikan.
- keyakinan: bilangan 0 sampai 1, seberapa yakin kamu pada nilai perbaikanTerlihat.
- Bila FOTO SEBELUM dan FOTO SESUDAH jelas memperlihatkan tempat yang berbeda atau objek yang berbeda, set perbaikanTerlihat = false dengan keyakinan paling tinggi 0.3 dan jelaskan di catatan.
- indikasiEditan = true bila FOTO SESUDAH tampak memotret layar, tangkapan layar, hasil editan (dimanipulasi atau ditempel), atau gambar buatan AI. Jika tidak ada tanda-tanda itu, false.
- Ciri foto_layar (memotret layar): pola moiré atau kisi piksel, bingkai (bezel) monitor, laptop, atau HP, elemen antarmuka browser atau aplikasi, silau atau pantulan pada kaca, cahaya latar yang seragam, papan ketik atau kursor terlihat.
- Ciri tangkapan_layar: tampilan antarmuka atau bilah status tanpa perspektif dunia nyata.
- jenisIndikasi harus konsisten: "tidak_ada" bila dan hanya bila indikasiEditan = false; selain itu pilih salah satu dari foto_layar, tangkapan_layar, editan, buatan_ai.
- catatan: satu atau dua kalimat singkat bahasa Indonesia (1 sampai 200 karakter). Jangan menyebut identitas atau ciri pribadi orang.`;

function bangunJsonSchema(): unknown {
  const schema = z.toJSONSchema(hasilBuktiSchema) as Record<string, unknown>;
  delete schema.$schema;
  return schema;
}

// Per percobaan model; lihat `panggilDenganCadangan` untuk total tunggu (~15 dtk + satu percobaan).
const WAKTU_HABIS_MS = 10_000;

function buatGenerateBawaan(apiKey: string): GenerateBuktiFn {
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

function tidakTersedia(alasan: AlasanTidakTersedia, detail?: string): HasilBandingBukti {
  console.warn(`[bandingkanBukti] tidak tersedia: ${alasan}${detail ? ` (${detail})` : ""}`);
  return { status: "tidak_tersedia", alasan };
}

/**
 * Bandingkan foto sebelum (warga) dengan foto sesudah (bukti petugas) dalam satu panggilan Gemini.
 * Tidak pernah melempar.
 */
export async function bandingkanBukti(
  sebelum: FotoValid,
  sesudah: FotoValid,
  deps: { generate?: GenerateBuktiFn; model?: string; modelCadangan?: string; apiKey?: string } = {},
): Promise<HasilBandingBukti> {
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
            { label: "FOTO SEBELUM", foto: sebelum },
            { label: "FOTO SESUDAH", foto: sesudah },
          ],
          prompt: PROMPT_BUKTI,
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
  const parsed = hasilBuktiSchema.safeParse(mentah);
  if (!parsed.success) return tidakTersedia("format", "skema tidak cocok");
  return { status: "ok", hasil: parsed.data };
}
