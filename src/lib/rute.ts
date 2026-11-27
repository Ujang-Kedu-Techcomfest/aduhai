import { BERANDA_ROLE } from "./role";

/** Prefix area yang hanya untuk pengguna login (diambil dari beranda tiap role). */
const PREFIX_TERLINDUNGI = Object.values(BERANDA_ROLE);

/** Cek optimistis di proxy: apakah path ini area login? (Bukan cek role.) */
export function perluLogin(pathname: string): boolean {
  return PREFIX_TERLINDUNGI.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}
