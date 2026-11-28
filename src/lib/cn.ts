/** Gabungkan class CSS secara ringkas tanpa dependensi eksternal. */
export function cn(...inputs: Array<string | false | null | undefined>): string {
  return inputs.filter(Boolean).join(" ");
}
