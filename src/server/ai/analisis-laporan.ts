import "server-only";
import { z } from "zod";
import { GoogleGenAI } from "@google/genai";
import { KODE_KATEGORI } from "@/domain/kategori";
import { serverEnv } from "@/lib/env";
import { adalahWaktuHabis, daftarCadangan, opsiThinking, panggilDenganCadangan } from "@/server/ai/opsi-gemini";
import type { FotoValid } from "@/server/foto";

export const hasilAiSchema = z.object({
  relevan: z.boolean(),
  alasanTolak: z.string().nullable(),
  kategoriKode: z.enum(KODE_KATEGORI),
  jenisKerusakan: z.string().min(1).max(60),
  keparahan: z.literal([1, 2, 3, 4, 5]),
  deskripsi: z.string().min(1).max(500),
});

export type HasilAi = z.infer<typeof hasilAiSchema>;

/** Alasan bila AI menilai foto tidak relevan tanpa menulis alasan. */
export const ALASAN_TOLAK_BAWAAN = "Foto tidak menunjukkan kerusakan fasilitas umum.";

export type GenerateFn = (args: {
  model: string;
  foto: FotoValid;
  prompt: string;
  jsonSchema: unknown;
}) => Promise<string>;

/** `waktu_habis`: Gemini tidak menjawab dalam batas waktu (timeout/abort); bukan kesalahan foto. */
export type AlasanTidakTersedia = "tanpa_kunci" | "kuota" | "waktu_habis" | "error" | "format";

export type HasilAnalisis =
  | { status: "ok"; hasil: HasilAi }
  | { status: "tidak_tersedia"; alasan: AlasanTidakTersedia };

export const PROMPT_ANALISIS = `Kamu adalah pemeriksa laporan kerusakan fasilitas umum di Indonesia. Warga mengirim satu foto; nilai foto itu dan isi semua field JSON sesuai skema.

Aturan:
- relevan: true hanya jika foto memperlihatkan kerusakan atau masalah pada fasilitas umum (jalan, jembatan, drainase, trotoar, lampu penerangan, rambu dan marka, pohon atau taman, halte, taman bermain).
- Isi relevan = false jika foto berupa selfie atau wajah orang sebagai objek utama, foto buram atau gelap sampai kerusakan tidak terlihat, foto layar atau tangkapan layar, atau bukan fasilitas umum.
- alasanTolak: jika relevan = false, tulis satu kalimat singkat dalam bahasa Indonesia yang ditujukan kepada warga tentang alasannya. Jika relevan = true, isi null.
- kategoriKode: pilih satu kode kategori yang paling sesuai. Jika relevan = false, tetap pilih yang paling mendekati.
- jenisKerusakan: frasa singkat (maksimal 60 karakter), misalnya "Lubang di badan jalan".
- keparahan: bilangan bulat 1 sampai 5. 1 = kosmetik atau gangguan kecil, 5 = membahayakan keselamatan.
- deskripsi: 1 sampai 2 kalimat faktual tentang apa yang terlihat (maksimal 500 karakter). Jangan menyebut identitas atau ciri pribadi orang.
- Tulis semua teks dalam bahasa Indonesia.`;

/** Tambahkan daftar jenis kerusakan resmi ke prompt agar AI memilih, bukan mengarang frasa. */
export function promptDenganDaftarJenis(daftar?: Record<string, string[]>): string {
  const baris = Object.entries(daftar ?? {}).filter(([, j]) => j.length);
  if (!baris.length) return PROMPT_ANALISIS;
  return `${PROMPT_ANALISIS}
- jenisKerusakan WAJIB disalin persis dari salah satu pilihan untuk kategori yang kamu pilih:
${baris.map(([k, j]) => `  - ${k}: ${j.join("; ")}`).join("\n")}`;
}

// Gemini tidak membutuhkan "$schema"; buang agar subset skema yang dikirim tetap bersih.
function bangunJsonSchema(): unknown {
  const schema = z.toJSONSchema(hasilAiSchema) as Record<string, unknown>;
  delete schema.$schema;
  return schema;
}

// Per percobaan model; lihat `panggilDenganCadangan` untuk total tunggu (~15 dtk + satu percobaan).
const WAKTU_HABIS_MS = 10_000;

function buatGenerateBawaan(apiKey: string): GenerateFn {
  return async ({ model, foto, prompt, jsonSchema }) => {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model,
      contents: [
        {
          role: "user",
          parts: [
            { inlineData: { mimeType: foto.mimeType, data: Buffer.from(foto.data).toString("base64") } },
            { text: prompt },
          ],
        },
      ],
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

function tidakTersedia(alasan: AlasanTidakTersedia, detail?: string): HasilAnalisis {
  console.warn(`[analisisFotoLaporan] tidak tersedia: ${alasan}${detail ? ` (${detail})` : ""}`);
  return { status: "tidak_tersedia", alasan };
}

/**
 * Analisis foto laporan dengan Gemini. Tidak pernah melempar: kegagalan dikembalikan
 * sebagai `tidak_tersedia`. `deps.apiKey` hanya untuk test; bila `generate` disuntikkan
 * tanpa `apiKey`, pemeriksaan kunci dilewati.
 */
export async function analisisFotoLaporan(
  foto: FotoValid,
  deps: {
    generate?: GenerateFn;
    model?: string;
    modelCadangan?: string;
    apiKey?: string;
    /** Jenis kerusakan resmi per kode kategori (Pengaturan admin); AI wajib memilih salah satunya. */
    daftarJenis?: Record<string, string[]>;
  } = {},
): Promise<HasilAnalisis> {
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
          foto,
          prompt: promptDenganDaftarJenis(deps.daftarJenis),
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
  const parsed = hasilAiSchema.safeParse(mentah);
  if (!parsed.success) return tidakTersedia("format", "skema tidak cocok");
  return { status: "ok", hasil: parsed.data };
}
