"use client";

import type { AmbangTingkat } from "@/domain/prioritas";
import { aturAmbangAktif } from "@/domain/prioritas-klien";

/** Menyalin ambang prioritas dari server ke bundel klien sebelum halaman dirender. */
export function SinkronAmbang({ ambang }: { ambang: AmbangTingkat }) {
  aturAmbangAktif(ambang);
  return null;
}
