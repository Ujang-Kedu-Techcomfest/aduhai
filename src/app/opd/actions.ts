"use server";

import { revalidateTag } from "next/cache";
import type { ZodType } from "zod";
import { requireRole } from "@/server/auth";
import { type HasilAksi, jalankanAksi } from "@/server/aksi";
import { gantiPetugas, kembalikanDisposisi, terimaDanTugaskan } from "@/server/dal/opd-tugas";
import { skemaGantiPetugas, skemaKembalikan, skemaTerimaTugaskan } from "@/server/skema-aksi";

type HasilDal = { ok: true } | { ok: false; pesan: string };

async function jalankan<T>(
  skema: ZodType<T>,
  input: unknown,
  fn: (sesi: Awaited<ReturnType<typeof requireRole>>, v: T) => Promise<HasilDal>,
): Promise<HasilAksi> {
  const sesi = await requireRole("operator");
  const p = skema.safeParse(input);
  if (!p.success) return { ok: false, pesan: p.error.issues[0].message };
  const h = await jalankanAksi(() => fn(sesi, p.data));
  if (!h.ok) return h;
  if (!h.data.ok) return h.data;
  revalidateTag("aduan-publik", "max");
  return { ok: true };
}

export async function terimaTugaskan(input: { aduanId: string; petugasId: string }): Promise<HasilAksi> {
  return jalankan(skemaTerimaTugaskan, input, (s, v) => terimaDanTugaskan(s, v.aduanId, v.petugasId));
}

export async function kembalikan(input: {
  aduanId: string;
  alasan: string;
  saranOpdId?: string;
}): Promise<HasilAksi> {
  return jalankan(skemaKembalikan, input, (s, v) =>
    kembalikanDisposisi(s, v.aduanId, { alasan: v.alasan, saranOpdId: v.saranOpdId }),
  );
}

export async function gantiPetugasAksi(input: { aduanId: string; petugasId: string }): Promise<HasilAksi> {
  return jalankan(skemaGantiPetugas, input, (s, v) => gantiPetugas(s, v.aduanId, v.petugasId));
}
