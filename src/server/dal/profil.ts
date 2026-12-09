import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { normalisasiHp, normalisasiNik } from "@/domain/data-warga";
import { kabupatenKota, kecamatan, opd, profil } from "@/db/schema";
import type { Role } from "@/lib/role";
import type { SesiPengguna } from "@/server/auth";
import { AksesDitolakError } from "./aduan";
import { catatAktivitas } from "@/server/dal/log-aktivitas";

/** Baca satu profil berdasarkan id auth.users. `undefined` jika tidak ada. */
export async function bacaProfil(id: string) {
  const [baris] = await db
    .select({
      id: profil.id,
      nama: profil.nama,
      role: profil.role,
      opdId: profil.opdId,
      kecamatanId: profil.kecamatanId,
      aktif: profil.aktif,
    })
    .from(profil)
    .where(eq(profil.id, id))
    .limit(1);
  return baris;
}

/**
 * Buat profil warga untuk user auth baru. Internal; diabaikan jika profil sudah ada.
 * `data` (NIK, HP, wilayah) diisi saat daftar mandiri; boleh kosong untuk data uji lama.
 */
export async function buatProfilWarga(
  id: string,
  nama: string,
  data?: { nik: string; noHp: string; kecamatanId: string; kelurahan: string },
): Promise<void> {
  await db
    .insert(profil)
    .values({ id, nama, role: "warga", aktif: true, ...data })
    .onConflictDoNothing({ target: profil.id });
}

/** Id kecamatan bernama `namaKecamatan` di kabupaten/kota `namaKota`, atau `null`. */
export async function cariKecamatanId(namaKota: string, namaKecamatan: string): Promise<string | null> {
  const [b] = await db
    .select({ id: kecamatan.id })
    .from(kecamatan)
    .innerJoin(kabupatenKota, eq(kabupatenKota.id, kecamatan.kabupatenKotaId))
    .where(and(eq(kabupatenKota.nama, namaKota), eq(kecamatan.nama, namaKecamatan)))
    .limit(1);
  return b?.id ?? null;
}

/**
 * Cek NIK, nomor HP (format 62…), dan email yang sudah dipakai akun lain.
 * Mengembalikan field pertama yang terpakai (urutan nik, noHp, email) atau `null`.
 */
export async function cekDataWargaTerpakai(
  v: {
    nik: string;
    noHp: string;
    email: string;
  },
  kecualiUserId?: string,
): Promise<"nik" | "noHp" | "email" | null> {
  const filterProfil = kecualiUserId ? sql` and id <> ${kecualiUserId}` : sql.empty();
  const filterAuth = kecualiUserId ? sql` and id <> ${kecualiUserId}` : sql.empty();
  const [b] = await db.execute<{ nik: boolean; no_hp: boolean; email: boolean }>(sql`
    select
      exists(select 1 from profil where nik = ${v.nik}${filterProfil}) as nik,
      exists(select 1 from profil where no_hp = ${v.noHp}${filterProfil})
        or exists(select 1 from auth.users where phone = ${v.noHp}${filterAuth}) as no_hp,
      exists(select 1 from auth.users where lower(email) = ${v.email}${filterAuth}) as email
  `);
  if (b?.nik) return "nik";
  if (b?.no_hp) return "noHp";
  if (b?.email) return "email";
  return null;
}

/**
 * Id user auth berstatus "pendaftaran tertunda" untuk email ini: email belum dikonfirmasi OTP dan belum punya profil.
 * Dipakai agar warga yang mengulang pendaftaran (OTP kedaluwarsa, salah ketik sandi) tidak terkunci "email sudah dipakai".
 */
export async function cariPendaftaranTertunda(email: string): Promise<string | null> {
  const [b] = await db.execute<{ id: string }>(sql`
    select u.id from auth.users u
    where lower(u.email) = ${email.toLowerCase()} and u.email_confirmed_at is null
      and not exists (select 1 from profil p where p.id = u.id)
    limit 1
  `);
  return b?.id ?? null;
}

