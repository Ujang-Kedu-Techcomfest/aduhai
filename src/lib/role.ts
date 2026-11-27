export type Role = "warga" | "admin" | "operator" | "petugas";

/** Halaman beranda tiap role. */
export const BERANDA_ROLE: Record<Role, string> = {
  warga: "/warga",
  admin: "/admin",
  operator: "/opd",
  petugas: "/petugas",
};
