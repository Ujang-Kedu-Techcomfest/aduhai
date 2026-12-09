import type { Role } from "@/lib/role";

export type GalatMasuk = "google" | "google-dinas" | "nonaktif";

export const PESAN_GALAT_MASUK: Record<GalatMasuk, string> = {
  google: "Masuk dengan Google gagal atau dibatalkan. Coba lagi.",
  "google-dinas": "Akun dinas masuk dengan email dan kata sandi, bukan Google.",
  nonaktif: "Akun tidak aktif. Hubungi admin.",
};

/** Membaca parameter query `galat` menjadi kode galat yang dikenal, atau null. */
export function bacaGalatMasuk(v: string | string[] | undefined): GalatMasuk | null {
  const nilai = Array.isArray(v) ? (v.length === 1 ? v[0] : undefined) : v;
  return nilai !== undefined && Object.hasOwn(PESAN_GALAT_MASUK, nilai) ? (nilai as GalatMasuk) : null;
}

export type TujuanOAuth = { jenis: "beranda" } | { jenis: "lengkapi" } | { jenis: "keluar"; galat: GalatMasuk };

/** Menentukan arah setelah OAuth Google selesai berdasarkan profil (bila ada). */
export function tujuanSetelahOAuth(profil: { role: Role; aktif: boolean } | undefined): TujuanOAuth {
  if (!profil) return { jenis: "lengkapi" };
  if (profil.role !== "warga") return { jenis: "keluar", galat: "google-dinas" };
  if (!profil.aktif) return { jenis: "keluar", galat: "nonaktif" };
  return { jenis: "beranda" };
}

/** User yang masuk lewat Google (punya identitas provider `google`), bukan hanya email + kata sandi. */
export function punyaIdentitasGoogle(user: { identities?: { provider: string }[] | null }): boolean {
  return user.identities?.some((i) => i.provider === "google") ?? false;
}

const HOST_SAH = /^[a-z0-9.-]+(:\d{1,5})?$/;

type HeaderHost = { host: string | null; forwardedHost: string | null; forwardedProto: string | null; siteUrl?: string };

/** Origin tepercaya (skema + host) dari header permintaan; jatuh ke siteUrl bila host tidak sah. */
export function originSah(h: HeaderHost): string {
  for (const calon of [h.forwardedHost, h.host]) {
    const host = calon?.trim().toLowerCase();
    if (!host || !HOST_SAH.test(host)) continue;
    const nama = host.split(":")[0];
    const lokal = nama === "localhost" || nama === "127.0.0.1";
    const proto = lokal ? "http" : h.forwardedProto === "http" ? "http" : "https";
    return `${proto}://${host}`;
  }
  if (h.siteUrl) {
    try {
      return new URL(h.siteUrl).origin;
    } catch {
      /* jatuh ke galat di bawah */
    }
  }
  throw new Error("Host tidak sah");
}

export function bangunRedirectGoogle(h: HeaderHost): string {
  return originSah(h) + "/auth/callback";
}