/** Daftar provider identitas (`email`, `google`, ...) milik user dengan email ini; `[]` bila tidak ada. */
export async function providerAkunEmail(email: string): Promise<string[]> {
  const baris = await db.execute<{ provider: string }>(sql`
    select distinct i.provider from auth.identities i
    join auth.users u on u.id = i.user_id
    where lower(u.email) = ${email.trim().toLowerCase()}
  `);
  return baris.map((b) => b.provider);
}

export const PESAN_IDENTITAS_TERKUNCI = "Email, nomor HP, dan NIK belum bisa diubah. Hubungi admin.";

export type HasilPerbaruiProfilWarga = { ok: true } | { ok: false; pesan: string };

/**
 * Perbarui profil warga yang sedang masuk. Hanya `nama`, `kecamatanId`, dan `kelurahan` yang bisa berubah.
 * Sementara OTP belum ada, `nik`, `noHp`, dan `email` harus sama dengan data tersimpan (dibandingkan setelah
 * dinormalkan: spasi, "+62"/"0", huruf besar email diabaikan); kalau berbeda hasilnya
 * `{ ok: false, pesan: PESAN_IDENTITAS_TERKUNCI }` dan tidak ada yang ditulis. Kolom NIK/HP yang masih kosong
 * (akun lama tanpa data) boleh diisi sekali. Pengecekan di dalam transaksi dengan baris dikunci `for update`.
 */
export async function perbaruiProfilWarga(
  sesi: SesiPengguna,
  data: {
    nama: string;
    nik: string;
    noHp: string;
    email: string;
    kecamatanId: string;
    kelurahan: string;
  },
): Promise<HasilPerbaruiProfilWarga> {
  if (sesi.role !== "warga") {
    throw new AksesDitolakError("Hanya warga yang dapat memperbarui profil warga.");
  }
  return db.transaction(async (tx): Promise<HasilPerbaruiProfilWarga> => {
    const [lama] = await tx
      .select({ nik: profil.nik, noHp: profil.noHp })
      .from(profil)
      .where(and(eq(profil.id, sesi.id), eq(profil.role, "warga")))
      .for("update");
    if (!lama) throw new Error(`Profil warga tidak ditemukan: ${sesi.id}`);
    const [{ email }] = await tx.execute<{ email: string | null }>(
      sql`select email from auth.users where id = ${sesi.id}`,
    );

    const nikLama = lama.nik ? normalisasiNik(lama.nik) ?? lama.nik : null;
    const hpLama = lama.noHp ? normalisasiHp(lama.noHp) ?? lama.noHp : null;
    const nikBaru = normalisasiNik(data.nik);
    const hpBaru = normalisasiHp(data.noHp);
    const emailLama = (email ?? "").trim().toLowerCase();
    if (!nikBaru) return { ok: false, pesan: "NIK tidak valid." };
    if (!hpBaru) return { ok: false, pesan: "Nomor HP tidak valid." };
    const sama =
      (nikLama === null || nikBaru === nikLama) &&
      (hpLama === null || hpBaru === hpLama) &&
      data.email.trim().toLowerCase() === emailLama;
    if (!sama) return { ok: false, pesan: PESAN_IDENTITAS_TERKUNCI };

    await tx
      .update(profil)
      .set({
        nama: data.nama,
        nik: nikBaru,
        noHp: hpBaru,
        kecamatanId: data.kecamatanId,
        kelurahan: data.kelurahan,
      })
      .where(eq(profil.id, sesi.id));
    return { ok: true };
  });
}

