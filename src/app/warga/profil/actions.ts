"use server";

import { revalidatePath } from "next/cache";
import {
  validasiPembaruanProfilWarga,
  type FieldPembaruanProfilWarga,
  type InputPembaruanProfilWarga,
} from "@/domain/data-warga";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireRole } from "@/server/auth";
import {
  cariKecamatanId,
  getProfilWarga,
  perbaruiProfilWarga,
  type ProfilWarga,
} from "@/server/dal/profil";
import { adalahPelanggaranUnik } from "@/server/konflik-kunci";

export type HasilPerbaruiProfil =
  | { ok: true; profil: ProfilWarga }
  | { ok: false; pesan: string; field?: FieldPembaruanProfilWarga };

const PESAN_TERPAKAI: Record<"nik" | "noHp" | "email", string> = {
  nik: "NIK sudah terdaftar pada akun lain.",
  noHp: "Nomor HP sudah dipakai akun lain.",
  email: "Email sudah dipakai akun lain.",
};

/**
 * Perbarui profil warga yang sedang login (`nama`, `nik`, `noHp`, `email`, `kota`, `kecamatan`, `kelurahan`).
 * Email, nomor HP, dan NIK terkunci sementara OTP belum ada (ditegakkan di DAL); nama dan wilayah bisa diubah.
 */
export async function perbaruiProfilWargaAksi(
  input: InputPembaruanProfilWarga,
): Promise<HasilPerbaruiProfil> {
  const sesi = await requireRole("warga");

  const cek = validasiPembaruanProfilWarga(input);
  if (!cek.ok) {
    return { ok: false, field: cek.field, pesan: cek.pesan };
  }
  const d = cek.data;

  try {
    const profilLama = await getProfilWarga(sesi);
    if (!profilLama) {
      return { ok: false, pesan: "Data profil Anda tidak ditemukan." };
    }

    const kecamatanId = await cariKecamatanId(d.kota, d.kecamatan);
    if (!kecamatanId) {
      return { ok: false, field: "kecamatan", pesan: "Kecamatan tidak ditemukan." };
    }

    // Penegakan kunci identitas ada di DAL (transaksi); Supabase Auth tidak disentuh untuk email/HP.
    const hasil = await perbaruiProfilWarga(sesi, {
      nama: d.nama,
      nik: d.nik,
      noHp: d.noHp,
      email: d.email,
      kecamatanId,
      kelurahan: d.kelurahan,
    });
    if (!hasil.ok) return { ok: false, pesan: hasil.pesan };

    // Bandingkan dengan nama di metadata Auth (bukan profil lama): menyembuhkan sinkron yang pernah gagal.
    const { data: dataAuth } = await createAdminClient().auth.admin.getUserById(sesi.id);
    if (dataAuth?.user?.user_metadata?.nama !== d.nama) {
      const { error } = await createAdminClient().auth.admin.updateUserById(sesi.id, {
        user_metadata: { nama: d.nama },
      });
      if (error) console.error("[profil-warga] gagal menyinkronkan nama ke auth", error);
    }

    const terbaru = (await getProfilWarga(sesi)) ?? {
      ...profilLama,
      nama: d.nama,
      nik: d.nik,
      noHp: d.noHp,
      email: d.email,
      kota: d.kota,
      kecamatan: d.kecamatan,
      kelurahan: d.kelurahan,
    };

    revalidatePath("/warga/profil");
    revalidatePath("/warga");
    revalidatePath("/warga/laporanku");
    revalidatePath("/warga/verifikasi");
    revalidatePath("/warga/notifikasi");

    return { ok: true, profil: terbaru };
  } catch (e) {
    if (adalahPelanggaranUnik(e, "profil_nik_unik")) {
      return { ok: false, field: "nik", pesan: PESAN_TERPAKAI.nik };
    }
    if (adalahPelanggaranUnik(e, "profil_no_hp_unik")) {
      return { ok: false, field: "noHp", pesan: PESAN_TERPAKAI.noHp };
    }
    // Jangan cetak objek galat: parameter query memuat NIK/HP.
    const kode = (e as { cause?: { code?: string }; code?: string })?.cause?.code ?? (e as { code?: string })?.code;
    console.error(`[profil-warga] gagal memperbarui profil: ${e instanceof Error ? e.name : typeof e}${kode ? ` (${kode})` : ""}`);
    return {
      ok: false,
      pesan: "Terjadi gangguan saat menyimpan profil. Coba lagi.",
    };
  }
}
