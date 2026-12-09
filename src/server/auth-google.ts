import "server-only";
import type { Role } from "@/lib/role";
import { BERANDA_ROLE } from "@/lib/role";
import { tujuanSetelahOAuth } from "@/domain/oauth";

export type DepsCallbackGoogle = {
  /** Menukar kode OAuth menjadi sesi; mengembalikan id user, atau null bila gagal. */
  tukarKode(code: string): Promise<string | null>;
  bacaProfil(id: string): Promise<{ role: Role; aktif: boolean } | undefined>;
  keluar(): Promise<void>;
};

const GAGAL = "/masuk?galat=google";

/** Inti callback OAuth Google: mengembalikan path tujuan setelah kode ditukar. */
export async function prosesCallbackGoogle(code: string | null, deps: DepsCallbackGoogle): Promise<string> {
  if (!code) return GAGAL;
  let userId: string | null;
  try {
    userId = await deps.tukarKode(code);
  } catch {
    return GAGAL;
  }
  if (!userId) return GAGAL;

  let profil: Awaited<ReturnType<DepsCallbackGoogle["bacaProfil"]>>;
  try {
    profil = await deps.bacaProfil(userId);
  } catch {
    // Sesi sudah terbentuk tapi profil tak terbaca: buang sesi agar tidak menggantung.
    await deps.keluar().catch(() => {});
    return GAGAL;
  }

  const tujuan = tujuanSetelahOAuth(profil);
  switch (tujuan.jenis) {
    case "beranda":
      return BERANDA_ROLE.warga;
    case "lengkapi":
      return "/daftar?mode=google";
    case "keluar":
      await deps.keluar();
      return `/masuk?galat=${tujuan.galat}`;
  }
}
