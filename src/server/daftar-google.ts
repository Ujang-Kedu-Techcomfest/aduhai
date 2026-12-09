import "server-only";

import { validasiDataWarga, type InputDataWarga } from "@/domain/data-warga";
import { bacaProfil, buatProfilWarga, cariKecamatanId, cekDataWargaTerpakai } from "@/server/dal/profil";
import { PESAN_TERPAKAI, type HasilDaftar } from "@/server/lapor/daftar";

const PESAN_GAGAL = "Pendaftaran gagal. Coba lagi.";

/**
 * Lengkapi profil warga untuk user yang sudah masuk lewat Google (user auth sudah ada).
 * Email selalu diambil dari sesi. Tidak pernah menghapus user auth.
 */
export async function lengkapiProfilGoogle(
  user: { id: string; email: string },
  input: InputDataWarga,
): Promise<HasilDaftar> {
  try {
    const cek = validasiDataWarga({ ...input, email: user.email });
    if (!cek.ok) return cek;
    const d = cek.data;

    if (await bacaProfil(user.id)) {
      return { ok: false, pesan: "Akun ini sudah terdaftar. Silakan masuk." };
    }

    const terpakai = await cekDataWargaTerpakai({ nik: d.nik, noHp: d.noHp, email: d.email }, user.id);
    if (terpakai) return { ok: false, field: terpakai, pesan: PESAN_TERPAKAI[terpakai] };

    const kecamatanId = await cariKecamatanId(d.kota, d.kecamatan);
    if (!kecamatanId) return { ok: false, field: "kecamatan", pesan: "Pilih kecamatan." };

    await buatProfilWarga(user.id, d.nama, {
      nik: d.nik,
      noHp: d.noHp,
      kecamatanId,
      kelurahan: d.kelurahan,
    });
    // onConflictDoNothing bisa lolos tanpa baris (balapan): pastikan profil memang ada.
    if (!(await bacaProfil(user.id))) return { ok: false, pesan: PESAN_GAGAL };
    return { ok: true };
  } catch (e) {
    console.error("[daftar-google] gagal melengkapi profil", e);
    return { ok: false, pesan: PESAN_GAGAL };
  }
}
