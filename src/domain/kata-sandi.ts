/** Aturan kata sandi akun warga & dinas: 8–72 karakter, memuat huruf dan angka. */
export function validasiKataSandi(sandi: string, ulang?: string): { ok: true } | { ok: false; pesan: string } {
  if (sandi.length < 8) return { ok: false, pesan: "Kata sandi minimal 8 karakter." };
  if (sandi.length > 72) return { ok: false, pesan: "Kata sandi maksimal 72 karakter." };
  if (!/[A-Za-z]/.test(sandi) || !/\d/.test(sandi)) return { ok: false, pesan: "Kata sandi harus memuat huruf dan angka." };
  if (ulang !== undefined && ulang !== sandi) return { ok: false, pesan: "Konfirmasi kata sandi tidak sama." };
  return { ok: true };
}
