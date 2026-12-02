"use client";

import { aturAmbangAktif, type AmbangTingkat } from "@/domain/prioritas";

/** Menyalin ambang prioritas dari server ke bundel klien sebelum halaman dirender. */
export function SinkronAmbang({ ambang }: { ambang: AmbangTingkat }) {
  aturAmbangAktif(ambang);
  return null;
}