/** Buat profil akun dinas (operator/petugas) untuk user auth yang baru dibuat. Melempar bila gagal. */
export async function buatProfilDinas(v: {
  id: string;
  nama: string;
  role: "operator" | "petugas";
  opdId: string;
  kecamatanId?: string | null;
  /** Pembuat akun; bila ada, pembuatan dicatat di log aktivitas dalam transaksi yang sama. */
  pelaku?: Pick<SesiPengguna, "id" | "role"> | null;
}): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.insert(profil).values({
      id: v.id,
      nama: v.nama,
      role: v.role,
      opdId: v.opdId,
      kecamatanId: v.kecamatanId ?? null,
      aktif: true,
    });
    if (v.pelaku) {
      await catatAktivitas(tx, {
        pelaku: v.pelaku,
        tindakan: "buat_akun_dinas",
        objek: { jenis: "akun", id: v.id, label: v.nama },
        rincian: { role: v.role, opdId: v.opdId },
      });
    }
  });
}

export type ProfilSaya = {
  id: string;
  nama: string;
  email: string | null;
  role: Role;
  opd: { id: string; nama: string; singkatan: string } | null;
  kecamatanNama: string | null;
  aktif: boolean;
};

export type ProfilWarga = {
  id: string;
  nama: string;
  email: string | null;
  nik: string | null;
  noHp: string | null;
  kota: string | null;
  kecamatan: string | null;
  kelurahan: string | null;
  aktif: boolean;
  totalLaporan: number;
};

/** Data profil lengkap warga yang sedang masuk, termasuk jumlah laporan yang pernah dibuat. */
export async function getProfilWarga(sesi: SesiPengguna): Promise<ProfilWarga | null> {
  const [b] = await db
    .select({
      id: profil.id,
      nama: profil.nama,
      nik: profil.nik,
      noHp: profil.noHp,
      kelurahan: profil.kelurahan,
      aktif: profil.aktif,
      email: sql<string | null>`(select u.email from auth.users u where u.id = "profil"."id")`,
      kota: kabupatenKota.nama,
      kecamatan: kecamatan.nama,
      totalLaporan: sql<number>`(select count(*)::int from laporan l where l.pelapor_id = "profil"."id")`,
    })
    .from(profil)
    .leftJoin(kecamatan, eq(kecamatan.id, profil.kecamatanId))
    .leftJoin(kabupatenKota, eq(kabupatenKota.id, kecamatan.kabupatenKotaId))
    .where(eq(profil.id, sesi.id))
    .limit(1);

  if (!b) return null;
  return {
    id: b.id,
    nama: b.nama,
    email: b.email,
    nik: b.nik,
    noHp: b.noHp,
    kota: b.kota,
    kecamatan: b.kecamatan,
    kelurahan: b.kelurahan,
    aktif: b.aktif,
    totalLaporan: Number(b.totalLaporan ?? 0),
  };
}

/** Profil pengguna saat ini (semua role). Hanya membaca baris `sesi.id`; email dari `auth.users`. */
export async function getProfilSaya(sesi: SesiPengguna): Promise<ProfilSaya> {
  const [b] = await db
    .select({
      id: profil.id,
      nama: profil.nama,
      role: profil.role,
      aktif: profil.aktif,
      email: sql<string | null>`(select u.email from auth.users u where u.id = "profil"."id")`,
      opdId: opd.id,
      opdNama: opd.nama,
      opdSingkatan: opd.singkatan,
      kecamatanNama: kecamatan.nama,
    })
    .from(profil)
    .leftJoin(opd, eq(opd.id, profil.opdId))
    .leftJoin(kecamatan, eq(kecamatan.id, profil.kecamatanId))
    .where(eq(profil.id, sesi.id))
    .limit(1);
  if (!b) throw new Error(`Profil tidak ditemukan: ${sesi.id}`);
  return {
    id: b.id,
    nama: b.nama,
    email: b.email,
    role: b.role,
    opd: b.opdId ? { id: b.opdId, nama: b.opdNama as string, singkatan: b.opdSingkatan as string } : null,
    kecamatanNama: b.kecamatanNama,
    aktif: b.aktif,
  };
}
