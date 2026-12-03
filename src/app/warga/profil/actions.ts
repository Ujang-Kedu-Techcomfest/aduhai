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
  cekDataWargaTerpakai,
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
 * Menyinkronkan perubahan email/nomor HP/nama ke Supabase Auth serta tabel `profil`.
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

    const terpakai = await cekDataWargaTerpakai(
      { nik: d.nik, noHp: d.noHp, email: d.email },
      sesi.id,
    );
    if (terpakai) {
      return { ok: false, field: terpakai, pesan: PESAN_TERPAKAI[terpakai] };
    }

    const kecamatanId = await cariKecamatanId(d.kota, d.kecamatan);
    if (!kecamatanId) {
      return { ok: false, field: "kecamatan", pesan: "Kecamatan tidak ditemukan." };
    }

    const emailBerubah = d.email !== (profilLama.email ?? "").trim().toLowerCase();
    const hpBerubah = d.noHp !== (profilLama.noHp ?? "");
    const namaBerubah = d.nama !== profilLama.nama;

    if (emailBerubah || hpBerubah || namaBerubah) {
      const { error } = await createAdminClient().auth.admin.updateUserById(
        sesi.id,
        {
          ...(emailBerubah ? { email: d.email, email_confirm: true } : {}),
          ...(hpBerubah ? { phone: d.noHp, phone_confirm: true } : {}),
          user_metadata: { nama: d.nama },
        },
      );
      if (error) {
        const pesan = error.message ?? "";
        if (
          error.code === "email_exists" ||
          /email.*(exist|registered|taken)/i.test(pesan)
        ) {
          return { ok: false, field: "email", pesan: PESAN_TERPAKAI.email };
        }
        if (
          error.code === "phone_exists" ||
          /phone.*(exist|registered|taken)/i.test(pesan)
        ) {
          return { ok: false, field: "noHp", pesan: PESAN_TERPAKAI.noHp };
        }
        console.error("[profil-warga] gagal update auth user", error);
        return {
          ok: false,
          pesan: "Gagal menyinkronkan data akun autentikasi. Coba lagi.",
        };
      }
    }

    await perbaruiProfilWarga(sesi, {
      nama: d.nama,
      nik: d.nik,
      noHp: d.noHp,
      kecamatanId,
      kelurahan: d.kelurahan,
    });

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
    console.error("[profil-warga] gagal memperbarui profil", e);
    return {
      ok: false,
      pesan: "Terjadi gangguan saat menyimpan profil. Coba lagi.",
    };
  }
}
