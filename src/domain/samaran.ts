// Penyamaran data pribadi warga untuk tampilan admin (DESIGN.md §4.6).

/** Samarkan nomor HP: 6281234565678 → 0812-••••-5678. */
export function samarkanHp(hp: string | null): string | null {
  if (!hp) return null;
  const lokal = hp.startsWith("62") ? `0${hp.slice(2)}` : hp;
  return `${lokal.slice(0, 4)}-••••-${lokal.slice(-4)}`;
}

/** Samarkan NIK: 16 digit → 3374••••••••0001. */
export function samarkanNik(nik: string | null): string | null {
  if (!nik) return null;
  return `${nik.slice(0, 4)}••••••••${nik.slice(-4)}`;
}

/** Samarkan email: budi.utomo@gmail.com → bu••••••@gmail.com. */
export function samarkanEmail(email: string | null): string | null {
  if (!email) return null;
  const [nama, domain] = email.split("@");
  if (!domain) return email;
  // Jumlah titik tetap agar panjang nama asli tidak terbaca.
  return `${nama.slice(0, 2)}••••••@${domain}`;
}
