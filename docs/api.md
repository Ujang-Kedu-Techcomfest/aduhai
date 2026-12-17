# API Backend untuk Tim Frontend

Frontend dan backend ADUHAI ada di satu project Next.js, jadi tidak ada REST API, `fetch`, atau URL endpoint. Halaman memanggil fungsi backend langsung lewat `import`. Dokumen ini mencatat setiap fungsi yang tersedia: dipanggil dari mana, inputnya apa, hasilnya apa, dan error apa yang mungkin muncul.

## Daftar isi

1. [Tiga jenis fungsi](#tiga-jenis-fungsi)
2. [Aturan wajib](#aturan-wajib)
3. [Pola halaman per role](#pola-halaman-per-role)
4. [Tipe data bersama](#tipe-data-bersama)
5. [Auth](#auth)
6. [Aduan](#aduan)
7. [Data publik](#data-publik)
8. [Foto](#foto)
9. [AI](#ai)
10. [Laporan (DAL)](#laporan-dal)
11. [Lapor (warga)](#lapor-warga)
12. [Admin: Laporan Masuk & Detail](#admin-laporan-masuk--detail)
13. [Admin: aksi verifikasi](#admin-aksi-verifikasi)
14. [Operator OPD: tugas](#operator-opd-tugas)
15. [Operator OPD: tim petugas](#operator-opd-tim-petugas)
16. [Perpanjangan batas waktu](#perpanjangan-batas-waktu)
17. [Verifikasi bukti (admin) dan tindak lanjut OPD](#verifikasi-bukti-admin-dan-tindak-lanjut-opd)
18. [Verifikasi perbaikan (warga, baca)](#verifikasi-perbaikan-warga-baca)
19. [Kirim penilaian perbaikan (warga)](#kirim-penilaian-perbaikan-warga)
20. [Domain](#domain)
21. [Daftar status aduan](#daftar-status-aduan)
22. [Laporan tanpa foto (placeholder)](#laporan-tanpa-foto-placeholder)
23. [Admin: kelola OPD](#admin-kelola-opd)
24. [Petugas — beranda & daftar tugas](#petugas--beranda--daftar-tugas)
25. [Petugas — detail tugas & mulai kerjakan](#petugas--detail-tugas--mulai-kerjakan)
26. [Petugas — cek awal bukti](#petugas--cek-awal-bukti)
27. [Petugas — kirim bukti dan keputusan otomatis](#petugas--kirim-bukti-dan-keputusan-otomatis)
28. [Petugas — laporkan kendala](#petugas--laporkan-kendala)
28a. [Operator dan petugas: beranda dan riwayat pekerjaan](#operator-dan-petugas-beranda-dan-riwayat-pekerjaan)
29. [Statistik publik, titik rawan, dan peringkat wilayah](#statistik-publik-titik-rawan-dan-peringkat-wilayah)
30. [Kinerja OPD dan papan transparansi](#kinerja-opd-dan-papan-transparansi)
31. [Dashboard admin per periode](#dashboard-admin-per-periode)
32. [Unduh CSV (route handler)](#unduh-csv-route-handler)
33. [Catatan untuk frontend: sub-rencana 05 (verifikasi dan penilaian)](#catatan-untuk-frontend-sub-rencana-05-verifikasi-dan-penilaian)
34. [Catatan untuk frontend: sub-rencana 06 (publik dan analitik)](#catatan-untuk-frontend-sub-rencana-06-publik-dan-analitik)
34a. [Notifikasi (semua role)](#notifikasi-semua-role)
34b. [Log Aktivitas (admin)](#log-aktivitas-admin)
34c. [Catatan frontend: sub-rencana 07A](#catatan-frontend-sub-rencana-07a)
35. [Pengaturan, prioritas, dan cron (sub-rencana 07B)](#pengaturan-prioritas-dan-cron-sub-rencana-07b)
36. [Catatan frontend: sub-rencana 07B](#catatan-frontend-sub-rencana-07b)
36a. [Login Google (07C)](#login-google-07c)
37. [Belum tersedia](#belum-tersedia)

## Tiga jenis fungsi

| Jenis | Lokasi | Dipanggil dari | Contoh |
|---|---|---|---|
| **Server action** | `src/app/**/actions.ts` (`"use server"`) | Form atau tombol, termasuk dari komponen client | `masuk`, `keluar` |
| **Fungsi DAL** (akses data) | `src/server/dal/*.ts` | Hanya Server Component atau server action. Tidak bisa diimpor dari komponen `"use client"` | `listAduan`, `getAduan` |
| **Fungsi domain** | `src/domain/*.ts` | Di mana saja, termasuk komponen client | `bolehTransisi`, `tingkatPrioritas` |

Cara mengalirkan data ke komponen client: ambil data di Server Component, lalu kirim lewat props. Objek `Date` ikut terkirim apa adanya.

## Aturan wajib

1. **Setiap halaman area login memanggil `requireRole` sendiri.** Layout tidak melindungi halaman, karena Next.js merender halaman terpisah dari layout. Lihat [pola halaman](#pola-halaman-per-role).
2. **Komponen yang membaca sesi harus berada di dalam `<Suspense>`.** Project ini memakai Cache Components, dan build akan gagal kalau pembaca sesi atau cookie tidak dibungkus Suspense.
3. **Jangan query database atau Supabase sendiri** dari komponen. Pengecualiannya Auth, Storage, dan Realtime lewat `src/lib/supabase/`. Kalau data yang dibutuhkan belum ada fungsinya, minta ke backend.
4. **Jangan memfilter hak akses di frontend.** Fungsi DAL sudah membatasi data sesuai role dari sesi yang dikirim. Frontend cukup meneruskan `sesi` dari `requireRole`.
5. **Kesalahan yang perlu ditampilkan ke pengguna dikembalikan sebagai nilai**, dalam bentuk `{ ok: false, pesan }`. Exception hanya untuk kondisi yang tidak seharusnya terjadi. Server action baru wajib mengikuti pola ini.

## Pola halaman per role

```tsx
// src/app/opd/page.tsx
import { Suspense } from "react";
import { requireRole } from "@/server/auth";
import { listAduan } from "@/server/dal/aduan";

async function Isi() {
  const sesi = await requireRole("operator");        // belum login → /masuk, role lain → berandanya
  const daftar = await listAduan(sesi, { status: ["didisposisikan"] });
  return <TabelTugasMasuk data={daftar} />;          // komponen client boleh menerima data lewat props
}

export default function Halaman() {
  return (
    <main>
      <Suspense fallback={<p>Memuat…</p>}>
        <Isi />
      </Suspense>
    </main>
  );
}
```

Kalau beberapa data tidak saling bergantung, ambil secara paralel dengan `Promise.all`. Lihat [performa.md](performa.md).

## Tipe data bersama

```ts
type Role = "warga" | "admin" | "operator" | "petugas";          // @/lib/role

type SesiPengguna = {                                             // @/server/auth
  id: string;              // uuid, sama dengan id user Supabase Auth
  role: Role;
  opdId: string | null;    // terisi untuk operator dan petugas
  nama: string;
};

type StatusAduan =                                                // @/domain/status
  | "menunggu_verifikasi" | "ditolak" | "didisposisikan" | "dikerjakan"
  | "menunggu_cek_bukti" | "perlu_tinjau_bukti" | "foto_ulang"
  | "selesai" | "selesai_terverifikasi" | "dibuka_kembali";
```

Halaman beranda tiap role (`BERANDA_ROLE` dari `@/lib/role`): warga `/warga`, admin `/admin`, operator `/opd`, petugas `/petugas`. Halaman login ada di `/masuk`.

---

## Auth

Status: **Tersedia**.

### `masuk(state, formData)`: login email + password

- **Lokasi:** `@/app/masuk/actions`, server action.
- **Dipakai dengan:** `useActionState`.
- **Input (field form):**

| Field | Tipe | Aturan |
|---|---|---|
| `email` | string | Wajib. Spasi di awal dan akhir dibuang |
| `password` | string | Wajib |

- **Hasil:**

| Kondisi | Yang terjadi |
|---|---|
| Berhasil | Tidak ada nilai kembalian. Browser diarahkan ke beranda role pengguna |
| Field kosong | `{ ok: false, pesan: "Email dan password wajib diisi." }` |
| Email atau password salah | `{ ok: false, pesan: "Email atau password salah." }` |
| Akun dinonaktifkan atau belum punya profil | `{ ok: false, pesan: "Akun tidak aktif atau belum memiliki profil." }`. Sesi langsung di-logout |
| Email sedang dikunci (5 gagal dalam 15 menit) | `{ ok: false, pesan: "Terlalu banyak percobaan masuk yang gagal. Coba lagi dalam N menit atau gunakan \"Lupa sandi\"." }`. Supabase tidak dipanggil |

- **Batas percobaan (`src/server/batas-masuk.ts`):** setiap login sandi yang gagal dicatat per email (tabel `percobaan_masuk`, kunci = sha256 email huruf kecil, email tidak disimpan mentah). 5 gagal dalam 15 menit mengunci email itu 15 menit, termasuk email yang tidak terdaftar (tidak membocorkan akun mana yang ada). Login berhasil menghapus catatannya. Gagal membaca tabel tidak memblokir login (Supabase tetap membatasi). Alasan: login dipanggil dari server Vercel, jadi pembatasan per-IP Supabase tidak melihat IP penyerang.
- **Kode OTP 6 digit** (langkah 2 lupa sandi `verifikasiKodeAturUlangAksi`, langkah 2 daftar `verifikasiDaftarAksi`) memakai batas yang sama tetapi dihitung terpisah per jalur (`jenis` `"pulih"` / `"daftar"`): 5 kode salah dalam 15 menit → `{ ok: false, pesan: "Terlalu banyak kode salah. Coba lagi dalam N menit." }`. Meminta kode baru tidak membuka kunci.

- **Contoh:**

```tsx
"use client";
import { useActionState } from "react";
import { masuk } from "@/app/masuk/actions";

export function FormMasuk() {
  const [hasil, kirim, proses] = useActionState(masuk, null);
  return (
    <form action={kirim}>
      <input name="email" type="email" required />
      <input name="password" type="password" required />
      <button disabled={proses}>{proses ? "Memproses…" : "Masuk"}</button>
      {hasil?.ok === false && <p role="alert">{hasil.pesan}</p>}
    </form>
  );
}
```

### `periksaDataWargaAksi(input)` dan `daftar(input)`: pendaftaran warga lengkap

Status: **Tersedia** (data warga). Pengiriman dan verifikasi OTP nomor HP **direncanakan** (dikerjakan terpisah, titik sambungnya ditandai `TODO(hamim)` di kode).

- **Lokasi:** `@/app/daftar/actions`, server action. Logika di `periksaDataWarga` dan `daftarWarga` (`@/server/lapor/daftar`, dependensi disuntikkan lewat `DepsDaftar`), aturan format di `validasiDataWarga` (`@/domain/data-warga`, aman dipakai di komponen client).
- **Dipakai dengan:** dipanggil langsung dengan **objek biasa** (bukan FormData/`useActionState`). Halaman `/daftar` publik.
- **Alur halaman:** langkah 1 "Daftar & kirim kode OTP" memanggil `periksaDataWargaAksi`; bila `ok`, kirim OTP ke HP (`TODO(hamim)`) lalu tampilkan layar OTP. Langkah 2 "Selesaikan pendaftaran" memanggil `daftar`. **`TODO(hamim)`: `daftar` hanya boleh dipanggil setelah kode OTP terverifikasi.**
- **Input (`InputDataWarga`):**

| Field | Tipe | Aturan |
|---|---|---|
| `nama` | string | 2 sampai 80 karakter, spasi di awal dan akhir dibuang |
| `nik` | string | 16 digit angka (spasi boleh, dibuang); bukan semua nol. Unik |
| `noHp` | string | HP Indonesia: `812-3456-7890`, `0812…`, `+62 812…`. Disimpan sebagai `62` + nomor tanpa `+`. Unik (juga terhadap `auth.users.phone`) |
| `email` | string | Format email valid, disimpan huruf kecil. Unik di `auth.users` |
| `kota` | string | Salah satu `KOTA_KABUPATEN` (saat ini hanya `"Kota Semarang"`) |
| `kecamatan` | string | Salah satu `KECAMATAN_SEMARANG`, dan harus ada di kota tersebut di tabel `kecamatan` |
| `kelurahan` | string | 2 sampai 80 karakter |
| `setuju` | boolean | Wajib `true` (Ketentuan Layanan & Kebijakan Privasi) |

- **Hasil (`HasilDaftar`):** `{ ok: true }` atau `{ ok: false, pesan, field? }`. `field` (nama field input) dipakai frontend untuk menandai field yang salah.

| Kondisi | Hasil |
|---|---|
| Format tidak sah | `{ ok: false, field, pesan }` dari `validasiDataWarga`, mis. `"NIK harus 16 digit angka."`, `"Nomor HP tidak valid. Contoh: 812-3456-7890."`, `"Pilih kecamatan."` |
| NIK sudah dipakai | `{ ok: false, field: "nik", pesan: "NIK sudah terdaftar. Silakan masuk dengan nomor HP Anda." }` |
| Nomor HP sudah dipakai | `{ ok: false, field: "noHp", pesan: "Nomor HP sudah dipakai akun lain." }` |
| Email sudah dipakai | `{ ok: false, field: "email", pesan: "Email sudah dipakai akun lain." }` |
| Kecamatan tidak ada di kota itu (`daftar`) | `{ ok: false, field: "kecamatan", pesan: "Pilih kecamatan." }` |
| User auth bentrok saat dibuat (balapan) | `{ ok: false, field: "email", pesan: "Email atau nomor HP sudah dipakai akun lain." }` |
| Profil gagal dibuat | User auth yang baru dibuat dihapus lagi; `{ ok: false, pesan: "Pendaftaran gagal. Coba lagi." }` |
| Error tak terduga | `periksaDataWargaAksi`: `"Data belum bisa diperiksa. Coba lagi."`; `daftar`: `"Pendaftaran gagal. Coba lagi."` |

- **Yang dibuat `daftar`:** user Supabase Auth lewat admin client dengan `email`, `phone` (format `62…`), `user_metadata.nama`, **tanpa kata sandi** (warga masuk dengan OTP HP), lalu baris `profil` role `warga` berisi `nik`, `no_hp`, `kecamatan_id`, `kelurahan`. Tidak membuat sesi; halaman menampilkan "Pendaftaran berhasil" lalu tautan ke `/masuk`.
- **DAL baru** (`@/server/dal/profil`, internal pendaftaran): `cariKecamatanId(namaKota, namaKecamatan)` → `string | null`; `cekDataWargaTerpakai({ nik, noHp, email })` → `"nik" | "noHp" | "email" | null`; `buatProfilWarga(id, nama, data?)` kini menerima data warga opsional.
- **Migrasi:** `supabase/migrations/20261201014620_parallel_bruce_banner.sql` (kolom `nik`, `no_hp`, `kelurahan` + indeks unik). Harus diterapkan ke database (`npx supabase db push`) sebelum pendaftaran bisa dipakai.

### Masuk dengan nomor HP + OTP dan Google

Status: OTP nomor HP **direncanakan** (`TODO(hamim)`). Login Google warga **tersedia**, lihat [Login Google (07C)](#login-google-07c). Sementara OTP belum ada: bila `DEMO_LOGIN_ENABLED=true`, tombol "Masuk" di layar OTP memakai `masukCepat("warga")`.

### `getProfilSaya(sesi)`

- **Lokasi:** `@/server/dal/profil`, fungsi DAL. Semua role. Hanya membaca baris `sesi.id`.
- **Hasil:** `{ id, nama, email, role, opd: { id, nama, singkatan } | null, kecamatanNama: string | null, aktif }`. `email` dari `auth.users` (`null` bila tidak ada). `opd` dan `kecamatanNama` bernilai `null` bila profil tidak punya (warga, admin, atau petugas tanpa kecamatan). Melempar `Profil tidak ditemukan: {id}` bila baris profil hilang.
- **NIP petugas** belum ada (ditunda). Nomor HP, NIK, dan kelurahan warga ada di tabel `profil` tetapi belum dikembalikan fungsi ini.

```ts
await getProfilSaya(sesi);
// { id: "…", nama: "Slamet Riyadi (Demo Petugas DPU)", email: "petugas.dpu@demo.aduhai.id", role: "petugas",
//   opd: { id: "…", nama: "Dinas Pekerjaan Umum", singkatan: "DPU" }, kecamatanNama: "Gambir", aktif: true }
// warga: { …, role: "warga", opd: null, kecamatanNama: null, aktif: true }
```

### `getProfilWarga(sesi)`: profil lengkap warga

- **Lokasi:** `@/server/dal/profil`, fungsi DAL. Membaca baris `sesi.id` saja.
- **Hasil:** `ProfilWarga | null` = `{ id, nama, email, nik, noHp, kota, kecamatan, kelurahan, aktif, totalLaporan }`. `email` dari `auth.users`; `kota`/`kecamatan` dari join wilayah (`null` bila belum diisi); `totalLaporan` jumlah laporan milik warga. `null` bila profil tidak ada.

### `perbaruiProfilWarga(sesi, data)` dan `perbaruiProfilWargaAksi(input)`: ubah profil warga

- **Lokasi:** DAL `@/server/dal/profil` (`perbaruiProfilWarga`) dan server action `@/app/warga/profil/actions` (`perbaruiProfilWargaAksi`, role `warga`).
- **DAL:** `perbaruiProfilWarga(sesi, { nama, nik, noHp, email, kecamatanId, kelurahan })` → `{ ok: true } | { ok: false, pesan }`. Melempar `AksesDitolakError` bila `sesi.role` bukan `warga`. Berjalan dalam satu transaksi dengan baris profil dikunci `for update`.
- **Yang bisa diubah:** `nama`, `kecamatanId`, `kelurahan`.
- **Terkunci sementara OTP belum ada (keputusan 07 no. 10):** `email`, `noHp`, `nik`. Nilai kiriman dibandingkan dengan data tersimpan setelah dinormalkan (`normalisasiNik`, `normalisasiHp`, email huruf kecil + trim), jadi nilai sama dengan format berbeda (`+62 812-…`, spasi pada NIK) diterima. NIK atau HP yang tidak sah dijawab `{ ok: false, pesan: "NIK tidak valid." }` / `"Nomor HP tidak valid."` (dicek lebih dulu). Jika ada yang berbeda: `{ ok: false, pesan: "Email, nomor HP, dan NIK belum bisa diubah. Hubungi admin." }` dan tidak ada yang ditulis. Penegakan ada di DAL, jadi memanggil action langsung tidak bisa melewatinya. NIK/HP yang masih kosong di profil (akun lama) boleh diisi sekali.
- **Action:** memvalidasi input (`validasiPembaruanProfilWarga`), mencari `kecamatanId`, memanggil DAL, lalu menyinkronkan `user_metadata.nama` ke Supabase Auth bila berbeda dari metadata Auth saat ini (dibaca lewat `getUserById`, bukan dari nama profil lama, jadi sinkron yang pernah gagal ikut pulih). Email dan nomor HP **tidak pernah** dikirim ke Supabase Auth. Hasil: `{ ok: true, profil: ProfilWarga } | { ok: false, pesan, field? }`; pelanggaran unik NIK/HP (hanya mungkin saat mengisi kolom kosong) dipetakan ke pesan per field.
- **Frontend:** field email, nomor HP, dan NIK sebaiknya tampil sebagai teks terkunci dengan catatan "Hubungi admin untuk mengubah".

### `buatProfilWarga(id, nama)`: internal

- **Lokasi:** `@/server/dal/profil`. Dipanggil `daftarWarga` setelah signUp berhasil. Frontend tidak memanggilnya.
- **Efek:** insert profil `role warga`, `aktif true`. Diabaikan jika profil sudah ada (`on conflict do nothing`).

### `masukCepat(role)`: dihapus

Login cepat akun demo dihapus (17 Des 2026, keputusan tim): semua akun wajib masuk dengan email dan sandi. Env `DEMO_LOGIN_ENABLED` tidak dibaca lagi. Daftar akun demo pindah ke `scripts/akun-demo.ts` dan hanya dipakai seed/tes lokal.

### `keluar()`: logout

- **Lokasi:** `@/app/masuk/actions`, server action.
- **Input:** tidak ada.
- **Hasil:** sesi dihapus, lalu diarahkan ke `/`.
- **Contoh:** `<form action={keluar}><button>Keluar</button></form>`

### `requireRole(...roles)`: guard halaman

- **Lokasi:** `@/server/auth`, hanya di server.
- **Input:** satu atau lebih `Role` yang boleh mengakses.
- **Hasil:** `SesiPengguna`.
- **Redirect:** kalau belum login atau akun nonaktif, ke `/masuk`. Login Google yang belum melengkapi data, ke `/daftar?mode=google`. Kalau role-nya tidak diizinkan, ke beranda role-nya sendiri.
- **Contoh:** `const sesi = await requireRole("admin");`

### `getSesi()`: sesi saat ini tanpa redirect

- **Lokasi:** `@/server/auth`, hanya di server.
- **Hasil:** `SesiPengguna | null`. Nilainya `null` kalau belum login, login Google tanpa profil (data belum dilengkapi), atau akun dinonaktifkan. Untuk membedakan ketiganya pakai [`statusAkun()`](#statusakun-status-login-lengkap). Hasilnya di-cache selama satu request, jadi aman dipanggil berkali-kali.
- **Dipakai untuk:** halaman yang bisa dibuka tamu maupun pengguna login, misalnya header yang menampilkan "Masuk" atau nama pengguna.

### Akun demo

| Role | Email | Data |
|---|---|---|
| Warga | `warga@demo.aduhai.id` | Pelapor semua aduan contoh |
| Admin | `admin@demo.aduhai.id` | Melihat semua aduan |
| Operator DPU | `operator.dpu@demo.aduhai.id` | Aduan jalan, drainase, trotoar |
| Petugas DPU | `petugas.dpu@demo.aduhai.id` | Aduan DPU yang ditugaskan kepadanya |
| Operator Dishub | `operator.dishub@demo.aduhai.id` | Aduan lampu, rambu, halte |
| Petugas Dishub | `petugas.dishub@demo.aduhai.id` | Aduan Dishub yang ditugaskan kepadanya |

Password diambil dari env `DEMO_PASSWORD`. Untuk database lokal, nilai bawaannya `aduhai-demo-2026`. Untuk database cloud, tanyakan ke backend.

---

## Aduan

Status: **Tersedia** sebagai fungsi DAL (`@/server/dal/aduan`). Belum ada server action untuk form atau tombol. Itu dibuat di sub-rencana 03–05.

Bentuk data yang dikembalikan:

```ts
type AduanRingkas = {
  id: string;               // uuid, dipakai untuk URL detail
  kode: string;             // kode yang ditampilkan, mis. "ADH-000001"
  status: StatusAduan;
  kategoriNama: string;     // mis. "Jalan & Jembatan"
  alamat: string | null;
  skorPrioritas: number;    // 0–100, tampilkan dengan tingkatPrioritas()
  opdId: string | null;     // null sebelum didisposisikan
  petugasId: string | null; // null sebelum ditugaskan
  dibuatPada: Date;
};
```

Contoh isi (data seed):

```json
{
  "id": "3f6c1a2e-…",
  "kode": "ADH-000001",
  "status": "menunggu_verifikasi",
  "kategoriNama": "Jalan & Jembatan",
  "alamat": "Jl. Brigjen Sudiarto, Pedurungan",
  "skorPrioritas": 51,
  "opdId": null,
  "petugasId": null,
  "dibuatPada": "2026-11-27T07:02:09.607Z"
}
```

### `listAduan(sesi, filter?)`: daftar aduan sesuai role

- **Input:**
  - `sesi: SesiPengguna`, dari `requireRole`.
  - `filter.status?: StatusAduan[]`, opsional. Kalau kosong, semua status ikut.
  - `filter.limit?: number`, bawaan 50.
- **Hasil:** `AduanRingkas[]`, diurutkan dari skor prioritas tertinggi, lalu aduan paling lama.
- **Cakupan per role:**

| Role | Aduan yang terlihat |
|---|---|
| admin | Semua |
| operator | Aduan dengan `opdId` sama dengan OPD-nya |
| petugas | Aduan yang ditugaskan kepadanya |
| warga | Aduan yang punya laporan darinya |

- **Contoh:** `const tugasAktif = await listAduan(sesi, { status: ["dikerjakan", "foto_ulang", "dibuka_kembali"] });`

### `getAduan(sesi, id)`: satu aduan

- **Input:** `sesi`, `id` (uuid).
- **Hasil:** `AduanRingkas`, atau `null` kalau aduan tidak ada atau di luar cakupan role. Tampilkan `notFound()` kalau hasilnya `null`.
- **Perhatian:** `id` yang bukan uuid, misalnya dari URL yang diketik manual, saat ini memicu error database. Validasi dulu dengan `z.string().uuid()` sebelum memanggil.

### `cariAduanAsalOtomatis(tx, { kategoriId, titik })`: aduan asal laporan ulang otomatis

`src/server/dal/laporan-ulang.ts`, internal (untuk sistem, dalam transaksi pemanggil). Mengembalikan id aduan sekategori berstatus `selesai`/`selesai_terverifikasi` dalam `pengaturan.radius_duplikat_m` (geography, inklusif di batas) yang `selesaiPadaSql` (riwayat `selesai` terakhir, jam DB) tidak lebih dari 180 hari lalu, atau `null`. Aduan tanpa riwayat `selesai` tidak pernah cocok. Beberapa kandidat: selesai terbaru, lalu terdekat, lalu id. Prefilter `&&` memakai indeks GiST `aduan_lokasi_gist`. Dipanggil `buatLaporanBaru` (jalur kirim langsung, `hasilAi` ada) dan `jadikanAduanDariLaporan` (cron AI); aduan baru lalu mendapat `aduan_asal_id` dan `jenis_ulang = 'otomatis'`. Tidak dipanggil oleh `catatTanggapan` (anak penilaian selalu `belum_beres`), `dukungAduan`, dan koreksi admin (koreksi kategori sesudahnya tidak menautkan ulang).

Efek pada fitur sub-rencana 05: (1) `laporanUlang` di `getDetailAduan` dan `listVerifikasiPerbaikan` (penanda "Ada laporan ulang") kini juga memuat anak otomatis, dari warga mana pun, bukan hanya penilaian pelapor. (2) Penilaian "belum beres" yang menemukan anak aktif (otomatis maupun `belum_beres`) bergabung ke sana sebagai pendukung (`baru: false`); jenis anak tidak berubah. (3) Penutupan cron (`listAduanPenutupan`, `tutupAduanBilaMasaHabis`) hanya diblokir oleh tanggapan `belum_beres`; anak otomatis aktif tidak menghalangi. (4) Label petugas `laporan_ulang` (`aduan_asal_id` terisi) dan rantai foto sebelum (`pathFotoSebelumAduan`) juga berlaku untuk anak otomatis. (5) `gabungkanAduan` dan alat duplikat tetap bekerja pada anak otomatis. (6) Satu aduan asal bisa punya **dua anak aktif sekaligus**: satu otomatis (laporan biasa dekat aduan selesai) dan satu `belum_beres` (penilaian warga); penilaian bergabung ke anak aktif yang terbaru. Bagi warga (`listVerifikasiPerbaikan`) anak `ditolak` diabaikan, jadi `laporanUlang` menunjuk anak sah terbaru atau `null`. Prefilter kotak `cariAduanAsalOtomatis` memakai margin 1% (satu derajat lintang di ekuator hanya sekitar 110.574 m).

### `cariAduanDalamRadius(titik, radiusM, opsi?)`: cari aduan di sekitar titik

- **Input:**
  - `titik: { lat: number; lng: number }`
  - `radiusM: number`, dalam meter.
  - `opsi.statusAktifSaja?: boolean`. Kalau `true`, status `ditolak`, `selesai`, dan `selesai_terverifikasi` tidak ikut.
- **Hasil:** `{ id: string; kode: string; jarakM: number }[]`, diurutkan dari yang paling dekat.
- **Tidak dibatasi role.** Fungsi ini dipakai untuk cek duplikat saat warga melapor (radius 20 m). Jangan tampilkan hasilnya sebagai daftar aduan, karena hanya berisi id, kode, dan jarak.
- **Contoh:** `const dekat = await cariAduanDalamRadius({ lat: -7.0011, lng: 110.4792 }, 20, { statusAktifSaja: true });`

### `ubahStatusAduan(aktor, aduanId, ke, catatan?, set?, efek?)`: ubah status

- **Input:**
  - `aktor`: `{ sesi }` untuk pengguna, atau `"sistem"` untuk proses otomatis.
  - `aduanId`: uuid aduan.
  - `ke`: status tujuan.
  - `catatan?`: teks, wajib untuk transisi tertentu (lihat `catatanWajib`).
  - `set?: { opdId?: string | null; petugasId?: string | null; targetSelesai?: string | null }`: kolom penugasan yang di-update dalam `update` yang sama dengan status (`targetSelesai` berformat `YYYY-MM-DD`). Aturan: `ke = "didisposisikan"` mewajibkan `set.opdId` terisi; `ke = "dikerjakan"` dari `didisposisikan` mewajibkan `set.petugasId` terisi. Kalau tidak, dilempar `Error` biasa (`"opdId wajib untuk didisposisikan"` / `"petugasId wajib untuk dikerjakan"`), itu bug pemanggil, bukan input pengguna.
  - `efek?: (tx: Transaksi) => Promise<void>`: dijalankan di transaksi yang sama, setelah update status dan insert riwayat. Kalau `efek` melempar error, status, riwayat, `set`, dan semua tulisan `efek` dibatalkan. Tipe `Transaksi` diekspor dari `@/server/dal/aduan`. Dipakai untuk aksi yang harus atomik dengan perubahan status (menolak aduan, menggabungkan aduan).
- **Hasil:** tidak ada nilai kembalian. Status berubah dan satu baris riwayat tercatat dalam satu transaksi. Kalau terjadi error, tidak ada yang berubah.
- **Error yang mungkin dilempar:**

| Error | Import | Kapan |
|---|---|---|
| `TransisiTidakSahError` | `@/domain/status` | Perubahan status tidak diizinkan untuk role itu |
| `AksesDitolakError` | `@/server/dal/aduan` | Operator atau petugas mengubah aduan milik OPD atau petugas lain, warga mencoba mengubah status, atau aduan tidak ada (untuk non-admin) |
| `AduanTidakDitemukanError` | `@/server/dal/aduan` | Admin atau sistem mengubah aduan yang tidak ada |
| `CatatanWajibError` | `@/server/dal/aduan` | Catatan wajib tapi kosong atau hanya spasi |
| `Error` biasa | – | `set.opdId` / `set.petugasId` wajib tapi kosong (lihat di atas) |

- **Catatan untuk frontend:** jangan panggil fungsi ini langsung dari halaman. Server action membungkusnya dengan `jalankanAksi` (lihat "Pola server action") dan memperbarui cache halaman publik.

### `ubahStatusAduanTx(tx, aktor, aduanId, ke, catatan?, set?, efek?)`: ubah status di transaksi pemanggil

- **Lokasi:** `src/server/dal/aduan.ts`. Internal DAL; bukan untuk frontend.
- **Input:** `tx: Transaksi` (dari `db.transaction`) lalu parameter yang sama persis dengan `ubahStatusAduan`. `ubahStatusAduan` kini hanya membungkusnya: `db.transaction((tx) => ubahStatusAduanTx(tx, ...))`.
- **Hasil:** tidak ada nilai kembalian; error (`TransisiTidakSahError`, `AksesDitolakError`, `AduanTidakDitemukanError`, `CatatanWajibError`) sama dengan `ubahStatusAduan`. Perubahan ikut transaksi pemanggil: bila pemanggil melempar error sesudahnya, status dan riwayat ikut dibatalkan.
- **Urutan kunci:** baris aduan dikunci (`for update`) paling dulu. Pemanggil yang perlu mengunci baris lain (bukti, tanggapan, aduan lain) melakukannya setelah memanggil fungsi ini, atau di `efek`.
- **Contoh:**

```ts
await db.transaction(async (tx) => {
  await ubahStatusAduanTx(tx, "sistem", aduanId, "selesai_terverifikasi");
  await tx.insert(notifikasi).values({ /* ... */ });
});
```

### Pola server action: `jalankanAksi`, `HasilAksi`, `idSchema`

Lokasi: `src/server/aksi.ts` (modul server biasa, bukan `"use server"`).

```ts
type HasilAksi<T = {}> = ({ ok: true } & T) | { ok: false; pesan: string };
jalankanAksi<T>(fn: () => Promise<T>): Promise<HasilAksi<{ data: T }>>;
const idSchema = z.string().uuid();
```

`jalankanAksi` menjalankan `fn` dan memetakan error domain ke pesan untuk pengguna. Error lain (bug) dilempar ulang.

| Error | `pesan` |
|---|---|
| `TransisiTidakSahError` | `Aksi ini tidak dapat dilakukan pada status aduan saat ini.` |
| `AksesDitolakError`, `AduanTidakDitemukanError` | `Aduan tidak ditemukan atau bukan wewenang Anda.` |
| `CatatanWajibError` | `Catatan wajib diisi untuk aksi ini.` |

Pola tiap server action: `requireRole(...)` sendiri, validasi input dengan zod (id memakai `idSchema`; skema input action ditaruh di `src/server/skema-aksi.ts`, bukan di file `"use server"`), lalu `jalankanAksi(() => ubahStatusAduan(...))`, dan `revalidateTag("aduan-publik", "max")` bila berhasil.

```ts
const id = idSchema.safeParse(input.id);
if (!id.success) return { ok: false, pesan: "Data tidak valid." };
const hasil = await jalankanAksi(() =>
  ubahStatusAduan({ sesi }, id.data, "dikerjakan", undefined, { petugasId }),
);
if (hasil.ok) revalidateTag("aduan-publik", "max");
return hasil.ok ? { ok: true } : hasil;
```

---

## Data publik

Status: **Tersedia** (`@/server/dal/publik`).

### Aturan umum data publik

- Tanpa login dan tanpa sesi. Tidak pernah ada `id`, nama, kontak, catatan, komentar, atau path penyimpanan foto; foto hanya berupa path route (di bawah), bukan signed URL.
- `ditolak` tidak tampil di mana pun (daftar, peta, detail, foto, aduan asal, laporan ulang).
- `menunggu_verifikasi` tampil penuh (deskripsi dan foto) dengan `belumTerverifikasi: true` dan label **"Belum terverifikasi"** (keputusan pemilik).
- Setiap fungsi punya varian `...TanpaCache` (untuk test). Fungsi ber-cache memakai tag `aduan-publik` + `cacheLife("minutes")` dan hanya menerima argumen yang sudah dinormalisasi, jadi ruang kunci cache dibatasi (bukan teks bebas), meski tetap kombinatorial (status x kategori x kecamatan x halaman x ukuran) dan bukan jaminan anti-banjir; rate limit tetap tugas CDN/WAF: status dari enum (tanpa `ditolak`), `kategoriId`/`kecamatanId` harus uuid yang benar-benar ada, `halaman` 1..1000 (di-cache hanya sampai halaman 20; sisanya langsung ke DB), `ukuran` 10/25/50/100. `limit` fungsi lain (`listAduanPublik`, `listTitikRawan`, `listPeringkatWilayah`) dipotong sebelum masuk kunci cache. Filter tidak valid mengembalikan hasil kosong (bukan error). Pencarian dengan kata kunci **tidak di-cache**.
- Cache ikut segar karena setiap aksi yang mengubah status/jumlah pelapor/penilaian/laporan ulang memanggil `revalidateTag("aduan-publik", "max")`.

### `listAduanPublik(limit)`: aduan terbaru untuk halaman tamu

- **Input:** `limit: number` (dipotong 1..2000).
- **Hasil:**

```ts
type AduanPublik = {
  kode: string;
  kategoriNama: string;
  status: StatusAduan;
  belumTerverifikasi: boolean;               // status === "menunggu_verifikasi"
  alamat: string | null;
  dibuatPada: Date;
  titik: { lat: number; lng: number };
  fotoUrl: string | null;                    // "/api/foto-publik/ADH-000042/sebelum" bila ada foto laporan, selain itu null
  deskripsi: string | null;                  // deskripsi laporan utama
};
```

- Terbaru dulu `(dibuat_pada, id)`. `fotoUrl` ada bila salah satu laporan aduan itu (bukan `ditolak`) punya `foto_path`, atau, untuk aduan ulang, bila aduan asalnya (rantai `aduan_asal_id` maks 5 tingkat, berhenti di aduan `ditolak`) punya; aturan sama dengan `fotoSebelumUrl` di detail, dalam satu query (`adaFotoSebelumPublikSql`). Berkas bisa saja tidak ada di storage (mis. data contoh `contoh/...`); route lalu 404, jadi **halaman wajib memakai placeholder**: `src={a.fotoUrl ?? FOTO_PLACEHOLDER}` dan `onError` yang menggantinya dengan `FOTO_PLACEHOLDER` (dari `@/lib/foto-tampilan`).

### `listPetaPublik({ status?, kategoriId?, kecamatanId? })`: titik peta

```ts
type TitikPeta = {
  kode: string; titik: { lat: number; lng: number }; status: StatusAduan; belumTerverifikasi: boolean;
  kategoriNama: string; tingkat: "kritis" | "tinggi" | "sedang" | "rendah"; jumlahPelapor: number;
  alamat: string | null; laporanUlang: number;
};
```

- Satu query, kolom terpilih saja, paling banyak **2000** aduan terbaru (bila lebih, yang lebih lama tidak muncul di peta). Ukuran JSON kira-kira 0,25 KB per titik, jadi sampai sekitar 500 KB.
- `tingkat` dari `tingkatPrioritas(skorPrioritas)` (`@/domain/prioritas`). `jumlahPelapor` = pelapor berbeda. `laporanUlang` = jumlah aduan ulang bukan `ditolak` yang menaut ke aduan ini.

### `cariAduanPublik({ cari?, status?, kategoriId?, kecamatanId?, halaman, ukuran })` → `{ item: AduanPublik[]; total: number }`

- `cari` cocok kode `ADH-nnnnnn` atau kode laporan `ADU-tttt-nnnn` persis (huruf besar/kecil bebas; kode `ADU-` mengarah ke aduannya), atau **alamat** (`ILIKE '%...%'`, wildcard `%`, `_`, `\` di-escape, minimal 3 karakter, teks dipotong 100 karakter). Kata kunci lebih pendek yang bukan kode = hasil kosong.
- Urut `(dibuat_pada, id)` terbaru dulu. `halaman` di luar jangkauan = `item: []` dengan `total` tetap. Dua query paralel (halaman dan hitung).
- Pencarian alamat memindai tabel `aduan` (tanpa indeks trigram) dan selalu dibatasi paginasi; ia sengaja tidak di-cache.

### `getAduanPublik(kode)` → `DetailAduanPublik | null`

```ts
type DetailAduanPublik = {
  kode: string; status: StatusAduan; label: string; belumTerverifikasi: boolean;
  kategoriNama: string; alamat: string | null; titik: { lat: number; lng: number };
  opd: { nama: string; singkatan: string } | null;
  keparahan: number; skorPrioritas: number; tingkat: TingkatPrioritas; jumlahPelapor: number;
  deskripsi: string | null; dibuatPada: Date;
  timeline: { ke: StatusAduan; dibuatPada: Date }[];     // urut (waktu, id); tanpa catatan dan pelaku
  fotoSebelumUrl: string | null;                         // "/api/foto-publik/<kode>/sebelum"
  fotoSesudahUrl: string | null;                         // "/api/foto-publik/<kode>/sesudah", hanya bila ada bukti lolos
  skorAi: number | null;                                 // keyakinan AI (persen) bukti lolos terakhir
  ringkasanTanggapan: { beres: number; belumBeres: number; rataBintang: number | null };
  aduanAsal: { kode: string; status: StatusAduan; label: string } | null;   // null bila tidak ada atau asal ditolak
  laporanUlang: { kode: string; status: StatusAduan; label: string; dibuatPada: Date }[]; // tanpa ditolak, maks 50
};
```

- Kode `ADH-` atau `ADU-` (huruf kecil dan spasi tepi ditoleransi). `ADU-` mengarah ke aduan laporan itu. `null` bila format salah, tidak ada, aduannya `ditolak`, atau laporan belum punya aduan (`menunggu_ai`).
- Cache: format kode divalidasi (regex) **sebelum** menyentuh cache. Hasil nyata hidup `minutes`; hasil `null` (kode tebakan) di-cache dengan umur `seconds` (kedaluwarsa 1 menit), jadi tebakan kode tidak menumpuk. Tidak ada pemeriksaan DB tambahan di jalur normal.
- `fotoSebelumUrl` bukan null bila foto laporan utama (atau pendukung tertua) aduan itu ada, atau, untuk aduan ulang tanpa foto, foto aduan asal (rantai maks. 5 tingkat, berhenti di aduan `ditolak`). Berkas bisa tidak ada di storage: pakai placeholder bila gambar gagal dimuat.

### `GET /api/foto-publik/[kode]/[jenis]`: foto publik

- `kode` = `ADH-nnnnnn` persis (huruf besar), `jenis` = `sebelum` | `sesudah`. Path foto dicari di server dari kode; klien tidak pernah memberi path.
- `sebelum`: foto laporan (lihat aturan `fotoSebelumUrl`); `sesudah`: foto bukti `lolos` terbaru. Foto mentah dari bucket privat diputar sesuai EXIF, dimuat dalam 1024x1024 (tanpa diperbesar), dikonversi ke WebP kualitas 80, dan **seluruh metadata (EXIF/GPS/ICC) dibuang** (`sharp`, `limitInputPixels` 50 MP, `failOn: "error"`).
- Sukses: `200`, `Content-Type: image/webp`, `Cache-Control: public, max-age=300, s-maxage=300`, `X-Content-Type-Options: nosniff` (juga pada 404). Foto bisa basi sampai sekitar 5 menit di browser/CDN setelah berubah (revalidasi tag tidak membersihkan cache CDN/browser).
- **URL kanonis saja, dicek pada URL MENTAH (tanpa decode)**: path harus byte-exact `/api/foto-publik/<kode>/<jenis>` (mis. `ADH-00012%30` = 404) dan query harus kosong atau hanya `nxtPkode=<kode>` / `nxtPjenis=<jenis>` (disisipkan Vercel; byte-exact, tiap kunci sekali, urutan bebas; `%6B`, huruf berbeda, duplikat, `&` kosong, atau parameter lain = 404 `no-store`). Catatan: Next membuang `?` kosong sebelum handler, jadi `/…/sebelum?` diperlakukan sama dengan tanpa `?` (paling banyak satu varian tambahan di CDN). Satu foto hanya punya satu URL sehingga tidak bisa dipakai menembus cache CDN
- Laporan berstatus `ditolak` tidak pernah menjadi sumber foto atau deskripsi publik, walau aduannya hidup. Semua kegagalan (kode/jenis salah, tidak ada, `ditolak`, tanpa foto, berkas tidak ada di storage, rusak atau bukan gambar, foto asal `ditolak`) = `404` `{ "pesan": "Foto tidak ditemukan." }` dengan `Cache-Control: no-store`, tanpa membedakan sebabnya. Gangguan storage sementara juga 404 (dicatat di log tanpa isi).
- Route dinamis (membaca `params` saat request), tidak ikut prarender Cache Components; cache lewat CDN memakai header di atas.
- Contoh pemakaian di halaman:

```tsx
const d = await getAduanPublik(kode);
<img src={d.fotoSebelumUrl ?? FOTO_PLACEHOLDER} alt="Sebelum" loading="lazy"
     onError={(e) => { e.currentTarget.src = FOTO_PLACEHOLDER; }} />
```

---

## Foto

Status: **Tersedia** (`@/server/foto`, hanya kode server).

**Tugas frontend sebelum unggah:** kompres foto ke **2 MB atau kurang** (JPEG atau WebP) dan **buramkan wajah** di foto. Server hanya memvalidasi, tidak mengompres dan tidak memburamkan.

Batas body server action dinaikkan ke 3 MB di `next.config.ts` (`experimental.serverActions.bodySizeLimit`), karena bawaan Next.js hanya 1 MB. Batas foto 2 MB tetap ditegakkan oleh `validasiFoto`.

### `validasiFoto(file)`: validasi foto dari form

- **Lokasi:** `src/server/foto.ts`. Dipanggil dari server action (misalnya `kirimLaporan`), bukan dari komponen client.
- **Input:**

| Field | Tipe | Aturan |
|---|---|---|
| `file` | `File \| null` | Dari `formData.get("foto")`. Boleh `null`. |

- Format dicek dari isi file (magic bytes), bukan nama atau `file.type`: JPEG diawali `FF D8 FF`, WebP berisi `RIFF` dan `WEBP`. PNG yang diberi nama `.jpg` ditolak.
- **Hasil:**

| Hasil | Kapan |
|---|---|
| `{ ok: true, foto: { data: Uint8Array, mimeType: "image/jpeg" \| "image/webp" } }` | Foto sah. `mimeType` diambil dari isi file. |
| `{ ok: false, pesan: "Foto wajib diunggah." }` | `file` `null` atau 0 byte |
| `{ ok: false, pesan: "Ukuran foto maksimal 2 MB." }` | Lebih dari 2 MB (2 MB pas masih diterima) |
| `{ ok: false, pesan: "Foto harus berformat JPEG atau WebP." }` | Isi file bukan JPEG atau WebP |

- **Contoh:**

```ts
const hasil = await validasiFoto(formData.get("foto") as File | null);
if (!hasil.ok) return { ok: false, pesan: hasil.pesan };
const path = await simpanFotoLaporan(hasil.foto);
```

### `simpanFotoLaporan` dan `hapusFotoLaporan`: internal server

Dipakai oleh `kirimLaporan`, tidak dipanggil frontend.

- `simpanFotoLaporan(foto, sekarang?): Promise<string>` menyimpan ke bucket privat `laporan` di path `{yyyy}/{mm}/{uuid}.jpg|webp` (tahun dan bulan menurut Asia/Jakarta) dan mengembalikan path. Path **tidak memuat id pelapor**, sehingga signed URL yang dilihat admin/operator/petugas tidak membocorkannya. Foto lama dengan path `{userId}/{uuid}.jpg` tetap terbaca (path disimpan apa adanya di `laporan.foto_path`). Melempar error jika upload gagal.
- `hapusFotoLaporan(path): Promise<void>` menghapus foto, untuk membatalkan jika penyimpanan laporan gagal. Melempar error jika gagal.

### Fungsi foto per bucket: internal server

`simpanFoto(bucket, foto, sekarang?)`, `hapusFoto(bucket, path)`, `unduhFoto(bucket, path)`, dan `urlFoto(bucket, paths)` di `src/server/foto.ts` adalah versi umum dari fungsi `...Laporan` di bawah. `bucket` bertipe `BucketFoto = "laporan" | "bukti"`. Perilaku identik (path `{yyyy}/{mm}/{uuid}.jpg|webp` menurut Asia/Jakarta, signed URL 600 detik, `FotoTidakDapatDibacaError` untuk foto hilang atau bukan JPEG/WebP). Bucket `bukti` dipakai untuk foto bukti perbaikan dan foto kendala petugas. `simpanFotoLaporan`, `hapusFotoLaporan`, `unduhFotoLaporan`, dan `urlFotoLaporan` tetap ada sebagai pembungkus bucket `laporan`. Tidak dipanggil frontend.

### `adalahPerangkatMobile(headers)`: internal helper

`src/lib/perangkat.ts`. Fungsi murni `adalahPerangkatMobile(headers: Headers): boolean`: `true` bila header `sec-ch-ua-mobile` bernilai `?1`, atau `user-agent` cocok `/Android|iPhone|iPad|iPod|Mobile/i`; selain itu (termasuk header kosong) `false`. Dipakai action kirim bukti (header dari `next/headers`); frontend tidak memanggilnya. Catatan: iPad dengan "Request Desktop Website" (mode desktop, User-Agent `Macintosh`, tanpa `sec-ch-ua-mobile`) tidak terdeteksi sebagai HP, jadi kirim bukti dari iPad mode desktop ditolak.

### `unduhFotoLaporan(path)`: internal (cron)

`unduhFotoLaporan(path): Promise<FotoValid>` mengunduh foto dari bucket `laporan`; `mimeType` ditentukan dari isi file (magic bytes). Melempar error jika unduhan gagal atau isinya bukan JPEG atau WebP. Melempar `FotoTidakDapatDibacaError` bila foto tidak ada atau bukan JPEG/WebP. Hanya dipakai cron `prosesLaporanMenungguAi`, tidak dipanggil frontend.

### `urlFotoLaporan(paths)`: internal (signed URL)

`urlFotoLaporan(paths: string[]): Promise<Record<string, string>>` membuat signed URL (berlaku 600 detik) untuk foto di bucket privat `laporan`. Kunci hasil = path; path yang gagal ditandatangani tidak ada di hasil, jadi tangani kunci yang hilang. `paths` kosong mengembalikan `{}`. Melempar error bila panggilan storage gagal; pemanggil di halaman admin/detail (`getDetailAduan`) dan `cekDuplikat` menangkapnya, mencatat log, dan menampilkan `fotoUrl: null` alih-alih menggagalkan halaman/aksi. Dipakai server (Server Component atau action) untuk menampilkan foto ke admin/operator/petugas; jangan simpan URL-nya karena kedaluwarsa.

---

## AI

Status: **Tersedia** (`@/server/ai/analisis-laporan`). **Server-only**: modul ini memakai kunci API Gemini dan tidak boleh diimpor dari komponen client. Frontend memakainya lewat action `analisisFoto` (lihat [Lapor (warga)](#lapor-warga)), yang membungkus hasilnya.

### `analisisFotoLaporan(foto)`: analisis foto untuk mengisi form laporan

**Lokasi:** `src/server/ai/analisis-laporan.ts`

**Input:** `foto: FotoValid` (hasil `validasiFoto`, lihat bagian Foto). Parameter kedua `deps` hanya untuk test (`generate`, `model`, `modelCadangan`, `apiKey`).

**Hasil:** tidak pernah melempar exception.

| `status` | Arti |
|---|---|
| `"ok"` | `hasil` berisi `HasilAi` yang sudah divalidasi |
| `"tidak_tersedia"` | AI tidak bisa dipakai, lihat `alasan`. Form tetap diisi manual oleh warga |

`HasilAi`:

| Field | Tipe | Arti |
|---|---|---|
| `relevan` | `boolean` | `false` bila foto selfie, buram atau gelap, tangkapan layar, atau bukan fasilitas umum. Penolakan diputuskan pemanggil, hasil tetap `status: "ok"` |
| `alasanTolak` | `string \| null` | Satu kalimat untuk warga bila `relevan = false`, selain itu `null` |
| `kategoriKode` | salah satu `KODE_KATEGORI` | Saran kategori untuk prefill |
| `jenisKerusakan` | `string` (1-60 karakter) | Frasa singkat, mis. "Lubang di badan jalan" |
| `keparahan` | `1 \| 2 \| 3 \| 4 \| 5` | 1 = kosmetik, 5 = membahayakan keselamatan |
| `deskripsi` | `string` (1-500 karakter) | 1-2 kalimat faktual, tanpa identitas orang |

Contoh `status: "ok"`:

```json
{
  "status": "ok",
  "hasil": {
    "relevan": true,
    "alasanTolak": null,
    "kategoriKode": "jalan_jembatan",
    "jenisKerusakan": "Lubang di badan jalan",
    "keparahan": 4,
    "deskripsi": "Terdapat lubang besar di badan jalan aspal yang berpotensi membahayakan pengendara."
  }
}
```

Nilai `alasan` pada `tidak_tersedia`:

| `alasan` | Arti |
|---|---|
| `tanpa_kunci` | `GEMINI_API_KEY` tidak diisi (kosong dianggap tidak ada). Gemini tidak dipanggil |
| `kuota` | Gemini membalas HTTP 429 atau `RESOURCE_EXHAUSTED` (kuota habis) |
| `error` | Kegagalan lain saat memanggil Gemini (jaringan, 5xx, dll.) |
| `waktu_habis` | Panggilan Gemini kena timeout atau abort (`TimeoutError`/`AbortError`, termasuk yang dibungkus `cause`). Pemanggil interaktif memperlakukannya sama seperti `error`; cron menunda tanpa menambah `percobaan_ai` |
| `format` | Balasan bukan JSON atau tidak lolos validasi skema (mis. kategori di luar 8 kode, keparahan di luar 1-5) |

Setiap kegagalan dicatat satu kali dengan `console.warn` tanpa isi foto. Model dibaca dari `GEMINI_MODEL` (bawaan `gemini-3.5-flash`). Bila model itu sibuk (503), kuotanya habis (429), galat sementara (500/504), atau lewat batas waktu, permintaan diulang dengan model di `GEMINI_MODEL_CADANGAN` (dipisah koma, bawaan `gemini-3.1-flash-lite,gemini-3.5-flash-lite,gemini-2.5-flash`) satu per satu; hasil gagal baru dikembalikan bila semuanya gagal. Batas waktu 10 detik per percobaan, dan percobaan baru tidak dimulai setelah 15 detik, jadi paling lama sekitar 25 detik. Untuk model `gemini-3*`, `thinkingLevel` diatur ke `LOW` agar respons cepat (lihat `opsiThinking`). Alasan `waktu_habis` juga berlaku untuk `bandingkanFotoLaporan` dan `bandingkanBukti`.

### `opsiThinking`, `adalahWaktuHabis`, `perluCadangan`, `panggilDenganCadangan`: internal (helper Gemini)

**Lokasi:** `src/server/ai/opsi-gemini.ts`. Server-only, dipakai `analisis-laporan`, `bandingkan-foto`, dan `bandingkan-bukti`; frontend tidak memanggilnya.

- `opsiThinking(model)`: `{ thinkingConfig: { thinkingLevel: LOW } }` bila nama model berawalan `gemini-3`, selain itu `{}`.
- `adalahWaktuHabis(e)`: `true` bila `name` error atau `cause.name`-nya `TimeoutError` atau `AbortError`.
- `perluCadangan(e)`: `true` untuk galat yang mungkin beres dengan model lain: status 429/500/503/504, pesan berisi `UNAVAILABLE`, `RESOURCE_EXHAUSTED`, `DEADLINE_EXCEEDED`, atau "high demand", dan waktu habis. Galat lain (400, kunci salah) `false`.
- `daftarCadangan(env, utama)`: ubah teks `GEMINI_MODEL_CADANGAN` menjadi daftar model, tanpa entri kosong, duplikat, atau model utama.
- `panggilDenganCadangan(utama, cadangan[], panggil, opsi?)`: jalankan `panggil(utama)`; bila gagal dan `perluCadangan` benar, catat `console.warn` lalu coba model cadangan berikutnya. Percobaan baru tidak dimulai setelah 15 detik sejak awal (`opsi.batasMulaiMs`). Galat lain, atau galat terakhir bila semua gagal, dilempar. Untuk mematikan cadangan, isi `GEMINI_MODEL_CADANGAN` sama dengan `GEMINI_MODEL`.

### `bandingkanFotoLaporan(fotoBaru, kandidat, deps?)`: internal (bandingkan foto dengan aduan serupa)

**Lokasi:** `src/server/ai/bandingkan-foto.ts`. **Internal**: hanya dipanggil `cekDuplikat`; frontend tidak memanggilnya.

**Input:** `fotoBaru: FotoValid`, `kandidat: Array<{ aduanId: string; foto: FotoValid }>`. `deps` hanya untuk test (`generate`, `model`, `modelCadangan`, `apiKey`). Satu panggilan Gemini berisi semua foto: "FOTO BARU", lalu "KANDIDAT 1 (aduanId: ...)", dst., masing-masing label teks diikuti fotonya. Prompt bahasa Indonesia: `sama` hanya bila kerusakan yang sama di lokasi yang sama.

**Hasil:** tidak pernah melempar. Tanpa kandidat: `{ status: "ok", hasil: [] }` tanpa memanggil AI.

| `status` | Arti |
|---|---|
| `"ok"` | `hasil: Array<{ aduanId, sama: boolean, keyakinan: number (0-1), alasan: string (maks 200) }>`, tepat satu per kandidat |
| `"tidak_tersedia"` | `alasan` sama seperti `analisisFotoLaporan` (`tanpa_kunci`, `kuota`, `error`, `waktu_habis`, `format`). `format` juga bila jumlah hasil tidak sama dengan jumlah kandidat, `aduanId` tidak dikenal atau ganda, `keyakinan` di luar 0-1, atau `alasan` lebih dari 200 karakter |

Timeout 10 detik per percobaan, dengan pindah ke model di `GEMINI_MODEL_CADANGAN` bila model sibuk atau lambat (dihitung `waktu_habis` bila percobaan terakhir habis waktu). Kegagalan dicatat satu kali dengan `console.warn` tanpa isi foto.

### `bandingkanBukti(sebelum, sesudah, deps?)`: internal (AI pembanding bukti)

**Lokasi:** `src/server/ai/bandingkan-bukti.ts`. **Internal / server-only**: dipanggil `prosesKirimBukti` (kirim bukti) dan cron `prosesBuktiMenungguAi`; frontend tidak memanggilnya.

**Input:** `sebelum: FotoValid` (foto warga), `sesudah: FotoValid` (foto bukti petugas). `deps` hanya untuk test (`generate`, `model`, `modelCadangan`, `apiKey`). Satu panggilan Gemini dengan dua foto berlabel teks "FOTO SEBELUM" dan "FOTO SESUDAH". Prompt bahasa Indonesia: `perbaikanTerlihat` hanya bila kerusakan spesifik di foto sebelum tampak diperbaiki di lokasi yang sama pada foto sesudah; beda sudut atau pencahayaan saja bukan editan.

**Hasil:** tidak pernah melempar.

| `status` | Arti |
|---|---|
| `"ok"` | `hasil: HasilBukti` (di bawah) |
| `"tidak_tersedia"` | `alasan` sama seperti `analisisFotoLaporan` (`tanpa_kunci`, `kuota`, `error`, `waktu_habis`, `format`). `format` juga bila `jenisIndikasi` tidak konsisten dengan `indikasiEditan` |

`HasilBukti` (`hasilBuktiSchema`):

| Field | Tipe | Aturan |
|---|---|---|
| `perbaikanTerlihat` | `boolean` | Kerusakan di foto sebelum tampak sudah diperbaiki di foto sesudah |
| `keyakinan` | `number` | 0 sampai 1 |
| `indikasiEditan` | `boolean` | Foto sesudah tampak memotret layar, tangkapan layar, editan, atau buatan AI |
| `jenisIndikasi` | `"tidak_ada" \| "foto_layar" \| "tangkapan_layar" \| "editan" \| "buatan_ai"` | `tidak_ada` bila dan hanya bila `indikasiEditan = false` |
| `catatan` | `string` | 1 sampai 200 karakter |

```json
{ "status": "ok", "hasil": { "perbaikanTerlihat": true, "keyakinan": 0.9, "indikasiEditan": false, "jenisIndikasi": "tidak_ada", "catatan": "Lubang sudah ditambal rata." } }
```

Timeout 10 detik per percobaan, dengan pindah ke model di `GEMINI_MODEL_CADANGAN` bila model sibuk atau lambat (dihitung `waktu_habis` bila percobaan terakhir habis waktu). Kegagalan dicatat satu kali dengan `console.warn` tanpa isi foto. Model dari `GEMINI_MODEL`.


### Kuota AI per akun (`src/server/kuota-ai.ts`)

Kunci Gemini memakai free tier yang kuotanya dibagi semua pengguna, jadi setiap akun **warga** dibatasi `KUOTA_AI_WARGA_PER_HARI` (20) panggilan AI per hari Asia/Jakarta (tabel `pemakaian_ai`, penghitung atomik per `profil_id` + tanggal; panggilan paralel tidak bisa melewati batas). Yang dihitung: `analisisFoto`, setiap perbandingan foto di `cekDuplikat`, dan analisis ulang di server saat `kirimLaporan` / dukung aduan. Satu laporan dengan AI biasanya memakai 2 sampai 3 jatah.

- `ambilKuotaAi(profilId, batas?, sekarang?)`: `true` bila jatah dipakai, `false` bila habis atau tabel gagal dibaca (fail closed).
- `denganKuotaAi(profilId, fn)`: membungkus `analisisFotoLaporan` / `bandingkanFotoLaporan`; jatah habis menghasilkan `{ status: "tidak_tersedia", alasan: "kuota" }` tanpa memanggil Gemini, sehingga alur isi manual yang sudah ada berjalan.
- `analisisFoto` dengan jatah habis mengembalikan `{ ok: true, ai: null, pesanAi: PESAN_KUOTA_AI }` ("Batas analisis AI harian akun Anda (20 kali) sudah tercapai. Silakan isi data laporan secara manual; analisis AI aktif lagi besok."). Tampilkan `pesanAi` seperti pesan AI mati.
- Petugas (bukti) dan cron tidak dikuota: akun petugas dibuat dinas dan bukti terbatas per tugas; cron dibatasi 10 analisis per run.

## Laporan (DAL)

Status: **Tersedia** (`@/server/dal/laporan`, `@/server/dal/pengaturan`). **Server-only.** Untuk Server Component (dipanggil frontend lewat `requireRole` + `<Suspense>`): `listLaporanSaya`, `getTimelineAduan`, `listAduanDekat`. Fungsi lain (`buatLaporanBaru`, `dukungAduan`, `hitungLaporanSejak`, `listLaporanMenungguAi`, `jadikanAduanDariLaporan`, `tolakLaporanMenungguAi`, `catatPercobaanAiGagal`, `denganKunciCronAi`) internal: dipanggil oleh action `kirimLaporan` (lewat `prosesKirimLaporan`) dan cron, yang juga memanggil `revalidateTag("aduan-publik", "max")` setelah aduan dibuat atau skornya berubah.

### `buatLaporanBaru(sesi, input)`: buat laporan dan aduan (AI opsional)

Input `InputLaporan`:

| Field | Tipe | Aturan |
|---|---|---|
| `fotoPath` | `string` | Path dari `simpanFotoLaporan` |
| `titik` | `{ lat, lng }` | Titik GPS |
| `alamat` | `string \| null` | Alamat teks |
| `deskripsi` | `string` | Pilihan warga |
| `kategoriKode` | `KodeKategori` | Pilihan warga (bisa hasil edit dari saran AI) |
| `keparahan` | `1 \| 2 \| 3 \| 4 \| 5` | Pilihan warga |
| `hasilAi` | `HasilAi \| null` | `null` bila isi manual atau AI tidak tersedia. Hanya disimpan sebagai catatan, tidak menentukan apakah aduan dibuat |

Hasil: `{ laporanKode: string; aduan: { id: string; kode: string } }`. `aduan` tidak pernah `null`. Satu transaksi.

- **Penelepon wajib menolak `hasilAi.relevan === false` sebelum memanggil fungsi ini.** `buatLaporanBaru` membuat aduan untuk setiap panggilan, tanpa memeriksa `relevan`.
- Selalu (dengan atau tanpa `hasilAi`): membuat aduan `menunggu_verifikasi` (kode `ADH-000123`), riwayat `null → menunggu_verifikasi` oleh sistem, laporan `utama`/`jadi_aduan`, lalu menghitung skor prioritas.
- `alamat` disimpan di kolom `laporan.alamat` (juga di `dukungAduan`).
- `hasilAi` `null` tidak lagi membuat laporan `menunggu_ai`: laporan manual langsung jadi aduan dengan kategori dan keparahan pilihan warga.
- `hasil_ai` `null` pada laporan `utama` berarti AI tidak pernah menganalisis foto itu (isi manual, atau AI tidak tersedia saat kirim). Laporan Masuk admin menampilkan "Tanpa analisis AI — periksa foto" (juga bila `relevan` tidak ada, mis. setelah koreksi jenis kerusakan oleh admin); admin yang menyaring fotonya.
- Kode laporan `ADU-2026-0391` (tahun Asia/Jakarta) dari sequence, aman untuk permintaan serentak. Tidak ada `pesan`; error tak terduga dilempar sebagai exception.

### `dukungAduan(sesi, aduanId, input)`: "Saya juga mengalami"

`input` adalah `InputLaporan` tanpa `kategoriKode`, ditambah `keparahan?: 1-5 | null` opsional. Kategori laporan pendukung mengikuti aduan yang didukung. `keparahan` disimpan ke kolom `laporan.keparahan` dan `hasilAi` (dari `prosesKirimLaporan`: `{ sumber: "pelapor", jenisKerusakan }` bila warga memilih jenis, selain itu `null`), sehingga panel admin laporan pendukung menampilkan jenis dan keparahan isian warga. Aduan dikunci selama transaksi.

| Hasil | Kondisi |
|---|---|
| `{ ok: true, laporanKode, aduanKode }` | Laporan `pendukung`/`digabung` dibuat, skor dihitung ulang |
| `{ ok: false, pesan: "Aduan ini sudah tidak menerima dukungan." }` | Aduan tidak ada, atau status `ditolak`, `selesai`, `selesai_terverifikasi` |
| `{ ok: false, pesan: "Lokasi Anda terlalu jauh dari aduan ini." }` | Jarak titik ke aduan lebih dari `pengaturan.radius_duplikat_m` (20 m) |
| `{ ok: false, pesan: "Anda sudah melaporkan aduan ini." }` | Warga sudah punya laporan pada aduan itu |

### `listAduanDekat(titik, radiusM)`: aduan di sekitar titik (cek duplikat)

Dipakai Server Component/action form lapor setelah warga memilih lokasi, untuk menawarkan "Saya juga mengalami". Pakai `requireRole("warga")` di halaman; fungsi ini tidak membatasi role dan tidak memuat identitas pelapor.

- Input: `titik: { lat, lng }`, `radiusM: number` (meter; pakai `radiusDuplikatM` dari `bacaPengaturan`, bawaan 20).
- Hasil: `AduanDekat[]`, hanya status aktif (bukan `ditolak`, `selesai`, `selesai_terverifikasi`), urut jarak terdekat. Kosong jika tidak ada.

```json
[
  { "id": "5b1c...", "kode": "ADH-000042", "kategoriNama": "Jalan & Jembatan", "status": "menunggu_verifikasi",
    "alamat": "Jl. Pandanaran", "jarakM": 6.4, "jumlahPelapor": 3 }
]
```

```tsx
await requireRole("warga");
const dekat = await listAduanDekat({ lat, lng }, radiusDuplikatM);
```

### `listLaporanSaya(sesi)`: halaman Laporanku

Hanya laporan milik `sesi.id`, terbaru dulu, maksimal 100. Panggil dari Server Component setelah `const sesi = await requireRole("warga")`.

- Hasil: `LaporanSaya[]`. `aduan` bernilai `null` untuk laporan `menunggu_ai` atau `ditolak`. **Catatan frontend:** `menunggu_ai` (dan `menungguAi: true` dari `kirimLaporan`) kini hanya muncul pada data lama; laporan baru selalu langsung punya aduan, jadi tidak perlu membuat alur UI baru untuk status itu. `alasanTolak` terisi hanya untuk `ditolak`. `statusLaporan`: `menunggu_ai`, `menunggu_verifikasi`, `digabung`, `jadi_aduan`, `ditolak`. `peran`: `utama` atau `pendukung`.

```json
[
  { "kode": "ADU-2026-0391", "peran": "utama", "statusLaporan": "jadi_aduan", "alasanTolak": null,
    "dibuatPada": "2026-11-28T08:15:00.000Z",
    "aduan": { "id": "5b1c...", "kode": "ADH-000042", "status": "didisposisikan", "kategoriNama": "Jalan & Jembatan", "alamat": "Jl. Pandanaran" } },
  { "kode": "ADU-2026-0392", "peran": "utama", "statusLaporan": "menunggu_ai", "alasanTolak": null,
    "dibuatPada": "2026-11-28T08:20:00.000Z", "aduan": null }
]
```

### `getTimelineAduan(sesi, aduanId)`: timeline status satu aduan

Panggil dari halaman detail aduan warga (`requireRole("warga")`). Cakupan memakai `getAduan`: hasil `null` jika aduan tidak ada atau bukan milik warga itu (tampilkan `notFound()`). Validasi `aduanId` sebagai uuid dulu.

- Hasil: `LangkahTimeline[]` urut lama ke baru; langkah pertama `dari: null`. `olehRole` adalah role pelaku (`null` = sistem); id dan nama pelaku tidak pernah ikut.
- **Catatan untuk warga disaring di server (allowlist `catatanTimelineWarga`, `src/domain/timeline-warga.ts`; sejak 07B).** Untuk `sesi.role = "warga"` hanya dua catatan yang dipertahankan: alasan penolakan oleh admin (`ke = ditolak`) dan penggabungan, yang dipotong menjadi "Digabung ke ADH-…" (catatan admin setelah kode dibuang). Semua yang lain menjadi `null` (antarmuka memakai teks bawaan): alasan operator mengembalikan disposisi, catatan disposisi/penugasan, catatan foto ulang admin, catatan petugas, dan catatan lain (bisa memuat nama atau nomor kontak orang dinas). Role lain (admin lewat `getDetailAduan`) menerima catatan utuh.

### `getAduanWargaByKode(sesi, kode)`: aduan milik warga menurut kode (`@/server/dal/aduan`)

Menggantikan memuat daftar publik 100 item untuk halaman `/warga/aduan/[kode]`. Menerima kode aduan (`ADH-…`) atau kode laporan milik warga itu (`ADU-…`), tanpa pandang huruf dan spasi tepi. Cakupan sama dengan `getAduan` untuk warga (hanya aduan yang punya laporan miliknya); role selain warga, kode tak dikenal, atau milik orang lain: `null`. Hasil `AduanRingkas`. Satu query.

```json
[
  { "dari": null, "ke": "menunggu_verifikasi", "catatan": null, "olehRole": null, "dibuatPada": "2026-11-28T08:15:00.000Z" },
  { "dari": "menunggu_verifikasi", "ke": "didisposisikan", "catatan": "Diteruskan ke Dinas PU", "olehRole": "operator", "dibuatPada": "2026-11-28T09:02:00.000Z" }
]
```

### `listLaporanMenungguAi(limit)` dan `jadikanAduanDariLaporan(laporanId, hasil)`: internal (cron)

Bukan untuk frontend. Dipakai cron (`prosesLaporanMenungguAi`) untuk memproses laporan yang tersimpan saat AI tidak tersedia.

- `listLaporanMenungguAi(limit)`: laporan `menunggu_ai`, urut `percobaan_ai` terkecil lalu terlama (laporan baru tidak kelaparan oleh yang berulang gagal), `{ id, kode, fotoPath, pelaporId, titik, alamat, deskripsi }`. `alamat` adalah alamat teks yang disimpan warga pada laporan.
- `jadikanAduanDariLaporan(laporanId, hasil: HasilAi)`: satu transaksi, laporan dikunci `for update`.

| Hasil | Kondisi |
|---|---|
| `{ aduanKode }` | `hasil.relevan` true: aduan `menunggu_verifikasi` + riwayat dibuat, laporan `jadi_aduan`, `hasil_ai` disimpan. Kategori dan keparahan dari kolom laporan (pilihan warga), bukan dari AI (AI hanya cadangan bila kolom null). Alamat aduan diambil dari `laporan.alamat`. Juga dikembalikan bila laporan sudah punya aduan |
| `{ ditolak: true }` | `hasil.relevan` false: laporan `ditolak` + `alasan_tolak = hasil.alasanTolak`, atau "Foto tidak menunjukkan kerusakan fasilitas umum." bila AI tidak menulis alasan. Juga dikembalikan bila laporan sudah `ditolak` |

Idempoten: laporan yang sudah tidak `menunggu_ai` tidak diubah. Laporan tidak ada: exception. Pemanggil menjalankan `revalidateTag("aduan-publik", "max")` bila hasilnya `aduanKode`.

`catatPercobaanAiGagal(laporanId): Promise<number | null>`: internal (cron). Menambah `percobaan_ai` satu dan mengembalikan nilai baru; `null` bila laporan bukan `menunggu_ai`.

`tolakLaporanMenungguAi(laporanId, alasan): Promise<boolean>`: internal (cron). Menolak laporan `menunggu_ai` dengan `alasan`; `false` bila laporan sudah bukan `menunggu_ai` (idempoten).

`denganKunciCronAi(fn)`: internal. Menjalankan `fn` dalam transaksi yang memegang kunci advisory `pg_try_advisory_xact_lock`; mengembalikan `null` tanpa menjalankan `fn` bila run cron lain sedang berjalan.

### `hitungUlangSkor(tx, aduanId)`: internal

Menghitung dan menyimpan `aduan.skor_prioritas` (keparahan, faktor lokasi penting, jumlah laporan, umur) dengan bobot dari `bacaPengaturan`. Mengembalikan skor 0–100. Harus dipanggil di dalam transaksi.

**Faktor lokasi** = `max(lokasi_penting.tambahan_skor)` dari lokasi penting yang radiusnya mencakup aduan, ÷ 30 (0 bila tidak ada; dua lokasi tumpang tindih 10 dan 15 menghasilkan 15/30). Satu sumber SQL: `faktorLokasiSql(lokAduan)` (prefilter GiST `&&` + `ST_Expand` dengan radius terbesar x 1,01, lalu `ST_DWithin` geography), dipakai `hitungUlangSkor` dan `hitungUlangSkorAktif`. Jalur aduan baru, dukung, gabung, koreksi, dan pengaturan semuanya lewat fungsi ini.

### `hitungUlangSkorAktif(tx)`: internal

Satu `UPDATE ... FROM` untuk semua aduan aktif (status di luar `STATUS_NONAKTIF`: `ditolak`, `selesai`, `selesai_terverifikasi`) dengan bobot terkini dan rumus identik dengan `hitungSkorPrioritas` (umur dalam hari saat dihitung). Hanya menulis baris yang skornya berubah; mengembalikan jumlah baris yang berubah (bukan jumlah aduan aktif). Urutan: `pg_advisory_xact_lock(hashtext('aduhai:hitung-ulang-skor'))` (serialkan hitung ulang massal), lalu `select id ... order by id for no key update` pada aduan aktif (bentrok dengan `for update` yang dipakai semua penulis aduan, jadi dukung/gabung/koreksi selesai dulu, tetapi tidak memblokir sisipan anak yang hanya menahan `for key share` lewat FK; `gabungkanAduan` mengunci sumber dan tujuan dalam urutan id yang sama, jadi tanpa deadlock), lalu bobot dibaca, lalu UPDATE. `simpanPengaturan` dan fungsi lokasi memetakan deadlock/serialisasi (40P01/40001) ke `{ ok: false, pesan: "Data sedang diubah. Coba lagi." }`. Dipanggil dalam transaksi yang sama dengan `simpanPengaturan` (bila kunci `bobot*` berubah; hasil di `skorDihitungUlang`) dan dengan `tambahLokasiPenting`/`ubahLokasiPenting`/`hapusLokasiPenting` (hasil `dihitungUlang`).

### `hitungLaporanSejak(sesi, sejak)`: anti-spam

Mengembalikan `number`, jumlah laporan warga itu sejak `sejak` (`Date`). Batas 10 laporan per 60 menit ditegakkan oleh `kirimLaporan`. Laporan ulang otomatis dari penilaian "belum beres" tidak dihitung dan tidak diblokir batas ini (sudah dibatasi satu penilaian per aduan): dikenali dari `tanggapan.laporan_id` dengan `dibuat_pada` yang sama persis (satu transaksi). Laporan biasa yang kemudian ditunjuk penilaian tetap dihitung.

### `buatAduanDenganLaporanTx`, `tambahPendukungTx`, `laporanWargaDiAduanTx`: internal (transaksi pemanggil)

Dipakai bersama oleh `buatLaporanBaru`, `dukungAduan`, dan `catatTanggapan`. `fotoPath` boleh `null`.

| Fungsi | Hasil |
|---|---|
| `buatAduanDenganLaporanTx(tx, data)` | `{ laporan: { id, kode }, aduan: { id, kode } }`: laporan `utama`/`jadi_aduan`, aduan `menunggu_verifikasi`, riwayat sistem, skor. `kecamatanId`/`aduanAsalId`/`jenisUlang` hanya untuk laporan ulang (`jenisUlang` bawaan `belum_beres`; `buatLaporanBaru` mengisi `otomatis`) |
| `tambahPendukungTx(tx, data)` | `{ id, kode }`: laporan `pendukung`/`digabung` dan skor. Pemanggil sudah mengunci aduan dan memastikan warga belum melapor |
| `laporanWargaDiAduanTx(tx, aduanId, wargaId)` | id laporan warga itu pada aduan, atau `null` |

```ts
const { aduan, laporan } = await buatAduanDenganLaporanTx(tx, { pelaporId, kategoriId, keparahan: 4, lokasi, alamat, deskripsi, fotoPath: null, hasilAi: null, aduanAsalId });
```

### `bacaPengaturan(klien?)`: internal

Mengembalikan `{ radiusDuplikatM, radiusBuktiM, akurasiGpsMaksM, ambangKeyakinanAi, masaTanggapanHari, batasFotoUlangHari: number; bobot: BobotPrioritas }` dari tabel `pengaturan`. Jika baris tidak ada: `20`, `30`, `50`, `0.75`, `14` (`masa_tanggapan_hari`), `3` (`batas_foto_ulang_hari`, target foto ulang = hari ini + 3 hari), dan `BOBOT_BAWAAN`. `klien` opsional (`db` atau `tx`).

```ts
// Hanya di dalam server action
const hasil = await buatLaporanBaru(sesi, { ...input, hasilAi });
if (hasil.aduan) revalidateTag("aduan-publik", "max");
```

---

### Deteksi laporan serupa (DAL, internal)

Lokasi: `src/server/dal/duplikat.ts`. Dipanggil `cekDuplikat` dan `kirimLaporan`; bukan untuk frontend.

- `listKandidatSerupa(titik, kategoriKode, radiusM, limit = 3)`: aduan **aktif** (bukan `ditolak`/`selesai`/`selesai_terverifikasi`) dengan **kategori sama** dalam `radiusM`, urut jarak. Hasil `Array<{ aduanId, kode, status, alamat, jarakM, jumlahPelapor, fotoPath: string | null }>` (`jumlahPelapor` = jumlah pelapor berbeda); `fotoPath` = foto laporan utama. Tanpa identitas pelapor. (`listAduanDekat` di atas tetap ada, hanya berdasar lokasi, tanpa kategori.)
- `simpanCekKemiripan(pelaporId, fotoSha256, hasil[], batchId?)`: simpan hasil AI per kandidat ke `cek_kemiripan`; satu panggilan AI = satu `batch_id` (bawaan uuid baru).
- `listCekKemiripanBerlaku(pelaporId, fotoSha256)`: penilaian terbaru per aduan dalam 60 menit terakhir (`Map<aduanId, { aduanId, sama, keyakinan, alasan }>`), untuk pemakaian ulang.
- `hitungPanggilanAi(pelaporId)` dan `MAKS_PANGGILAN_AI_PER_JAM` (20): jumlah `batch_id` berbeda milik pelapor dalam 60 menit terakhir dan batasnya.
- `catatKandidatDuplikat(pelaporId, fotoSha256, aduanBaruId, sekarang?)`: baca `cek_kemiripan` milik pelapor + hash itu dalam 60 menit terakhir dengan `sama = true` dan `keyakinan >= 0,7`, lalu insert `kandidat_duplikat` (`terbuka`; pasangan yang sudah ada diabaikan). Mengembalikan jumlah baris baru. Dipanggil `prosesKirimLaporan` hanya setelah **aduan baru** dibuat (bukan jalur dukung, bukan laporan `menunggu_ai`); kegagalan hanya dicatat di log dan tidak menggagalkan kirim.

Penilaian AI tidak pernah datang dari klien: `kirimLaporan` tidak punya field semacam itu. Server mencocokkan lewat hash SHA-256 foto yang sama dengan yang dicek `cekDuplikat`.

## Lapor (warga)

Status: **Tersedia**. Server action di `@/app/warga/lapor/actions` (`"use server"`), logika di `@/server/lapor/kirim` dan `@/server/lapor/proses-ai`. Semua action memanggil `requireRole("warga")` sendiri (bukan warga: redirect).

**Urutan pemanggilan dari halaman lapor:**

1. Warga memilih atau memotret foto (kompres ke 2 MB atau kurang, buramkan wajah, di sisi klien) dan mengambil lokasi GPS.
2. `analisisFoto(formData)` dengan field `foto`: hasilnya dipakai untuk mengisi awal form (kategori, keparahan, deskripsi). Foto belum disimpan.
3. Warga mengisi atau mengedit form. Setelah foto, lokasi, dan kategori sudah final (bukan setiap kali pin atau kategori berubah; tunggu pengguna berhenti mengubah, mis. debounce, atau panggil saat pindah ke langkah berikutnya), panggil `cekDuplikat(formData)` **sekali**. Ada batas 20 panggilan AI per pelapor per 60 menit (lihat `cekDuplikat`); hasil untuk foto yang sama dipakai ulang 60 menit tanpa memanggil AI lagi. Panggil `cekDuplikat(formData)` dengan `foto`, `lat`, `lng`, `kategoriKode`. Bila ada kandidat, tampilkan fotonya, penilaian AI (`ai`), dan pilihan "Saya juga mengalami" (kirim `dukungAduanId = aduanId`) atau "Laporan saya berbeda" (kirim biasa tanpa `dukungAduanId`).
4. `kirimLaporan(state, formData)` dengan seluruh field form, termasuk foto yang **sama persis** dengan yang dicek. Server menganalisis ulang foto, hasil AI dari klien tidak dipercaya. Bila warga memilih "berbeda" padahal AI menilai `sama` dengan keyakinan >= 0,7, server mencatat kandidat duplikat untuk admin.

> **Perubahan signature:** `cekDuplikat` dulu `cekDuplikat({ lat, lng })` dan mengembalikan `{ ok: true, aduan: AduanDekat[] }`. Sekarang `cekDuplikat(formData: FormData)` dan mengembalikan `{ ok: true, kandidat, pesanAi }`. Pemanggil lama harus diganti.

### `analisisFoto(formData)`: analisis foto untuk mengisi form

- **Input:** field `foto` (File). Aturan sama dengan `validasiFoto`.
- **Hasil:**

| Hasil | Kapan |
|---|---|
| `{ ok: true, ai: { kategoriKode, jenisKerusakan, keparahan, deskripsi }, pesanAi: null }` | AI menilai foto relevan. Isi form dengan `ai` |
| `{ ok: true, ai: null, pesanAi: "Analisis otomatis sedang tidak tersedia. Silakan isi data laporan secara manual." }` | AI tidak tersedia (kuota, error, waktu habis, tanpa kunci). Tampilkan `pesanAi`, form diisi manual, kirim dengan `dariAi=false`. Laporan manual tetap langsung jadi aduan |
| `{ ok: false, pesan }` | `pesan` dari `validasiFoto` (lihat bagian Foto), atau alasan AI menolak foto, atau "Foto tidak menunjukkan kerusakan fasilitas umum." bila AI tidak menulis alasan |

### `cekDuplikat(formData)`: aduan serupa di sekitar lokasi + penilaian AI

- **Input (field form):** `foto` (File, aturan `validasiFoto`), `lat` (-90..90), `lng` (-180..180), `kategoriKode` (salah satu `KODE_KATEGORI`). Logika di `prosesCekDuplikat` (`src/server/lapor/cek-duplikat.ts`).
- **Alur:** validasi, `listKandidatSerupa` (aduan aktif sekategori dalam `radius_duplikat_m`, maks 3), unduh foto kandidat (yang gagal diunduh tidak dibandingkan, tetap ditampilkan dengan `ai: null`), satu panggilan `bandingkanFotoLaporan`, simpan ke `cek_kemiripan` (hash SHA-256 foto, satu `batch_id` per panggilan AI), gabungkan. Tanpa kandidat AI tidak dipanggil.
- **Hemat AI:** (1) *Pemakaian ulang*: sebelum memanggil AI, penilaian `cek_kemiripan` milik pelapor + hash foto yang sama dalam 60 menit terakhir (terbaru per aduan) dipakai ulang. AI hanya dipanggil untuk kandidat yang belum punya penilaian (bila semua sudah ada, tidak ada panggilan AI). (2) *Batas*: maks 20 panggilan AI per pelapor per 60 menit (dihitung dari `batch_id` berbeda). Bila batas tercapai dan masih ada kandidat yang perlu dinilai, tidak ada panggilan AI, semua `ai` bernilai `null`, dan `pesanAi` = "Batas perbandingan foto otomatis tercapai. Coba lagi nanti." Batas dicek sebelum panggilan, jadi permintaan bersamaan bisa melampaui sedikit.
- **Hasil:**

| Hasil | Kapan |
|---|---|
| `{ ok: true, kandidat: [], pesanAi: null }` | Tidak ada aduan serupa |
| `{ ok: true, kandidat, pesanAi: null }` | Ada kandidat dan AI menilai semuanya |
| `{ ok: true, kandidat, pesanAi: "Perbandingan foto otomatis sedang tidak tersedia." }` | AI tidak tersedia (kuota, error, tanpa kunci, format salah), tidak ada foto kandidat yang bisa diunduh, atau penilaian gagal disimpan. Semua `ai` bernilai `null`; warga tetap boleh mendukung atau melapor baru |
| `{ ok: true, kandidat, pesanAi: "Batas perbandingan foto otomatis tercapai. Coba lagi nanti." }` | Pelapor sudah 20 panggilan AI dalam 60 menit. Semua `ai` bernilai `null` |
| `{ ok: false, pesan: "Lokasi tidak valid." }` | `lat`/`lng` bukan angka atau di luar rentang |
| `{ ok: false, pesan: "Kategori tidak dikenal." }` | `kategoriKode` bukan salah satu 8 kode |
| `{ ok: false, pesan }` | `pesan` dari `validasiFoto`: "Foto wajib diunggah.", "Ukuran foto maksimal 2 MB.", "Foto harus berformat JPEG atau WebP." |

`kandidat[]` = `{ aduanId, kode, status, alamat, jarakM, jumlahPelapor, fotoUrl: string | null, ai: { sama: boolean, keyakinan: number (0-1), alasan: string } | null }`. `fotoUrl` adalah signed URL 600 detik. Urutan terdekat dulu, maks 3.

```json
{ "ok": true, "pesanAi": null, "kandidat": [
  { "aduanId": "5b1c...", "kode": "ADH-000042", "status": "menunggu_verifikasi", "alamat": "Jl. Pandanaran",
    "jarakM": 6.4, "jumlahPelapor": 3, "fotoUrl": "https://.../laporan/...jpg?token=...",
    "ai": { "sama": true, "keyakinan": 0.9, "alasan": "Lubang yang sama di depan toko." } } ] }
```

Pakai `kandidat[].aduanId` sebagai `dukungAduanId` pada `kirimLaporan`. Setiap pemanggilan dengan kandidat memakai satu panggilan Gemini; panggil saat foto, lokasi, atau kategori berubah, bukan setiap ketukan.

### `kirimLaporan(state, formData)`: kirim laporan

Dipakai dengan `useActionState`. Pemanggilan tanpa `useActionState` cukup mengirim `null` sebagai `state`.

- **Input (field form):**

| Field | Tipe | Aturan |
|---|---|---|
| `foto` | File | JPEG atau WebP, maks 2 MB |
| `lat`, `lng` | angka (string) | `lat` -90..90, `lng` -180..180 |
| `alamat` | string | Maks 300 karakter, boleh kosong |
| `deskripsi` | string | 10 sampai 500 karakter (spasi di awal dan akhir dibuang). Wajib di semua jalur, termasuk dukung |
| `kategoriKode` | string | Salah satu dari 8 kode kategori. **Wajib kecuali `dukungAduanId` diisi** (jalur dukung mengabaikannya) |
| `keparahan` | angka (string) | Bilangan bulat 1 sampai 5. **Wajib kecuali `dukungAduanId` diisi**; pada jalur dukung nilai sah tetap disimpan, nilai tidak sah dianggap kosong |
| `dukungAduanId` | uuid | Opsional. Isi bila warga memilih "Saya juga mengalami" |
| `dariAi` | `"true"` | Kirim `"true"` bila `analisisFoto` mengembalikan `ai` (server analisis ulang untuk memeriksa relevansi). Selain itu server tidak memanggil AI, dan laporan tetap langsung jadi aduan |

- **Urutan pemeriksaan:** batas 10 laporan per jam, validasi field, validasi foto, simpan foto, lalu dukung aduan atau buat laporan. Bila `dukungAduanId` diisi dan `dariAi` `"true"`, server menjalankan pemeriksaan relevansi AI yang sama sebelum mendukung; foto tidak relevan ditolak (foto dihapus), AI tidak tersedia tidak menghalangi dukungan.
- **Hasil:**

| Hasil | Kapan |
|---|---|
| `{ ok: true, laporanKode, aduanKode: "ADH-000123", menungguAi: false }` | Aduan baru dibuat (dengan AI yang menilai relevan, AI tidak tersedia, atau isi manual), atau dukungan pada aduan berhasil (`aduanKode` aduan itu) |
| `{ ok: true, laporanKode, aduanKode: null, menungguAi: true }` | **Tidak lagi terjadi untuk laporan baru**: `menungguAi` selalu `false`. Bentuk ini hanya tersisa di tipe untuk data lama; tidak perlu cabang UI khusus |
| `{ ok: false, pesan: "Batas 10 laporan per jam tercapai. Coba lagi nanti." }` | 10 laporan atau lebih dalam 60 menit terakhir |
| `{ ok: false, pesan: "Lokasi tidak valid." }` | `lat` atau `lng` salah atau bukan angka |
| `{ ok: false, pesan: "Alamat maksimal 300 karakter." }` | Alamat terlalu panjang |
| `{ ok: false, pesan: "Deskripsi 10–500 karakter." }` | Deskripsi di luar rentang |
| `{ ok: false, pesan: "Kategori tidak dikenal." }` | `kategoriKode` bukan salah satu dari 8 kode |
| `{ ok: false, pesan: "Keparahan harus 1–5." }` | Bukan bilangan bulat 1 sampai 5 |
| `{ ok: false, pesan: "Aduan yang dipilih tidak valid." }` | `dukungAduanId` bukan uuid |
| `{ ok: false, pesan }` dari `validasiFoto` | "Foto wajib diunggah.", "Ukuran foto maksimal 2 MB.", "Foto harus berformat JPEG atau WebP." |
| `{ ok: false, pesan }` alasan AI | AI menilai foto tidak relevan saat dianalisis ulang (juga pada jalur dukung). `pesan` = alasan AI, atau "Foto tidak menunjukkan kerusakan fasilitas umum." bila AI tidak menulis alasan. Foto dihapus |
| `{ ok: false, pesan: "Gagal menyimpan foto. Coba lagi." }` | Penyimpanan foto ke storage gagal |
| `{ ok: false, pesan: "Aduan ini sudah tidak menerima dukungan." }` | Aduan yang didukung sudah ditolak, selesai, atau tidak ada. Foto dihapus |
| `{ ok: false, pesan: "Lokasi Anda terlalu jauh dari aduan ini." }` | Titik di luar radius duplikat dari aduan |
| `{ ok: false, pesan: "Anda sudah melaporkan aduan ini." }` | Warga sudah punya laporan pada aduan itu |

Error tak terduga (misalnya database mati) dilempar sebagai exception setelah foto dihapus. Setelah setiap laporan sukses (aduan baru, dukungan, atau masih menunggu AI; semuanya mengubah total laporan statistik), action memanggil `revalidateTag("aduan-publik", "max")`.

- **Contoh:**

```tsx
"use client";
import { useActionState } from "react";
import { kirimLaporan } from "@/app/warga/lapor/actions";

export function FormLapor({ dariAi }: { dariAi: boolean }) {
  const [hasil, kirim, proses] = useActionState(kirimLaporan, null);
  return (
    <form action={kirim}>
      <input type="file" name="foto" accept="image/jpeg,image/webp" required />
      <input type="hidden" name="lat" value="-7.0074" />
      <input type="hidden" name="lng" value="110.4237" />
      <input name="alamat" />
      <textarea name="deskripsi" minLength={10} maxLength={500} required />
      <select name="kategoriKode"><option value="jalan_jembatan">Jalan dan jembatan</option></select>
      <input type="number" name="keparahan" min={1} max={5} defaultValue={3} />
      <input type="hidden" name="dariAi" value={String(dariAi)} />
      <button disabled={proses}>Kirim</button>
      {hasil?.ok === false && <p role="alert">{hasil.pesan}</p>}
      {hasil?.ok === true && (
        <p>{hasil.menungguAi ? "Laporan diterima, menunggu verifikasi otomatis." : `Aduan ${hasil.aduanKode}`}</p>
      )}
    </form>
  );
}
```

Catatan: input file tidak bisa diisi ulang setelah action selesai; simpan `File` di state klien bila foto perlu dikirim ulang.

### `prosesLaporanMenungguAi(limit, deps)` dan route cron: internal

- **Lokasi:** `@/server/lapor/proses-ai` dan `GET /api/cron/proses-ai`. Bukan untuk frontend.
- **Bentuk respons:** route menjalankan tiga tahap berurutan dan menjawab `{ tanggapan: { diproses, ditutup, gagal }, laporan: { diproses, jadiAduan, ditolak, tertunda, gagal }, bukti: { diproses, selesai, perluTinjau, tertunda, gagal } }`. Tahap `tanggapan` (sub-rencana 05) berjalan **pertama** (hanya DB, limit 100) agar tidak tersingkir tahap AI. Sub-rencana 04 menambah `bukti`; sebelumnya respons hanya ringkasan laporan di tingkat atas.
- **`tutupMasaTanggapan(limit, deps?)`** (`@/server/tanggapan/tutup`): menutup aduan `selesai` yang masa tanggapannya habis (`now() > batasTanggapan`, kebalikan tepat aturan penilaian `now() <= batas`) dan tidak punya penilaian `belum_beres` menjadi `selesai_terverifikasi`, aktor sistem (riwayat `oleh = null`, catatan "Masa penilaian berakhir tanpa keberatan."). Terlama dulu. Aduan tanpa riwayat `selesai` tidak pernah ditutup. Tiap aduan satu transaksi: baris aduan dikunci `for update` (kunci yang sama dengan `catatTanggapan`), lalu status, masa, dan ketiadaan `belum_beres` dicek ulang; bila syarat berubah (mis. penilaian yang mulai di dalam masa dan menang kunci) aduan dilewati tanpa perubahan, sehingga tidak ada penilaian hilang maupun dua keputusan. Hasil `{ diproses, ditutup, gagal }`: `diproses` = aduan yang dicoba, `ditutup` = benar-benar ditutup, `gagal` = melempar error (dilog nama errornya saja). Item rusak tidak menghalangi sisanya: ia dikecualikan dari pengambilan berikutnya di run yang sama, dan jatah `limit` hanya dihitung untuk yang berhasil ditutup, jadi item rusak terlama tidak membuat batch kelaparan (ia tetap kandidat di run berikutnya; run berhenti bila `ditutup` atau `gagal` mencapai `limit`). `deps.aduanIds` (hanya test) membatasi kandidat ke id tertentu.
- `prosesLaporanMenungguAi` hanya membersihkan laporan `menunggu_ai` **lama** (sisa data sebelum AI jadi opsional; laporan baru tidak pernah `menunggu_ai`). Urutan: unduh foto (`unduhFotoLaporan`), analisis, lalu `jadikanAduanDariLaporan` (terlama dulu). Berhenti di laporan pertama yang tertunda karena `kuota` atau `tanpa_kunci` (dihitung `tertunda`). `waktu_habis` (Gemini kena timeout atau abort) juga dihitung `tertunda`, tetapi loop **lanjut** ke laporan berikutnya dan `percobaan_ai` tidak naik, supaya foto yang selalu lambat tidak menahan antrean dan tidak ditolak karena lambat. `deps.masihSempat?: () => boolean` dicek di awal tiap iterasi (sebelum unduh) dan sekali lagi tepat sebelum analisis; bila `false` loop berhenti tanpa menghitung laporan itu. Kegagalan `format`/`error` dan error tak terduga dihitung `gagal`, loop lanjut ke laporan berikutnya, dan `percobaan_ai` bertambah; pada percobaan ke-3 laporan ditolak dengan alasan "Foto tidak dapat dianalisis otomatis. Silakan kirim ulang laporan dengan foto lain." (dihitung `diproses` dan `ditolak`). Mengembalikan `{ diproses, jadiAduan, ditolak, tertunda, gagal }`. Bila run lain sedang berjalan (kunci advisory), mengembalikan semua `0` tanpa memanggil AI.
- Route: header `Authorization: Bearer ${CRON_SECRET}` wajib. Route mencatat waktu mulai dan memberi `masihSempat` ke tahap laporan dan bukti dengan tenggat `TENGGAT_AI_MS = 28000` (28 dtk, menyisakan waktu untuk satu analisis terburuk ~25 dtk; `maxDuration` tetap 60). Item yang belum sempat diproses diambil di run berikutnya.

| Status | Kapan |
|---|---|
| `503` | `CRON_SECRET` tidak diset atau kosong |
| `401` | Header tidak ada atau salah |
| `200` | JSON `{ tanggapan, laporan, bukti }` (bentuk di atas). Memicu `revalidateTag("aduan-publik", "max")` per tahap bila `tanggapan.ditutup > 0`, `laporan.jadiAduan > 0` atau `laporan.ditolak > 0`, atau `bukti.diproses > 0` |
| `500` | Salah satu tahap melempar error; tahap itu `null` di JSON (`tanggapan`, `laporan`, atau `bukti`), tahap lain tetap dijalankan dan hasilnya dikembalikan |

Cara memicu: lihat [panduan-setup.md](panduan-setup.md#memicu-cron-proses-ai).

---

## Admin: Laporan Masuk & Detail

Lokasi: `src/server/dal/admin-aduan.ts`. Dipanggil langsung dari Server Component (tanpa server action); halaman memanggil `requireRole(...)` dulu. Validasi `aduanId` sebagai uuid sebelum memanggil `getDetailAduan`.

### `listLaporanMasuk(sesi, filter?)`: antrean verifikasi admin

`filter: { tab?: "semua" | "prioritas_tinggi" | "kemungkinan_duplikat"; limit?: number }` (tab bawaan `semua`, `limit` bawaan 50).

- Hanya **admin**. Role lain (operator, petugas, warga) mendapat `[]`.
- Hanya aduan `menunggu_verifikasi`, urut `skorPrioritas` menurun lalu `dibuatPada` menaik.
- `prioritas_tinggi`: `skorPrioritas >= 60`. `kemungkinan_duplikat`: hanya yang `kemungkinanDuplikat` true.
- `kemungkinanDuplikat` true bila ada aduan **aktif** lain (status bukan `ditolak`/`selesai`/`selesai_terverifikasi`) dengan **kategori sama** dalam `pengaturan.radius_duplikat_m` (bawaan 20 m). Juga true bila aduan itu punya `kandidat_duplikat` berstatus `terbuka` (penilaian AI saat warga melapor, lihat `cekDuplikat`).
- Hasil `AduanMasuk[]` = `AduanRingkas` + `keparahan`, `jumlahPelapor`, `kecamatanNama` (null bila belum terisi), `kemungkinanDuplikat`.

```json
[
  {
    "id": "5b1c...", "kode": "ADH-000042", "status": "menunggu_verifikasi",
    "kategoriNama": "Jalan & Jembatan", "alamat": "Jl. Pandanaran", "skorPrioritas": 82,
    "opdId": null, "petugasId": null, "dibuatPada": "2026-11-28T08:15:00.000Z",
    "keparahan": 4, "jumlahPelapor": 3, "kecamatanNama": "Semarang Tengah", "kemungkinanDuplikat": true
  }
]
```

### `getDetailAduan(sesi, aduanId)`: detail aduan (admin dan operator)

- Cakupan: admin semua; operator hanya aduan OPD-nya; petugas hanya aduan yang ditugaskan kepadanya; **warga selalu `null`** (warga memakai `getTimelineAduan`). Aduan tidak ada atau di luar cakupan: `null` (tampilkan `notFound()`).
- Tanpa id/nama pelapor. `laporan[].fotoUrl` adalah signed URL berlaku 600 detik, `null` bila file tidak ada di Storage (mis. path contoh seed). Jangan disimpan atau di-cache lintas request. Bila pembuatan signed URL gagal (storage bermasalah), semua `fotoUrl` menjadi `null` dan halaman tetap dimuat.
- `kandidatDuplikat` = kandidat duplikat berstatus `terbuka` untuk aduan ini (keyakinan tertinggi dulu): `{ id, aduanMirip: { id, kode, status, fotoUrl }, keyakinan, alasan }`, `fotoUrl` = foto laporan utama aduan mirip (signed URL 600 detik, bisa `null`). Hanya diisi untuk **admin** dan **hanya saat aduan `menunggu_verifikasi`** (setelah didisposisikan, ditolak, dst. menjadi `[]`); role lain mendapat `[]`.
- `kendala` (opsional, `ItemKendala[]`, terbaru dulu, bentuk sama dengan `listKendala`): **hanya ada untuk operator (OPD-nya) dan admin**; `[]` bila belum ada kendala. Untuk petugas field ini **tidak ada** (petugas memakai `kendala` milik `getDetailTugasPetugas`, bentuk berbeda). Signed URL foto kendala (bucket `bukti`, 600 detik) dibuat sekali untuk semua kendala; gagal membuat URL membuat `fotoUrl` menjadi `null`.
- `fotoAsal` (`{ url, kode } | null`): untuk laporan ulang yang tidak punya foto sendiri (penilaian "belum beres" boleh tanpa foto), foto aduan asal (`pathFotoSebelumAduan`, mengikuti rantai `aduan_asal_id`) beserta kode aduan asalnya; `null` bila aduan punya foto sendiri atau bukan laporan ulang. Tampilkan dengan label "Foto aduan asal ADH-…". Pada laporan ulang, setiap laporan (utama maupun pendukung) tanpa jenis kerusakan sendiri mendapat `hasilAi` `{ sumber: "pelapor", jenisKerusakan }` dari aduan asal (`jenisKerusakanAduan`), dan `keparahan` laporan yang kosong diisi keparahan aduan. `fotoAsal` terisi bila ada laporan mana pun tanpa foto; antarmuka memakai `laporan.fotoUrl ?? fotoAsal.url` dengan label foto aduan asal. Warga (Laporanku, `muatLaporanPendukungUntukAduan`) mendapat perilaku sama: kartu laporan tanpa foto memakai foto aduan asal dan `fotoAsalKode` berisi kode aduan asal (selain itu `null`); `muatRingkasanAduanWarga(aduanIds)` memakai jenis dan foto aduan asal bila laporan ulang tidak punya, dan per aduan kini juga mengembalikan `fotoUrl` (signed URL foto kartu daftar, dimuat sekaligus untuk semua kartu; utama dulu, lalu foto aduan asal) serta `laporanUlang` (`{ id, kode, dibuatPada } | null`, anak terbaru yang tidak ditolak; di `ItemLaporanku` menjadi `laporanUlangBaru`, beda dengan `laporanUlang: boolean` = aduan ini sendiri laporan ulang). Laporanku menampilkan aduan `selesai`/`selesai_terverifikasi` yang punya `laporanUlang` sebagai "Laporan Ulang Dibuka" (`laporanUlangAktif`, badge dan langkah teratas timeline); status di DB tetap `selesai`. `muatDetailLaporankuAksi` hanya melayani aduan milik laporan warga itu (id dan kode dari klien dicocokkan dengan `listLaporanSaya`), selain itu `null`. `listAduanAdmin` juga memakai jenis dan foto aduan asal (satu tingkat) untuk laporan ulang yang tidak punya miliknya sendiri.
- `aduanAsal` (`{ id, kode, jenisUlang } | null`): aduan yang digantikan laporan ulang ini (`aduan_asal_id`); `jenisUlang` = `belum_beres` | `otomatis`. `laporanUlang` (`{ id, kode, status, jenisUlang }[]`, terbaru `dibuat_pada, id` dulu): aduan baru yang menunjuk aduan ini sebagai asal, dari penilaian "belum beres" (`belum_beres`) atau laporan biasa dekat aduan selesai (`otomatis`). `tanggapan` (`{ beres, belumBeres, rataBintang }`): hitungan penilaian warga, `rataBintang` dibulatkan 1 desimal dan `null` bila belum ada bintang; hanya angka, tanpa identitas. Field ini ada untuk admin, operator, dan petugas (`getDetailTugasPetugas` mewarisinya lewat `DetailAduan`). **Sengaja:** kode dan status aduan yang tertaut (`aduanAsal`, `laporanUlang`) terlihat oleh operator dan petugas walau aduan itu milik OPD lain atau tidak ditugaskan kepadanya, karena penanganan laporan ulang perlu konteks aduan asal; yang terbuka hanya `id`, `kode`, dan `status`, bukan isi aduannya. Warga tidak pernah menerima identitas pelapor lain.
- `riwayat` = `LangkahTimeline[]` (lama ke baru). `saranOpd` = OPD aktif yang menangani kategori aduan (`opd_kategori`), urut nama.

```json
{
  "id": "5b1c...", "kode": "ADH-000042", "status": "menunggu_verifikasi",
  "kategori": { "id": "a1...", "kode": "jalan_jembatan", "nama": "Jalan & Jembatan" },
  "keparahan": 4, "skorPrioritas": 82, "alamat": "Jl. Pandanaran",
  "titik": { "lat": -6.9822, "lng": 110.4106 }, "kecamatanNama": "Semarang Tengah",
  "opd": null, "petugas": null, "targetSelesai": null, "dibuatPada": "2026-11-28T08:15:00.000Z",
  "laporan": [
    { "kode": "ADU-2026-0391", "peran": "utama", "deskripsi": "Jalan berlubang", "fotoUrl": "https://.../laporan/...jpg?token=...",
      "hasilAi": { "relevan": true, "kategoriKode": "jalan_jembatan", "keparahan": 4 }, "dibuatPada": "2026-11-28T08:15:00.000Z" }
  ],
  "riwayat": [
    { "dari": null, "ke": "menunggu_verifikasi", "catatan": null, "olehRole": null, "dibuatPada": "2026-11-28T08:15:00.000Z" }
  ],
  "saranOpd": [ { "id": "c0...", "nama": "Dinas Pekerjaan Umum", "singkatan": "DPU" } ],
  "aduanAsal": { "id": "5b10...", "kode": "ADH-000031", "jenisUlang": "belum_beres" },
  "laporanUlang": [ { "id": "5b2e...", "kode": "ADH-000051", "status": "menunggu_verifikasi", "jenisUlang": "otomatis" } ],
  "tanggapan": { "beres": 2, "belumBeres": 1, "rataBintang": 4.5 },
  "kandidatDuplikat": [
    { "id": "d1...", "aduanMirip": { "id": "5b1d...", "kode": "ADH-000040", "status": "menunggu_verifikasi", "fotoUrl": "https://.../laporan/...jpg?token=..." },
      "keyakinan": 0.9, "alasan": "Lubang yang sama di depan toko." }
  ]
}
```

```ts
// Server Component admin
const sesi = await requireRole("admin");
const masuk = await listLaporanMasuk(sesi, { tab: "prioritas_tinggi" });
const detail = await getDetailAduan(sesi, aduanId);
if (!detail) notFound();
```

## Admin: Daftar Aduan (per aduan, per laporan, peta)

Status: **Tersedia**. Lokasi: `src/server/dal/admin-daftar.ts`. Dipanggil dari Server Component `/admin/aduan` setelah `requireRole("admin")`. **Hanya admin**: role lain mendapat `AksesDitolakError`. Signed URL foto dibuat sekali per panggilan (600 detik); bila gagal, semua `fotoUrl` menjadi `null` dan halaman tetap tampil. `deps.urlFoto` hanya untuk uji.

### `listAduanAdmin(sesi, { limit? }, deps?)`

`limit` bawaan 1000. Urut `skorPrioritas` menurun lalu `dibuatPada` menaik. Hasil `AduanAdmin[]` = `AduanRingkas` + `titik: { lat, lng }` (untuk mode peta), `kecamatanNama: string | null`, `jumlahLaporan: number` (utama + pendukung), `fotoUrl: string | null` (foto laporan utama, atau laporan tertua yang punya foto).

### `listLaporanAdmin(sesi, { limit? }, deps?)`

`limit` bawaan 1000, terbaru dulu. Setiap laporan warga termasuk yang `digabung`/`ditolak`. Hasil `LaporanAdmin[]`: `{ id, kode, kategoriNama, alamat, pelaporSamaran, dibuatPada, statusLaporan, alasanTolak, peran, aduan: { id, kode, status } | null, fotoUrl }`. `kategoriNama` dan `alamat` memakai milik laporan, atau milik aduannya bila kosong. `pelaporSamaran` = 4 karakter terakhir id pelapor (huruf besar), **bukan** data pribadi; tidak ada nama atau nomor HP pelapor.

## Admin: aksi verifikasi

Lokasi: DAL di `src/server/dal/admin-aduan.ts`, server action di `src/app/admin/actions.ts` (`"use server"`), skema zod di `src/server/skema-aksi.ts` (`skemaDisposisi`, `skemaTolak`, `skemaKoreksi`). Semua aksi **hanya admin**: action memanggil `requireRole("admin")`, DAL melempar `AksesDitolakError` untuk role lain. Input action berupa **objek biasa** (bukan FormData). Setiap action mengembalikan `HasilAksi`: `{ ok: true }` atau `{ ok: false, pesan }`. Saat sukses, action memanggil `revalidateTag("aduan-publik", "max")`.

### `disposisikan(input)`: disposisi aduan ke OPD

| Field | Tipe | Aturan |
| --- | --- | --- |
| `aduanId` | string | uuid |
| `opdId` | string | uuid, OPD harus aktif |
| `targetSelesai` | string, opsional | `YYYY-MM-DD`, tidak sebelum hari ini dan maksimal 365 hari dari hari ini (Asia/Jakarta). Bawaan: hari ini + `kategori.batas_waktu_hari` |
| `catatan` | string, opsional | maks 500 karakter; dicatat di `riwayat_status` |

Status `menunggu_verifikasi` menjadi `didisposisikan`, kolom `opd_id` dan `target_selesai` terisi (satu transaksi lewat `ubahStatusAduan`).

Pesan `{ ok: false }`: `Aduan tidak valid.` | `OPD tidak valid.` | `Target selesai harus berformat YYYY-MM-DD.` | `Catatan maksimal 500 karakter.` | `OPD tidak ditemukan atau nonaktif.` | `Target selesai tidak boleh di masa lalu.` | `Target selesai maksimal 365 hari dari hari ini.` | `Aksi ini tidak dapat dilakukan pada status aduan saat ini.` | `Aduan tidak ditemukan atau bukan wewenang Anda.`

### `tolak(input)`: tolak aduan

| Field | Tipe | Aturan |
| --- | --- | --- |
| `aduanId` | string | uuid |
| `alasan` | string | 5-500 karakter setelah di-trim; jadi catatan riwayat dan `alasan_tolak` |

Status menjadi `ditolak`, dan semua laporan aduan itu `status_laporan = ditolak` dengan `alasan_tolak` terisi, dalam satu transaksi.

Pesan: `Aduan tidak valid.` | `Alasan penolakan 5–500 karakter.` | `Aksi ini tidak dapat dilakukan pada status aduan saat ini.` | `Aduan tidak ditemukan atau bukan wewenang Anda.`

### `koreksi(input)`: koreksi kategori dan keparahan

| Field | Tipe | Aturan |
| --- | --- | --- |
| `aduanId` | string | uuid |
| `kategoriKode` | string, opsional | salah satu `KODE_KATEGORI` |
| `keparahan` | number, opsional | bilangan bulat 1-5 |

Minimal salah satu dari `kategoriKode`/`keparahan` harus diisi. Hanya saat aduan `menunggu_verifikasi`; skor prioritas dihitung ulang (`hitungUlangSkor`). Status tidak berubah dan tidak ada baris riwayat.

Pesan: `Aduan tidak valid.` | `Kategori tidak valid.` | `Keparahan harus 1–5.` | `Isi kategori atau keparahan yang dikoreksi.` | `Kategori tidak ditemukan.` | `Koreksi hanya untuk aduan yang menunggu verifikasi.` | `Aduan tidak ditemukan atau bukan wewenang Anda.`

### `gabungkan(input)` dan `abaikanDuplikat(input)`: gabungkan & abaikan duplikat

Lokasi: DAL `gabungkanAduan` dan `abaikanKandidatDuplikat` di `src/server/dal/duplikat.ts`; server action di `src/app/admin/actions.ts`; skema `skemaGabung`, `skemaAbaikanDuplikat` di `src/server/skema-aksi.ts`. **Hanya admin** (DAL melempar `AksesDitolakError` untuk role lain). Input objek biasa. Saat sukses action memanggil `revalidateTag("aduan-publik", "max")`.

`gabungkan({ sumberId, tujuanId, catatan? })`

| Field | Tipe | Aturan |
| --- | --- | --- |
| `sumberId` | string | uuid; aduan yang digabung (harus `menunggu_verifikasi`) |
| `tujuanId` | string | uuid; aduan penerima (harus belum ditutup) |
| `catatan` | string, opsional | maks 500 karakter; ditambahkan ke catatan riwayat |

Satu transaksi: semua laporan sumber (utama dan pendukung) pindah ke tujuan dengan `peran = pendukung`, `status_laporan = digabung`; sumber menjadi `ditolak` lewat `ubahStatusAduan` dengan catatan `Digabung ke {kodeTujuan}` (+ `: {catatan}`); `kandidat_duplikat` terbuka untuk pasangan ini (dua arah) menjadi `digabung` (`diputuskan_oleh/pada` terisi); skor tujuan dihitung ulang (`hitungUlangSkor`). Baris sumber dikunci lebih dulu, lalu tujuan (`for update`); urutan tetap, cukup untuk aksi admin tunggal. Kandidat terbuka lain yang menunjuk sumber dialihkan ke tujuan. Skor memakai jumlah **pelapor berbeda** (`count(distinct pelapor_id)`), jadi satu warga yang punya laporan di kedua aduan dihitung sekali. Memanggil ulang untuk sumber yang sama tidak mengubah apa pun.

Hasil: `{ ok: true, kodeTujuan, jumlahLaporanDipindah }` atau `{ ok: false, pesan }`.

Pesan: `Aduan tidak valid.` | `Catatan maksimal 500 karakter.` | `Aduan tidak dapat digabung dengan dirinya sendiri.` | `Hanya aduan yang menunggu verifikasi yang dapat digabung.` | `Aduan tujuan tidak ditemukan.` | `Aduan tujuan sudah ditutup.` (tujuan `ditolak`/`selesai`/`selesai_terverifikasi`) | `Aduan tidak ditemukan atau bukan wewenang Anda.` (sumber tidak ada) | `Aduan sedang diubah oleh proses lain. Coba lagi.` (deadlock/serialisasi Postgres 40P01/40001, mis. dua admin menggabung silang bersamaan; tidak ada perubahan, coba lagi)

`abaikanDuplikat({ kandidatId })`: `kandidatId` uuid. Kandidat `terbuka` menjadi `diabaikan` (`diputuskan_oleh/pada` terisi); aduan tidak lagi ditandai `kemungkinanDuplikat` oleh kandidat itu. Hasil `{ ok: true }`.

Pesan: `Kandidat tidak valid.` | `Kandidat duplikat tidak ditemukan atau sudah diputuskan.`

Catatan: kandidat yang aduan atau aduan miripnya sudah ditutup tidak menaikkan `kemungkinanDuplikat` dan tidak muncul di `getDetailAduan(...).kandidatDuplikat`.

```tsx
const h = await gabungkan({ sumberId, tujuanId, catatan: "Foto sama" });
if (h.ok) tampilkan(`Digabung ke ${h.kodeTujuan} (${h.jumlahLaporanDipindah} laporan)`);
else setPesan(h.pesan);
await abaikanDuplikat({ kandidatId });
```

### Contoh dari client component

```tsx
"use client";
import { useState, useTransition } from "react";
import { disposisikan, tolak } from "@/app/admin/actions";

export function AksiVerifikasi({ aduanId, opdId }: { aduanId: string; opdId: string }) {
  const [pesan, setPesan] = useState<string | null>(null);
  const [sibuk, mulai] = useTransition();

  const kirim = (aksi: () => ReturnType<typeof disposisikan>) =>
    mulai(async () => {
      const h = await aksi();
      setPesan(h.ok ? null : h.pesan); // sukses: refresh data halaman
    });

  return (
    <>
      <button disabled={sibuk} onClick={() => kirim(() => disposisikan({ aduanId, opdId, catatan: "Segera" }))}>
        Disposisikan
      </button>
      <button disabled={sibuk} onClick={() => kirim(() => tolak({ aduanId, alasan: "Bukan wewenang pemkot" }))}>
        Tolak
      </button>
      {pesan && <p role="alert">{pesan}</p>}
    </>
  );
}
```

Fungsi DAL (`disposisikanAduan(sesi, aduanId, input)`, `tolakAduan(sesi, aduanId, alasan)`, `koreksiAduan(sesi, aduanId, input)`) mengembalikan `{ ok: true } | { ok: false, pesan }` untuk pelanggaran aturan bisnis dan melempar `AksesDitolakError` untuk non-admin. `tolakAduan` memakai parameter `efek` dari `ubahStatusAduan` agar update laporan satu transaksi. **Batas waktu disposisi**: `targetSelesai` bawaan (input kosong) = hari ini (Jakarta) + `hariBatasDisposisi(kategori.batas_waktu_hari, skor, ambang.kritis)` (`@/domain/batas-waktu`): aduan Kritis (skor >= `pengaturan.ambang_kritis`) mendapat `ceil(hari/2)`, minimal 1 (7 hari menjadi 4, 1 hari tetap 1); selain itu batas kategori penuh. Skor, batas kategori, dan ambang dibaca di transaksi disposisi setelah baris aduan terkunci. `targetSelesai` eksplisit dari admin (tanggal hari ini sampai `MAKS_HARI_TARGET`) dipakai apa adanya: aturan Kritis hanya untuk target bawaan.

## Operator OPD: tugas

Lokasi: DAL di `src/server/dal/opd-tugas.ts`, server action di `src/app/opd/actions.ts` (`"use server"`), skema zod di `src/server/skema-aksi.ts` (`skemaTerimaTugaskan`, `skemaKembalikan`, `skemaGantiPetugas`), tanggal di `src/lib/tanggal.ts` (`hariIniJakarta`, `tambahHari`, `selisihHari`). Cakupan: operator hanya aduan dan petugas OPD-nya (`sesi.opdId`); fungsi daftar juga boleh dibaca admin (semua OPD); role lain mendapat `[]`.

### Daftar (DAL, dibaca dari server component)

`listTugasMasuk(sesi)`: aduan `didisposisikan`, skor tertinggi dulu (maks 200).

```json
{ "id": "…", "kode": "ADH-000123", "status": "didisposisikan", "kategoriNama": "Jalan & Jembatan",
  "alamat": "Jl. Pandanaran", "skorPrioritas": 82, "opdId": "…", "petugasId": null,
  "dibuatPada": "2026-11-29T03:00:00.000Z", "targetSelesai": "2026-12-04",
  "catatanDisposisi": "Mohon segera" }
```

`catatanDisposisi` = catatan riwayat terakhir dengan `ke = didisposisikan` (`null` bila kosong).

`listTugasAktif(sesi, { status?, urut?, limit?, hariIni? })`: `urut` = `"target"` (bawaan) | `"prioritas"` (skor menurun, lalu target terdekat, target kosong terakhir); `limit` maks 200; `hariIni` (`YYYY-MM-DD`) hanya untuk test/beranda. `status` = `"dikerjakan"` (`dikerjakan`, `foto_ulang`, `dibuka_kembali`) | `"menunggu_cek"` (`menunggu_cek_bukti`, `perlu_tinjau_bukti`) | `"selesai"` (`selesai`, `selesai_terverifikasi`); tanpa filter = ketiganya. Urut target selesai terdekat.

```json
{ "id": "…", "kode": "ADH-000120", "status": "foto_ulang", "kategoriNama": "Drainase",
  "alamat": null, "skorPrioritas": 55, "opdId": "…", "petugasId": "…", "dibuatPada": "…",
  "petugasNama": "Slamet Riyadi", "targetSelesai": "2026-11-26", "sisaHari": -3,
  "titik": { "lat": -7.0123, "lng": 110.4123 } }
```

`titik` `{ lat, lng }` = koordinat aduan untuk peta tugas (field baru; field lain tidak berubah).

`sisaHari` = `targetSelesai` dikurangi hari ini (Asia/Jakarta); negatif = lewat target; `null` bila tanpa target atau status dibekukan/selesai (`menunggu_cek_bukti`, `perlu_tinjau_bukti`, `selesai`, `selesai_terverifikasi`; aturan sama dengan `hitungSisaHari` petugas). Daftar status tanpa sisa = `statusTanpaSisa(jamBerhentiSaatCek)` (`@/domain/status`), satu helper untuk semua penghitung sisa hari dan lewat batas: saklar Pengaturan "Jam berhenti saat bukti diperiksa" nyala (bawaan) mengecualikan `menunggu_cek_bukti`/`perlu_tinjau_bukti`; mati, keduanya dihitung berjalan (ada sisa hari, bisa lewat batas). `ditolak`, `selesai`, `selesai_terverifikasi` selalu dikecualikan. `hitungSisaHari(status, targetSelesai, jamBerhentiSaatCek, hariIni?)` menerima saklar (wajib); pemanggil membacanya dari `bacaPengaturan()`.

`listPetugasUntukPenugasan(sesi, aduanId)`: petugas aktif di OPD aduan (aduan harus dalam cakupan sesi, kalau tidak `[]`). Urut: `disarankan` dulu, lalu `tugasAktif` paling sedikit.

```json
{ "id": "…", "nama": "Slamet Riyadi", "kecamatanNama": "Semarang Tengah", "tugasAktif": 2, "disarankan": true }
```

`tugasAktif` = aduan petugas berstatus dikerjakan/foto ulang/dibuka kembali (baris lama)/menunggu cek bukti; `disarankan` = kecamatan petugas sama dengan kecamatan aduan.

### Aksi (hanya operator)

Action memanggil `requireRole("operator")`; input objek biasa; hasil `HasilAksi` (`{ ok: true }` atau `{ ok: false, pesan }`). Saat sukses memanggil `revalidateTag("aduan-publik", "max")`. DAL melempar `AksesDitolakError` bila bukan operator OPD tersebut; lewat action menjadi pesan `Aduan tidak ditemukan atau bukan wewenang Anda.`

`terimaTugaskan({ aduanId, petugasId })`: `didisposisikan` menjadi `dikerjakan`, `petugas_id` terisi (satu transaksi lewat `ubahStatusAduan`). Petugas harus ada, role petugas, aktif, dan `opd_id` = OPD operator; dicek dalam transaksi yang sama (baris petugas dikunci `for share`), gagal = tidak ada perubahan. OPD operator juga harus aktif (dicek di transaksi yang sama); kalau nonaktif: `OPD Anda sedang nonaktif.`

`kembalikan({ aduanId, alasan, saranOpdId? })`: `alasan` 5-500 karakter (di-trim); `saranOpdId` uuid opsional. `didisposisikan` menjadi `menunggu_verifikasi`, `opd_id` dan `target_selesai` dikosongkan; catatan riwayat = `alasan` (+ ` Saran OPD: {nama OPD}`).

`gantiPetugasAksi({ aduanId, petugasId })`: hanya saat `dikerjakan`, `foto_ulang`, atau `dibuka_kembali`; validasi petugas sama seperti di atas. `petugas_id` berubah (status tetap, tanpa baris riwayat); bila petugasnya benar-benar berbeda, `mulai_dikerjakan_pada` dikosongkan (petugas baru tampil sebagai "baru diterima"), bila sama tidak ada yang berubah. Aduan dikunci `for update` selama pengecekan.

Pesan `{ ok: false }`: `Aduan tidak valid.` | `Petugas tidak valid.` | `Alasan pengembalian 5–500 karakter.` | `OPD saran tidak valid.` | `Petugas tidak valid untuk OPD ini.` | `OPD saran tidak ditemukan.` | `Petugas hanya dapat diganti saat aduan sedang dikerjakan.` | `OPD Anda sedang nonaktif.` | `Aksi ini tidak dapat dilakukan pada status aduan saat ini.` | `Aduan tidak ditemukan atau bukan wewenang Anda.`

```tsx
const tugas = await listTugasMasuk(sesi);
const petugas = await listPetugasUntukPenugasan(sesi, tugas[0].id);

const h = await terimaTugaskan({ aduanId, petugasId: petugas[0].id });
if (!h.ok) setPesan(h.pesan);
await kembalikan({ aduanId, alasan: "Bukan wewenang DPU", saranOpdId });
await gantiPetugasAksi({ aduanId, petugasId: petugasBaru });
```

## Operator OPD: tim petugas

Lokasi: DAL di `src/server/dal/akun-dinas.ts` (`listPetugasOpd`, `ubahPetugas`, `aturAktifPetugas`), pembuatan akun di `src/server/akun-dinas.ts` (`buatAkunDinas`, dipakai ulang untuk akun operator oleh admin), insert profil di `src/server/dal/profil.ts` (`buatProfilDinas`), server action di `src/app/opd/actions.ts`, skema zod di `src/server/skema-aksi.ts` (`skemaTambahPetugas`, `skemaUbahPetugas`, `skemaAturAktifPetugas`). Cakupan: operator hanya petugas OPD-nya (`sesi.opdId`); admin semua OPD.

### Daftar (DAL)

`listPetugasOpd(sesi)`: petugas OPD sesi, urut nama. Admin: semua OPD. Role lain atau operator tanpa OPD: `[]`. Email dibaca dari `auth.users` lewat SQL.

```json
{ "id": "…", "nama": "Slamet Riyadi", "email": "slamet@dpu.go.id", "kecamatanNama": "Semarang Tengah",
  "aktif": true, "tugasAktif": 3, "lewatBatas": 1, "opdSingkatan": "DPU" }
```

`tugasAktif` = aduan petugas berstatus `dikerjakan`, `foto_ulang`, `dibuka_kembali`, `menunggu_cek_bukti`, `perlu_tinjau_bukti`; `lewatBatas` = dari itu, yang `target_selesai` lebih awal dari hari ini (Asia/Jakarta), tidak menghitung status `menunggu_cek_bukti`/`perlu_tinjau_bukti` (dibekukan bila saklar jam berhenti nyala, aturan `statusTanpaSisa`). `kecamatanNama` bisa `null`.

### Buat akun

`buatAkunDinas({ nama, email, password, role: "operator" | "petugas", opdId, kecamatanId? }, deps?)` mengembalikan `{ ok: true, userId }` atau `{ ok: false, pesan }`. Membuat user auth (`email_confirm: true`) lalu baris `profil` (`aktif = true`); bila profil gagal, user auth dihapus lagi. `deps` (`buatUser`, `hapusUser`, `buatProfil`) hanya untuk uji. Aturan: nama 2-80 karakter (di-trim), email valid, password sementara minimal 8 karakter.

### Aksi (server action)

Input objek biasa, hasil `{ ok: true }` atau `{ ok: false, pesan }`. Tidak mengubah data publik, jadi tanpa `revalidateTag`.

- `tambahPetugas({ nama, email, password, kecamatanId? })` (operator; DAL `tambahPetugasOpd`): role `petugas`, `opdId` = OPD operator. Ditolak dengan `OPD Anda sedang nonaktif.` bila OPD operator nonaktif. Sukses: `{ ok: true, userId }`. `kecamatanId` uuid atau `null`.
- `ubahPetugasAksi({ petugasId, nama?, kecamatanId? })` (operator; ditolak dengan `OPD Anda sedang nonaktif.` bila OPD operator nonaktif; admin tidak terkena): minimal salah satu dari `nama` / `kecamatanId` (`null` mengosongkan kecamatan).
- `aturAktifPetugasAksi({ petugasId, aktif })` (operator atau admin). Menonaktifkan ditolak bila petugas masih punya tugas aktif. Hitung dan update dalam satu transaksi dengan baris profil dikunci `for update`; `terimaTugaskan` dan `gantiPetugasAksi` mengunci baris yang sama `for share`, jadi penugasan serempak tidak lolos. Petugas nonaktif: `getSesiDariUserId` mengembalikan `null` (tidak punya sesi).

Pesan `{ ok: false }`: `Nama 2–80 karakter.` | `Format email tidak valid.` | `Password sementara minimal 8 karakter.` | `Kecamatan tidak valid.` | `Petugas tidak valid.` | `Isi nama atau kecamatan yang diubah.` | `Status aktif tidak valid.` | `Email sudah dipakai akun lain.` | `Akun gagal dibuat. Coba lagi.` | `Akun operator belum terhubung ke OPD.` | `OPD Anda sedang nonaktif.` | `Kecamatan tidak ditemukan.` | `Petugas tidak ditemukan atau bukan wewenang Anda.` | `Petugas masih memiliki {n} tugas aktif. Alihkan dulu ke petugas lain.`

```tsx
const tim = await listPetugasOpd(sesi);
const h = await tambahPetugas({ nama: "Slamet", email: "slamet@dpu.go.id", password: "sementara123" });
if (!h.ok) setPesan(h.pesan);
await aturAktifPetugasAksi({ petugasId: tim[0].id, aktif: false });
```

## Perpanjangan batas waktu

Lokasi: `src/server/dal/perpanjangan.ts`; action: `ajukanPerpanjanganAksi` di `src/app/opd/actions.ts`, `putuskanPerpanjanganAksi` di `src/app/admin/actions.ts`; skema zod di `src/server/skema-aksi.ts`. Operator mengajukan tambahan 1-14 hari untuk aduan OPD-nya; admin menyetujui (target selesai bergeser) atau menolak. Paling banyak satu pengajuan `diajukan` per aduan.

### `ajukanPerpanjangan(sesi, aduanId, { tambahanHari, alasan })` dan `ajukanPerpanjanganAksi(input)` (operator)

Input action: `{ aduanId: uuid, tambahanHari: integer 1-14, alasan: 5-500 karakter (di-trim) }`. DAL: hanya operator ber-OPD; `aduan.opd_id` harus sama dengan `sesi.opdId`, kalau tidak `AksesDitolakError` (lewat action menjadi pesan `Aduan tidak ditemukan atau bukan wewenang Anda.`). Baris aduan dikunci `for update` sebelum cek "sudah ada pengajuan", dan indeks unik parsial menjadi pengaman terakhir. Status aduan harus `dikerjakan`, `foto_ulang`, atau `dibuka_kembali` dan `target_selesai` tidak null. Hasil DAL: `{ ok: true, id }` atau `{ ok: false, pesan }`; action mengembalikan `{ ok: true }`. Tidak memanggil `revalidateTag`: pengajuan belum mengubah target selesai (berubah saat disetujui admin).

Pesan `{ ok: false }`: `Aduan tidak valid.` | `Tambahan waktu 1–14 hari.` | `Alasan 5–500 karakter.` | `Masih ada pengajuan perpanjangan yang menunggu keputusan.` | `Perpanjangan hanya untuk aduan yang sedang dikerjakan.` | `Aduan tidak ditemukan atau bukan wewenang Anda.`

### `listPerpanjangan(sesi, { status? })` (DAL, server component)

Admin: semua pengajuan; operator: OPD-nya (fail-closed tanpa `opdId`); role lain: `[]`. Filter `status`: `diajukan | disetujui | ditolak`. Terbaru dulu, maksimal 200. Item: `{ id, aduan: { id, kode, kategoriNama }, tambahanHari, alasan, status, targetSaatIni, dibuatPada, opdSingkatan }` (`targetSaatIni` = `aduan.target_selesai`, `YYYY-MM-DD` atau `null`).

### `putuskanPerpanjangan(sesi, perpanjanganId, { setujui, catatan? })` dan `putuskanPerpanjanganAksi(input)` (admin)

Input action: `{ perpanjanganId: uuid, setujui: boolean, catatan?: maks 500 karakter }`. Hanya admin (`requireRole("admin")`; DAL melempar `AksesDitolakError` untuk role lain). Baris pengajuan dikunci `for update`. `setujui: true` menjadikan `status = disetujui` dan `aduan.target_selesai += tambahan_hari` (aritmetika tanggal di SQL, transaksi yang sama); `false` menjadikan `ditolak` dan target tetap. Untuk `setujui: true` baris aduan ikut dikunci dan statusnya harus masih `dikerjakan`, `foto_ulang`, atau `dibuka_kembali`; kalau tidak, ditolak dengan "Aduan sudah tidak dalam pengerjaan; pengajuan tidak dapat disetujui." (pengajuan tetap `diajukan`). Menolak (`setujui: false`) selalu boleh, jadi pengajuan basi bisa dibersihkan. Mengisi `diputuskan_oleh`, `diputuskan_pada`, `catatan_keputusan`. Operator OPD aduan mendapat notifikasi keputusan (`keputusan_perpanjangan`) di transaksi yang sama. Saat sukses action memanggil `revalidateTag("aduan-publik", "max")` (`lewatBatas` di papan transparansi). Hasil: `{ ok: true }` atau `{ ok: false, pesan }`.

Pesan `{ ok: false }`: `Pengajuan tidak valid.` | `Keputusan tidak valid.` | `Catatan maksimal 500 karakter.` | `Pengajuan tidak ditemukan.` | `Pengajuan ini sudah diputuskan.` | `Aduan sudah tidak dalam pengerjaan; pengajuan tidak dapat disetujui.`

```tsx
const h = await ajukanPerpanjanganAksi({ aduanId, tambahanHari: 5, alasan: "Menunggu material" });
if (!h.ok) setPesan(h.pesan);

const menunggu = await listPerpanjangan(sesiAdmin, { status: "diajukan" });
await putuskanPerpanjanganAksi({ perpanjanganId: menunggu[0].id, setujui: true, catatan: "Disetujui" });
```

## Verifikasi bukti (admin) dan tindak lanjut OPD

Lokasi: `src/server/dal/verifikasi-bukti.ts` (antrean dan keputusan admin), `listPerluTindakLanjutOpd` di `src/server/dal/opd-tugas.ts`; action `putuskanVerifikasiBuktiAksi` di `src/app/admin/actions.ts`; skema `skemaPutuskanVerifikasiBukti` di `src/server/skema-aksi.ts`. Bukti yang diragukan AI membuat aduan `perlu_tinjau_bukti` dan satu sengketa `bukti_ragu` terbuka (`sengketa.bukti_id` menunjuk bukti terbaru). Admin mengesahkan (`selesai`) atau meminta foto ulang (`foto_ulang`).

### `listVerifikasiBukti(sesi, { status, cari? })` (DAL, admin)

`status`: `"terbuka" | "diputuskan"`. Hanya admin; role lain `AksesDitolakError`. Hanya jenis `bukti_ragu`. `cari` (di-trim, kosong = tanpa filter) mencocokkan `aduan.kode` atau `aduan.alamat` tanpa membedakan huruf; `%`, `_`, dan `\` dibaca apa adanya (di-escape). Maksimal 200 baris, urutan di SQL: terbuka = tertua dulu; diputuskan = terbaru diputuskan dulu. Item: `{ sengketaId, aduan: { id, kode, kategoriNama, alamat, kecamatanNama, opdNama }, petugasNama, alasan, dibuatPada, keputusan: "sahkan" | "foto_ulang" | null, diputuskanPada }`. `petugasNama` = pengirim bukti yang diragukan, atau petugas aduan bila sengketa belum tertaut bukti.

### `getVerifikasiBukti(sesi, sengketaId, deps?)` (DAL, admin)

Hasil: item di atas ditambah `{ fotoSebelumUrl, bukti, catatanAdmin, diputuskanOlehNama }`, atau `null` bila id bukan uuid, tidak ada, atau bukan sengketa `bukti_ragu`. `bukti` = bukti yang ditunjuk `bukti_id`, atau bukti terbaru aduan bila `bukti_id` null, atau `null` bila aduan belum punya bukti: `{ fotoUrl, jarakM, akurasiM, diambilPada, catatan, cek: CekBukti[], ai: HasilBukti | null }`. `hasil_cek` yang rusak menghasilkan `cek: []` dan `ai: null`, tidak pernah error. Foto sebelum dari bucket `laporan` (rantai `pathFotoSebelumAduan`), foto bukti dari bucket `bukti`; signed URL 600 detik dibuat satu kali per bucket, gagal menjadi `null`. `deps.urlFoto` hanya untuk uji.

### `putuskanVerifikasiBukti(sesi, { sengketaId, keputusan, catatan })` dan `putuskanVerifikasiBuktiAksi(input)` (admin)

Input action: `{ sengketaId: uuid, keputusan: "sahkan" | "foto_ulang", catatan: 5-500 karakter (di-trim) }`. `aduan_id` sengketa dibaca tanpa kunci, lalu baris aduan dikunci, lalu sengketa dan bukti yang ditunjuk saat itu (bisa sudah dialihkan ke bukti yang lebih baru oleh `putuskanBukti`), semua dalam satu transaksi dengan `ubahStatusAduanTx`. Keamanan dari kebuntuan/balapan berasal dari kunci baris aduan yang dipakai bersama oleh semua jalur bukti dan dipegang sampai commit; urutan kunci sengketa dan bukti sesudahnya tidak harus sama dengan `putuskanBukti`. Bukti yang diputuskan selalu dibatasi ke `aduan_id` yang sama (sengketa yang menunjuk bukti aduan lain tidak mengubah bukti itu). Bila `sengketa.bukti_id` null, id bukti terbaru yang diputuskan dicatat ke `bukti_id`.

- `sahkan`: aduan `selesai`, bukti `lolos`.
- `foto_ulang`: aduan `foto_ulang`, `target_selesai` = hari ini (Asia/Jakarta) + `pengaturan.batas_foto_ulang_hari` (bawaan 3), bukti `gagal`. Petugas lalu bisa mengirim bukti lagi dan sengketa baru terbentuk (yang lama sudah `diputuskan`).
- Sengketa menjadi `diputuskan` dengan `keputusan`, `catatan_admin`, `diputuskan_oleh`, `diputuskan_pada`. Catatan yang sama masuk `riwayat_status` (petugas membacanya lewat catatan foto ulang).
- Action memanggil `revalidateTag("aduan-publik", "max")` bila `ok`.

Role selain admin: `AksesDitolakError` (action: `requireRole`). Hasil: `{ ok: true }` atau `{ ok: false, pesan }`:

| Pesan | Kapan |
|---|---|
| `Catatan 5–500 karakter.` | catatan kosong, kurang dari 5, atau lebih dari 500 karakter |
| `Permintaan verifikasi bukti tidak ditemukan.` | id bukan uuid, sengketa tidak ada, atau jenis bukan `bukti_ragu` (tidak dibedakan, tanpa error DB) |
| `Bukti ini sudah diputuskan.` | sengketa sudah `diputuskan`; yang kalah dari dua admin serempak menerima ini |
| `Aduan ini sudah tidak menunggu tinjauan bukti.` | sengketa masih terbuka tetapi aduan bukan `perlu_tinjau_bukti`; tidak ada yang berubah |
| `Permintaan verifikasi tidak valid.` / `Keputusan tidak valid.` | hanya dari skema action |

### `listPerluTindakLanjutOpd(sesi)` (DAL, operator)

Hanya operator ber-OPD; role lain `AksesDitolakError`. Aduan `foto_ulang` milik OPD sesi saja, maksimal 200, target terdekat dulu. Item: `{ aduanId, kode, kategoriNama, alamat, skor, petugasNama, catatanAdmin, targetSelesai, sisaHari }`. `catatanAdmin` = catatan riwayat terbaru `-> foto_ulang`; `sisaHari` dihitung seperti `hitungSisaHari` petugas (selisih ke target, negatif = lewat; `foto_ulang` tidak pernah dibekukan).

```tsx
const antrean = await listVerifikasiBukti(sesiAdmin, { status: "terbuka", cari: "ADH-" });
const d = await getVerifikasiBukti(sesiAdmin, antrean[0].sengketaId);
const h = await putuskanVerifikasiBuktiAksi({ sengketaId: d!.sengketaId, keputusan: "foto_ulang", catatan: "Foto buram, ulangi." });
if (!h.ok) setPesan(h.pesan);
const tindakLanjut = await listPerluTindakLanjutOpd(sesiOperator);
```

## Verifikasi perbaikan (warga, baca)

Lokasi: `src/server/dal/tanggapan.ts`. Dipanggil dari Server Component warga; role selain warga: `AksesDitolakError`. Pelapor = warga dengan baris `laporan` ber-`aduan_id` aduan itu (utama atau pendukung; bila punya dua baris, `peranSaya` = `utama`, tetap satu item). Laporan ditolak tanpa aduan diabaikan. Pengiriman penilaian: lihat [Kirim penilaian perbaikan](#kirim-penilaian-perbaikan-warga).

**Aturan waktu (satu sumber, dipakai ulang oleh penilaian dan cron):** `selesaiPada` = `max(riwayat_status.dibuat_pada)` dengan `ke = 'selesai'`; `batasTanggapan` = `selesaiPada + masa_tanggapan_hari * 24 jam` (default 14); `now()` memakai jam DB. Diekspor dari `tanggapan.ts`: `selesaiPadaSql(aduanIdSql)`, `batasTanggapanSql(selesaiPadaExpr, masaHari)`, `dalamMasaTanggapanSql(selesaiPadaExpr, masaHari)` (`now() <= batas`), kebalikannya `laluMasaTanggapanSql` (`now() > batas`, dipakai cron), `STATUS_BISA_DINILAI`, dan `ringkasanTanggapan(aduanId)`. Kolom luar di subquery ditulis manual (`a.id` / `"aduan"."id"`), bukan kolom Drizzle.

`bolehMenilai` = status `selesai|selesai_terverifikasi`, `selesaiPada` ada, `now() <= batasTanggapan`, dan warga ini belum punya baris `tanggapan` untuk aduan itu. Tanpa riwayat `selesai`: `selesaiPada` dan `batasTanggapan` `null`, `bolehMenilai` false.

### `listVerifikasiPerbaikan(sesi, { tab })`

`tab`: `"perlu_dinilai"` (hanya `bolehMenilai` true, disaring di SQL sebelum limit) atau `"semua"`. Hanya aduan `selesai|selesai_terverifikasi`, maks. 200, `selesaiPada` terbaru dulu (yang tanpa riwayat di akhir). Satu query tanpa N+1. Item: `{ aduanId, kode, kategoriNama, alamat, opdNama, status, keparahan, skor, jumlahPelapor, selesaiPada, batasTanggapan, bolehMenilai, peranSaya, tanggapanSaya: { nilai, bintang, komentar, dibuatPada } | null, laporanUlang: { id, kode, status } | null }`. `laporanUlang` = aduan anak (`aduan_asal_id`) terbaru menurut `(dibuat_pada, id)`, termasuk anak otomatis (`jenis_ulang = otomatis`) dari laporan biasa warga mana pun.

### `getVerifikasiPerbaikan(sesi, aduanId, deps?)`

Item di atas ditambah `{ fotoSebelumUrl, fotoSesudahUrl, jarakM, skorAi, ringkasan: { beres, belumBeres, rataBintang } }`; `null` bila bukan pelapor, aduan tidak ada, status belum selesai, atau id bukan uuid. Sesudah = bukti `lolos` terbaru (`diambil_pada, id`); `jarakM` dari bukti itu. `skorAi` = `round(keyakinan * 100)` dari `hasil_cek.ai`; `null` bila `ai` tidak ada (bukti disahkan admin) atau rusak, nilai rendah ditampilkan apa adanya. Foto sebelum lewat `pathFotoSebelumAduan`; signed URL 600 detik (bucket `laporan` dan `bukti`), foto hilang atau URL gagal menjadi `null`: frontend memakai `fotoUrl ?? FOTO_PLACEHOLDER` (lihat "Laporan tanpa foto"). `ringkasan` hanya angka (`rataBintang` 1 desimal, `null` bila belum ada bintang); tidak ada identitas, komentar, atau nama admin pelapor lain. `deps.urlFoto` hanya untuk uji.

```json
{
  "aduanId": "5b1c...", "kode": "ADH-000042", "kategoriNama": "Jalan & Jembatan", "alamat": "Jl. Pandanaran",
  "opdNama": "Dinas Pekerjaan Umum", "status": "selesai", "keparahan": 4, "skor": 82, "jumlahPelapor": 3,
  "selesaiPada": "2026-11-28T08:15:00.000Z", "batasTanggapan": "2026-12-12T08:15:00.000Z",
  "bolehMenilai": true, "peranSaya": "utama", "tanggapanSaya": null, "laporanUlang": null,
  "fotoSebelumUrl": "https://.../laporan/...jpg?token=...", "fotoSesudahUrl": null,
  "jarakM": 7.5, "skorAi": 91, "ringkasan": { "beres": 1, "belumBeres": 0, "rataBintang": 5 }
}
```

```tsx
const perlu = await listVerifikasiPerbaikan(sesiWarga, { tab: "perlu_dinilai" });
const d = await getVerifikasiPerbaikan(sesiWarga, aduanId);
if (!d) notFound();
<img src={d.fotoSesudahUrl ?? FOTO_PLACEHOLDER} />
```

## Kirim penilaian perbaikan (warga)

Status: **Tersedia**. Pelapor (utama atau pendukung) menilai satu kali per aduan selama masa tanggapan (aturan waktu di atas). Tanpa cek HP, GPS, atau AI.

### `kirimTanggapanAksi(formData)`

Lokasi: `src/app/warga/verifikasi/actions.ts` (server action, hanya warga). Field:

| Field | Aturan |
|---|---|
| `aduanId` | uuid |
| `nilai` | `beres` atau `belum_beres` |
| `bintang` | Hanya `beres`, opsional; `""`/absen = tanpa bintang, selain itu persis `1`–`5`. Terisi pada `belum_beres` ditolak |
| `komentar` | Hanya `beres`, opsional, ≤ 500 (trim; kosong = tidak ada). Diabaikan pada `belum_beres` |
| `alasan` | Wajib pada `belum_beres`, 5–500 (trim). Diabaikan pada `beres` |
| `foto` | Hanya `belum_beres`, opsional, ≤ 2 MB JPEG/WebP; `File` kosong = tanpa foto. Diabaikan dan tidak disimpan pada `beres` |

| Hasil | Kondisi |
|---|---|
| `{ ok: true, status, laporanUlang: null }` | Beres tercatat. `status` = status aduan di DB setelah penilaian |
| `{ ok: true, status, laporanUlang: { aduanId, kode, baru } }` | Belum beres tercatat; `baru: true` = aduan laporan ulang dibuat, `false` = digabung ke yang masih aktif |
| `{ ok: false, pesan: "Aduan tidak valid." }` / `"Penilaian tidak valid."` | `aduanId` / `nilai` salah |
| `{ ok: false, pesan: "Bintang harus 1–5." }` / `"Bintang hanya untuk perbaikan yang sudah beres."` | `bintang` salah / terisi pada `belum_beres` |
| `{ ok: false, pesan: "Komentar maksimal 500 karakter." }` / `"Komentar tidak valid."` | `komentar` terlalu panjang / bukan teks |
| `{ ok: false, pesan: "Alasan 5–500 karakter." }` | `alasan` salah |
| `{ ok: false, pesan: "Aduan tidak ditemukan atau bukan laporan Anda." }` | Aduan tidak ada atau warga bukan pelapornya |
| `{ ok: false, pesan: "Aduan ini belum bisa dinilai." }` | Status bukan `selesai`/`selesai_terverifikasi` |
| `{ ok: false, pesan: "Masa penilaian sudah berakhir." }` | Lewat masa tanggapan, atau tanpa riwayat `selesai` |
| `{ ok: false, pesan: "Anda sudah menilai perbaikan ini." }` | Penilaian kedua (juga bila dua kiriman serentak) |
| `{ ok: false, pesan: "Ukuran foto maksimal 2 MB." }` / `"Foto harus berformat JPEG atau WebP."` / `"Gagal menyimpan foto. Coba lagi."` | Foto |
| `{ ok: false, pesan: "Aduan sedang diubah oleh proses lain. Coba lagi." }` | Konflik kunci database |

`revalidateTag("aduan-publik", "max")` hanya bila status berubah atau aduan baru dibuat.

```tsx
const fd = new FormData();
fd.set("aduanId", aduanId);
fd.set("nilai", "belum_beres");
fd.set("alasan", "Lubang muncul lagi setelah hujan");
const h = await kirimTanggapanAksi(fd);
if (!h.ok) tampilkan(h.pesan);
else if (h.laporanUlang) router.push(`/warga/laporanku`); // h.laporanUlang.kode
```

### Aturan

- **Beres**: dari pelapor utama, status `selesai`, dan belum ada "belum beres" → `selesai_terverifikasi` (sistem, catatan "Dinyatakan beres oleh pelapor."). Dari pendukung, saat sudah `selesai_terverifikasi`, atau sudah ada "belum beres": hanya dicatat.
- **Belum beres**: bila ada laporan ulang (`aduan_asal_id`) yang masih aktif (bukan `ditolak|selesai|selesai_terverifikasi`), warga menjadi pendukungnya (`digabung`, skor dihitung ulang). Selain itu dibuat aduan baru `menunggu_verifikasi`: kategori, lokasi, alamat, kecamatan, keparahan disalin; jenis kerusakan aduan asal disalin ke `hasil_ai` laporan barunya (`{ sumber: "pelapor", jenisKerusakan }`, juga saat bergabung sebagai pendukung anak aktif, dan pendukung itu juga mendapat `keparahan` aduan asal); OPD, petugas, target kosong; laporan `utama`/`jadi_aduan` dengan deskripsi = alasan; riwayat oleh sistem. Status dan riwayat aduan asal tidak berubah, juga bila sudah `selesai_terverifikasi`.
- Laporan ulang yang sudah `ditolak`, termasuk yang digabung admin ke aduan lain, tidak dipakai lagi: penilai berikutnya membuat aduan baru.
- **Sudah menjadi pelapor laporan ulang** (mis. lewat "Saya juga mengalami"): tidak dibuat laporan kedua dan skor tidak berubah; `tanggapan.laporan_id` menunjuk laporan lama itu. Alasan dan foto tetap tersimpan di `tanggapan` (`komentar`, `foto_path`).
- Pada "belum beres" `tanggapan.komentar` = alasan, dan `tanggapan.foto_path` = foto yang sama dengan laporan (bucket `laporan`). `tanggapan.lokasi` selalu null.
- Menilai laporan ulang yang selesai memakai aturan yang sama (rantai `aduan_asal_id`).
- Laporan ulang adalah aduan aktif biasa bagi `cekDuplikat`/`dukungAduan` (20 m).
- Laporan ulang otomatis tidak masuk hitungan anti-spam dan tidak diblokir olehnya (lihat `hitungLaporanSejak`).

### `prosesTanggapan(sesi, input, deps)`: internal

Lokasi: `src/server/tanggapan/kirim.ts`. Inti action; hasil dan pesan sama. Urutan: zod → pra-cek hak (`periksaHakMenilai`, sebelum unggah) → `validasiFoto` → simpan foto → `catatTanggapan`; gagal atau melempar → foto dihapus. `deps`: `{ simpanFoto, hapusFoto, dataPublikBerubah? }` (`dataPublikBerubah` dipanggil setelah commit). Role selain warga: `AksesDitolakError`.

### `periksaHakMenilai(sesi, aduanId)` dan `catatTanggapan(sesi, input)`: internal (DAL)

`periksaHakMenilai`: `{ ok: true } | { ok: false, pesan }` tanpa kunci. `catatTanggapan` (input sudah tervalidasi, `fotoPath` dari server): `{ ok: true, status, laporanUlang, dataPublikBerubah } | { ok: false, pesan }`; satu transaksi, mengunci aduan asal lalu laporan ulang aktif (selalu induk ke anak), semua cek diulang di bawah kunci.

```ts
const h = await catatTanggapan(sesiWarga, { aduanId, nilai: "beres", bintang: 5, komentar: "Rapi" });
```

## Domain

Status: **Tersedia** (`@/domain/*`). Semua fungsi di bagian ini murni, tanpa akses database, sehingga aman dipakai di komponen client.

| Fungsi | Input | Hasil | Dipakai untuk |
|---|---|---|---|
| `bolehTransisi(dari, ke, aktor)` | status sekarang (`null` untuk aduan baru), status tujuan, role | `boolean` | Menampilkan atau menyembunyikan tombol aksi |
| `catatanWajib(dari, ke, aktor)` | sama | `boolean` | Mewajibkan field catatan di modal aksi |
| `assertTransisi(dari, ke, aktor)` | sama | – (melempar `TransisiTidakSahError`) | Validasi di server |
| `tingkatPrioritas(skor, ambang)` | `number` 0–100, `AmbangTingkat` (wajib) | `"kritis" \| "tinggi" \| "sedang" \| "rendah"` | Server: teruskan `bacaPengaturan().ambang` |
| `useTingkatPrioritas()` / `useAmbangPrioritas()` (`@/components/ambang-prioritas`) | – (hook) | fungsi `(skor) => TingkatPrioritas` / `AmbangTingkat` | Komponen client. Ambang dari `AmbangProvider` di layout akar (dibaca server), jadi SSR dan hidrasi sama |
| `rentangSkor(tingkat, ambang)` (`@/domain/unduh`) | `TingkatPrioritas`, `AmbangTingkat` | `{ min, max }` | Filter CSV |
| `AMBANG_AI`, `ambangAiSah(n)`, `tingkatAmbangAi(n)`, `nilaiAmbangAi(kunci)`, `labelAmbangAi(n)` (`@/domain/ambang-ai`) | – | Ambang AI hanya 0,65 Sedang / 0,75 Tinggi / 0,85 Sangat tinggi. Nilai lama di luar himpunan dipetakan ke tingkat terdekat (seri: lebih ketat) hanya untuk tampilan; data tidak ditulis ulang | Formulir Pengaturan |
| `memengaruhiTampilanPublik(kunci[])` (`@/domain/pengaturan-publik`) | kunci pengaturan yang berubah | `boolean` (ambang, bobot, jam berhenti) | Menentukan revalidate `aduan-publik` (papan transparansi publik, `getTransparansiPublik`, juga bertag `pengaturan` karena lewat batas mengikuti saklar jam berhenti) |
| `hitungSkorPrioritas(input, bobot?)` | `{ keparahan: 1–5, faktorLokasi? (0–1), dekatLokasiPenting? (lama: true = 1), jumlahPelapor, umurHari }` | `number` 0–100 | Dipakai backend. Frontend cukup membaca `skorPrioritas` |
| `formatKodeAduan(n)` | `number` | `"ADH-000123"` | Dipakai backend |
| `formatKodeLaporan(tahun, n)` | `number, number` | `"ADU-2026-0391"` | Dipakai backend |
| `STATUS_ADUAN` | – | daftar semua status | Isi dropdown filter |
| `KODE_KATEGORI` (`@/domain/kategori`) | – | tuple 8 kode: `jalan_jembatan`, `drainase`, `trotoar`, `lampu_penerangan`, `rambu_marka`, `pohon_taman`, `halte`, `taman_bermain` (tipe `KodeKategori`) | Validasi dan pilihan kategori |

Batas tingkat prioritas: Kritis ≥ 80, Tinggi ≥ 60, Sedang ≥ 40, Rendah < 40.

Contoh tombol aksi di halaman operator:

```tsx
import { bolehTransisi, catatanWajib } from "@/domain/status";

{bolehTransisi(aduan.status, "dikerjakan", "operator") && <TombolTerimaTugaskan />}
{bolehTransisi(aduan.status, "menunggu_verifikasi", "operator") && (
  <TombolKembalikan wajibAlasan={catatanWajib(aduan.status, "menunggu_verifikasi", "operator")} />
)}
```

## Daftar status aduan

Label di kolom kedua mengikuti istilah di Figma. Alur lengkapnya ada di [arsitektur.md](arsitektur.md#status-aduan).

| Status | Label tampilan | Artinya |
|---|---|---|
| `menunggu_verifikasi` | Menunggu Verifikasi | Laporan masuk, belum diperiksa admin |
| `ditolak` | Ditolak | Admin menolak laporan |
| `didisposisikan` | Didisposisikan | Sudah diteruskan ke OPD, belum diterima |
| `dikerjakan` | Dalam Pengerjaan | OPD menerima dan menugaskan petugas |
| `menunggu_cek_bukti` | Menunggu Hasil Cek | Petugas mengirim foto bukti, sistem dan AI sedang memeriksa |
| `perlu_tinjau_bukti` | Bukti Perlu Ditinjau | AI ragu, admin yang memutuskan |
| `foto_ulang` | Foto Ulang | Admin meminta petugas memotret ulang |
| `selesai` | Selesai | Bukti lolos, warga punya waktu 14 hari untuk menilai |
| `selesai_terverifikasi` | Selesai Terverifikasi | Pelapor utama menilai "beres", atau masa tanggapan lewat tanpa penilaian "belum beres" (spec §16) |
| `dibuka_kembali` | Dibuka Kembali | Hanya baris lama: tidak ada transisi baru ke status ini; petugas masih bisa menyelesaikannya lewat kirim bukti |

## Laporan tanpa foto (placeholder)

`laporan.foto_path` boleh `null` (laporan ulang dari penilaian warga, sub-rencana 05). Aturan untuk semua fungsi DAL yang mengembalikan foto laporan:

- DAL mengembalikan `fotoUrl: string | null`. `null` berarti tanpa foto **atau** signed URL gagal dibuat; path foto tidak pernah dikirim ke klien.
- Frontend memakai `FOTO_PLACEHOLDER` dari `@/lib/foto-tampilan` (`"/placeholder-foto.svg"`, berkas `public/placeholder-foto.svg`): `src={fotoUrl ?? FOTO_PLACEHOLDER}`.
- `getDetailAduan`: tiap `laporan[].fotoUrl` bisa `null`; path `null` tidak pernah dikirim ke penanda tangan URL.
- `listKandidatSerupa` (`KandidatSerupa.fotoPath: string | null`) dan `cekDuplikat`: kandidat tanpa foto tetap tampil (`fotoUrl: null`) tetapi tidak dikirim ke AI pembanding.
- Cron analisis laporan (`listLaporanMenungguAi`): hanya laporan dengan `foto_path` tidak null; laporan tanpa foto tidak pernah `menunggu_ai`, dan SQL menjaganya juga.
- Kirim bukti dan cron bukti: foto "sebelum" dicari lewat `pathFotoSebelumAduan`; bila tidak ada sama sekali, `putuskanBukti({ tanpaFotoSebelum: true })` (bukti `perlu_tinjau`).

## Admin: kelola OPD

Lokasi: DAL di `src/server/dal/opd.ts` (`listOpd`, `buatOpd`, `ubahOpd`, `aturAktifOpd`, `tambahOperatorOpd`), server action di `src/app/admin/actions.ts` (`tambahOpd`, `ubahOpdAksi`, `aturAktifOpdAksi`, `tambahOperator`; semuanya `requireRole("admin")`), skema zod di `src/server/skema-aksi.ts` (`skemaTambahOpd`, `skemaUbahOpd`, `skemaAturAktifOpd`, `skemaTambahOperator`). Akun operator dibuat lewat `buatAkunDinas` (lihat "Operator OPD: tim petugas"). Setiap fungsi DAL menerima `sesi` sebagai argumen pertama dan melempar `AksesDitolakError` bila bukan admin (server action juga memanggil `requireRole("admin")`). Kabupaten/kota OPD baru = baris pertama `kabupaten_kota` (Kota Semarang). `tambahOpd`, `ubahOpdAksi`, dan `aturAktifOpdAksi` memanggil `revalidateTag("aduan-publik", "max")` saat sukses (nama OPD di detail publik, daftar OPD aktif di papan transparansi); `tambahOperator` tidak.

`listOpd(sesi)`: semua OPD (aktif dan nonaktif), urut nama:

```ts
{ id; nama; singkatan; aktif; kategori: Array<{ kode; nama }>; // urut nama kategori
  jumlahOperator: number; jumlahPetugas: number; // semua akun role itu, termasuk yang nonaktif
  aduanAktif: number } // aduan OPD berstatus selain ditolak/selesai/selesai_terverifikasi
```

`buatOpd(sesi, { nama, singkatan, kategoriKode, operator: { nama, email, password } })` mengembalikan `{ ok: true, opdId, operatorId }` atau `{ ok: false, pesan }`. Aturan: nama 3-120 karakter, singkatan 2-20, minimal satu kategori (kode dari `KODE_KATEGORI`), akun operator mengikuti aturan `buatAkunDinas`. OPD dan `opd_kategori` dibuat dalam satu transaksi dengan `aktif = false`, lalu akun operator dibuat dan OPD baru diaktifkan setelah akun berhasil (OPD setengah jadi tidak pernah muncul di saran/disposisi); bila akun gagal, OPD baru dihapus lagi (`opd_kategori` ikut terhapus lewat cascade) dan pesan akun dikembalikan. Argumen kedua `deps.buatAkun` hanya untuk uji.

`ubahOpd(sesi, opdId, { nama?, singkatan?, kategoriKode? })`: minimal satu field. `kategoriKode` mengganti seluruh daftar kategori OPD. Satu transaksi dengan baris OPD dikunci `for update`. Singkatan milik OPD itu sendiri boleh dikirim ulang (termasuk beda huruf besar/kecil).

`aturAktifOpd(sesi, opdId, aktif)`: menonaktifkan ditolak bila OPD masih punya aduan berstatus selain `ditolak`/`selesai`/`selesai_terverifikasi`. Hitung dan update dalam satu transaksi dengan baris OPD dikunci `for update`; `disposisikanAduan` mengecek ulang OPD (`for share`) di dalam transaksi perubahan statusnya, sehingga disposisi serentak dengan penonaktifan tidak bisa lolos ke OPD nonaktif (disposisi ditolak dengan "OPD tidak ditemukan atau nonaktif."). **Menonaktifkan OPD tidak menonaktifkan akun operator/petugasnya**; OPD nonaktif tidak muncul di `saranOpd` dan tidak bisa dipilih di `disposisikanAduan` ("OPD tidak ditemukan atau nonaktif."), sedangkan aduan lama tetap bisa diproses.

`tambahOperatorOpd(sesi, opdId, { nama, email, password })` (action `tambahOperator({ opdId, nama, email, password })`): akun operator tambahan untuk OPD yang ada; hasil `{ ok: true, userId }` atau `{ ok: false, pesan }`.

| Fungsi | `pesan` kegagalan |
|---|---|
| semua | pesan validasi zod: `Nama OPD 3–120 karakter.`, `Singkatan 2–20 karakter.`, `Pilih minimal satu kategori.`, `Kategori tidak valid.`, `OPD tidak valid.` (id bukan uuid), `Isi data OPD yang diubah.`, `Status aktif tidak valid.`, serta pesan akun (`Nama 2–80 karakter.`, `Format email tidak valid.`, `Password sementara minimal 8 karakter.`) |
| `buatOpd`, `ubahOpd` | `Singkatan OPD sudah dipakai.` (tanpa membedakan huruf besar/kecil, unik **per kabupaten/kota**: kota lain boleh memakai singkatan yang sama; dicek dulu, dan indeks unik `opd_kota_singkatan_lower_idx` pada `(kabupaten_kota_id, lower(singkatan))` menutup balapan, kode Postgres 23505 dipetakan ke pesan yang sama) |
| `buatOpd`, `tambahOperatorOpd` | `Email sudah dipakai akun lain.`, `Akun gagal dibuat. Coba lagi.` (dari `buatAkunDinas`) |
| `ubahOpd`, `aturAktifOpd`, `tambahOperatorOpd` | `OPD tidak ditemukan.` |
| `aturAktifOpd` | `OPD masih menangani {n} aduan aktif.` |

```ts
const h = await tambahOpd({
  nama: "Dinas Kebersihan", singkatan: "DK", kategoriKode: ["pohon_taman"],
  operator: { nama: "Budi", email: "budi@dk.go.id", password: "sementara123" },
});
if (!h.ok) return h.pesan;
await aturAktifOpdAksi({ opdId: h.opdId, aktif: false });
```

## Petugas — beranda & daftar tugas

Lokasi: DAL di `src/server/dal/petugas.ts` (dibaca dari server component; tanpa server action). Hanya role `petugas`; role lain mendapat `AksesDitolakError` (helper `pastikanPetugas(sesi)`). Cakupan: `aduan.petugas_id = sesi.id`. Tanggal Asia/Jakarta (`hariIniJakarta`, `selisihHari`).

### `listTugasPetugas(sesi, { tab, posisi?, status? })`

`tab`: `"aktif"` (`dikerjakan`, `foto_ulang`, `dibuka_kembali`) | `"menunggu_cek"` (`menunggu_cek_bukti`, `perlu_tinjau_bukti`) | `"selesai"` (`selesai`, `selesai_terverifikasi`). `posisi` `{ lat, lng }` opsional. `status` opsional (`StatusAduan[]`): menggantikan status bawaan tab; array kosong dianggap tidak diisi. Maks 500. Urut di SQL sebelum batas: skor prioritas menurun, lalu baris dengan `sisaHari` terisi dulu (target terdekat dulu), `sisaHari` null (beku/selesai/tanpa target) terakhir, lalu `dibuat_pada` menaik, lalu `id` (urutan stabil).

```json
{ "id": "…", "kode": "ADH-000120", "status": "foto_ulang", "kategoriNama": "Drainase",
  "alamat": "Jl. Pandanaran", "skorPrioritas": 60, "opdId": "…", "petugasId": "…",
  "dibuatPada": "2026-11-20T03:00:00.000Z", "targetSelesai": "2026-11-27", "sisaHari": -2,
  "baruDiterima": false, "label": "foto_ulang", "jarakM": 112.4,
  "titik": { "lat": -7.0123, "lng": 110.4123 } }
```

- `sisaHari` = target dikurangi hari ini; negatif = lewat. `null` bila status `menunggu_cek_bukti`/`perlu_tinjau_bukti` (dibekukan), `selesai`/`selesai_terverifikasi` (tidak ada tenggat setelah selesai), atau tanpa target.
- `baruDiterima` = status `dikerjakan` dan `mulai_dikerjakan_pada` kosong.
- `label` (prioritas): `foto_ulang` (status) > `dibuka_kembali` (status) > `laporan_ulang` (`aduan_asal_id` terisi) > `baru_diterima`; selain itu `null`.
- `jarakM` meter (geography) dari `posisi`; `null` tanpa `posisi`.
- `titik` `{ lat, lng }`: koordinat titik aduan, untuk peta tugas.

### `listPerluTindakLanjut(sesi)`

Aduan `foto_ulang` milik petugas, bentuk `AduanRingkas` + `catatan` (catatan riwayat terakhir `→ foto_ulang`, `null` bila kosong).

```json
{ "id": "…", "kode": "ADH-000120", "status": "foto_ulang", "kategoriNama": "Drainase", "alamat": null,
  "skorPrioritas": 60, "opdId": "…", "petugasId": "…", "dibuatPada": "…", "catatan": "Foto buram" }
```

### `ringkasanBerandaPetugas(sesi)`

```json
{ "tugasAktif": 5, "baruDiterima": 1, "dikerjakan": 3, "mendekatiBatas": 1, "menungguHasilCek": 2,
  "perluTindakLanjut": 1, "lewatBatas": 1,
  "kerjakanDulu": [ /* maks 5 TugasPetugas teratas tab aktif */ ],
  "perluPerhatian": [
    { "aduanId": "…", "kode": "ADH-000121", "kategoriNama": "Jalan & Jembatan",
      "jenis": "mendekati_batas", "keterangan": "Sisa 1 hari, belum ada foto bukti" },
    { "aduanId": "…", "kode": "ADH-000120", "kategoriNama": "Drainase",
      "jenis": "foto_ulang", "keterangan": "Foto buram" }
  ],
  "kinerjaBulanIni": { "selesai": 2, "persenLolosPertama": 50 } }
```

- `tugasAktif` = jumlah tab aktif; `dikerjakan` = status `dikerjakan` saja; `perluTindakLanjut` = `foto_ulang`; `menungguHasilCek` = tab menunggu cek.
- `mendekatiBatas` = tugas aktif dengan `sisaHari` 0..1; `lewatBatas` = `sisaHari` < 0.
- `perluPerhatian`: satu entri `mendekati_batas` per tugas yang mendekati batas (`"Sisa {n} hari, belum ada foto bukti"` bila belum ada bukti, selain itu `"Sisa {n} hari"`) dan satu entri `foto_ulang` per tugas foto ulang (keterangan = catatan riwayat, atau `"Foto bukti perlu diulang"`).
- `kinerjaBulanIni` memakai rumus yang sama dengan `perPetugas` pada `getKinerjaOpd` periode 1 (aduan OPD-nya, bukan `ditolak`). `selesai` = aduan yang riwayat `ke = selesai` terakhirnya pada bulan berjalan (Asia/Jakarta) dan bukti lolos terakhirnya milik petugas ini. `persenLolosPertama` = % bulat bukti pertama miliknya yang diambil bulan ini dan sudah diputuskan (`lolos`/`gagal`); `null` bila belum ada.

```ts
const r = await ringkasanBerandaPetugas(sesi);
const aktif = await listTugasPetugas(sesi, { tab: "aktif", posisi: { lat: -7.0, lng: 110.4 } });
```

## Petugas — detail tugas & mulai kerjakan

Lokasi: DAL di `src/server/dal/petugas.ts` (`getDetailTugasPetugas`, `mulaiKerjakan`), server action di `src/app/petugas/actions.ts` (`"use server"`, `mulaiKerjakanAksi`), skema zod `skemaMulaiKerjakan` di `src/server/skema-aksi.ts`. Hanya role `petugas` (lainnya `AksesDitolakError`); cakupan `aduan.petugas_id = sesi.id`.

### `getDetailTugasPetugas(sesi, aduanId)`

Hasil: `DetailAduan` (lihat detail aduan admin, dibaca lewat `getDetailAduan`, output-nya tidak diubah) ditambah field di bawah. Aduan bukan tugas petugas atau tidak ada: `null`.

- `laporanPendukung`: laporan `peran = pendukung`, `jarakDariUtamaM` = jarak geography (meter) ke titik laporan utama; `fotoUrl` signed URL 600 s (`null` bila gagal).
- `instruksiAdmin`: catatan riwayat terakhir `→ didisposisikan`; `null` bila tidak ada atau catatan kosong.
- `progres.diterimaPada`: waktu riwayat terakhir `→ dikerjakan` (`null` bila belum). `sisaHari` = target dikurangi hari ini (Asia/Jakarta), `null` saat `menunggu_cek_bukti`/`perlu_tinjau_bukti`, `selesai`/`selesai_terverifikasi`, atau tanpa target (aturan sama dengan `listTugasPetugas`).
- `progres.langkah`: `diterima` = status `dikerjakan` dan `mulai_dikerjakan_pada` kosong; `dikerjakan` = `dikerjakan` yang sudah dimulai, serta `foto_ulang` dan `dibuka_kembali` (apa pun nilai mulai); `diperiksa` = `menunggu_cek_bukti`/`perlu_tinjau_bukti`; `selesai` = `selesai`/`selesai_terverifikasi`.
- `riwayatBukti`: bukti terbaru dulu; foto lewat `urlFoto("bukti")` (gagal = `null`).
- `kendala`: terbaru dulu (kosong bila belum ada).

```json
{ "id": "…", "kode": "ADH-000120", "status": "dikerjakan", "laporan": [ /* … */ ], "riwayat": [ /* … */ ],
  "laporanPendukung": [
    { "kode": "LPR-000457", "deskripsi": "Lubang makin lebar", "fotoUrl": "https://…", "jarakDariUtamaM": 18.4, "dibuatPada": "2026-11-21T02:00:00.000Z" } ],
  "instruksiAdmin": { "catatan": "Segera perbaiki", "pada": "2026-11-20T04:00:00.000Z" },
  "progres": { "diterimaPada": "2026-11-20T06:00:00.000Z", "mulaiDikerjakanPada": null,
    "targetSelesai": "2026-11-27", "sisaHari": 3, "langkah": "diterima" },
  "riwayatBukti": [
    { "id": "…", "fotoUrl": "https://…", "jarakM": 5.2, "akurasiM": 10, "diambilPada": "2026-11-25T03:00:00.000Z",
      "keputusan": "gagal", "hasilCek": null, "catatan": "Sudah ditambal" } ],
  "kendala": [
    { "id": "…", "alasan": "cuaca", "catatan": "Hujan deras", "usulanHari": 3, "status": "baru", "dibuatPada": "2026-11-24T05:00:00.000Z" } ] }
```

### `mulaiKerjakan(sesi, aduanId)` / `mulaiKerjakanAksi({ aduanId })`

Status aduan harus `dikerjakan`, `foto_ulang`, atau `dibuka_kembali` dan milik petugas. Mengisi `mulai_dikerjakan_pada = now()` hanya bila masih kosong (idempoten: panggilan kedua sukses tanpa mengubah waktu pertama). Status tidak berubah, jadi tanpa `revalidateTag`. Aduan dikunci `for update` dalam satu transaksi.

Hasil: `{ ok: true }` | `{ ok: false, pesan }`. Pesan: `Aduan tidak valid.` (aduanId bukan uuid, hanya action) | `Tugas ini tidak dapat dimulai.` (status lain, bukan milik petugas, atau aduan tidak ada) | `Aduan tidak ditemukan atau bukan wewenang Anda.` (dari `jalankanAksi`).

```ts
const d = await getDetailTugasPetugas(sesi, aduanId);
if (d?.progres.langkah === "diterima") await mulaiKerjakanAksi({ aduanId });
```

## Petugas — cek awal bukti

Lokasi: periksa murni di `src/server/bukti/periksa.ts` (`periksaSistemBukti`, `CekBukti`), inti di `src/server/bukti/kirim.ts` (`cekAwalBukti`), jarak di DAL `src/server/dal/bukti.ts` (`jarakKeAduan`), server action `cekAwalBuktiAksi` di `src/app/petugas/actions.ts`, skema zod `skemaCekAwalBukti` di `src/server/skema-aksi.ts`. Pemeriksaan instan di HP sebelum kirim bukti. **Tidak menyimpan apa pun** (tanpa foto di storage, tanpa baris `bukti`, tanpa rate limit, tanpa `revalidateTag`). `kirimBuktiAksi` memeriksa ulang semua cek di server, jadi hasil ini hanya panduan tampilan.

### `cekAwalBuktiAksi(formData)`

Field `FormData` (role `petugas`):

| Field | Aturan |
|---|---|
| `aduanId` | uuid |
| `foto` | opsional; bila ada divalidasi `validasiFoto` (JPEG/WebP, maks. 2 MB) |
| `lat` | angka, -90 sampai 90 |
| `lng` | angka, -180 sampai 180 |
| `akurasiM` | angka >= 0 (akurasi GPS dari perangkat, meter) |

`mobile` tidak dikirim klien: diturunkan dari header request (`adalahPerangkatMobile(await headers())`). Inti `cekAwalBukti(sesi, { aduanId, foto, lat, lng, akurasiM, mobile })` menerima boolean `mobile`.

Aduan harus milik petugas dengan status `dikerjakan`, `foto_ulang`, atau `dibuka_kembali`. Jarak dihitung geography (`ST_Distance`) dari titik aduan ke `(lng, lat)`. Ambang dari `pengaturan`: `radius_bukti_m` (30 m) dan `akurasi_gps_maks_m` (50 m). Akurasi dan jarak dibulatkan ke meter terdekat (`Math.round`) **sebelum** dibandingkan dengan batas, dan angka bulat itu yang tampil di pesan (contoh: akurasi 50,4 m → 50 m, lolos; 50,6 m → 51 m, gagal; jarak 30,4 m lolos, 30,6 m gagal).

Hasil: `{ ok: true, lolos, cek: CekBukti[] }` | `{ ok: false, pesan }`. `cek` selalu berisi 4 item berurutan `perangkat`, `akurasi`, `lokasi`, `waktu`; semuanya dievaluasi (tidak berhenti di kegagalan pertama) agar UI bisa menampilkan tiap baris. `lolos` = semua cek lolos. `waktu` selalu lolos (jam server, Asia/Jakarta).

Pesan per cek:

| Kode | Lolos | Gagal |
|---|---|---|
| `perangkat` | `Perangkat HP` | `Kirim bukti hanya bisa lewat HP.` |
| `akurasi` | `Akurasi GPS {n} m` | `Akurasi GPS terlalu rendah ({n} m, maksimal 50 m). Tunggu sinyal GPS lebih baik lalu foto ulang.` |
| `lokasi` | `{n} m dari titik aduan (maks. 30 m)` | `Lokasi foto {n} m dari titik aduan (maksimal 30 m). Pastikan Anda berada di lokasi kerusakan, lalu foto ulang.` |
| `waktu` | `{HH.MM} WIB, dicatat server` | (tidak pernah gagal) |

Pesan `{ ok: false }`: `Aduan tidak valid.` | `Lokasi GPS tidak valid.` | `Akurasi GPS tidak valid.` (validasi action) | `Tugas ini tidak dapat menerima bukti.` (bukan milik petugas, status lain, atau aduan tidak ada) | pesan `validasiFoto` (`Foto wajib diunggah.` tidak muncul karena foto opsional; `Ukuran foto maksimal 2 MB.` | `Foto harus berformat JPEG atau WebP.`) | `Aduan tidak ditemukan atau bukan wewenang Anda.` (dari `jalankanAksi`).

```ts
const h = await cekAwalBuktiAksi(formData); // aduanId, foto, lat, lng, akurasiM
// { ok: true, lolos: false, cek: [
//   { kode: "perangkat", lolos: true,  pesan: "Perangkat HP" },
//   { kode: "akurasi",   lolos: true,  pesan: "Akurasi GPS 8 m" },
//   { kode: "lokasi",    lolos: false, pesan: "Lokasi foto 140 m dari titik aduan (maksimal 30 m). Pastikan Anda berada di lokasi kerusakan, lalu foto ulang." },
//   { kode: "waktu",     lolos: true,  pesan: "14.05 WIB, dicatat server" } ] }
```

## Petugas — kirim bukti dan keputusan otomatis

Lokasi: inti `prosesKirimBukti` di `src/server/bukti/kirim.ts`; DAL `periksaAduanUntukBukti`, `hitungBuktiSejak`, `catatBuktiMasuk`, `pathFotoSebelumBukti`, `putuskanBukti`, `buktiLolos` di `src/server/dal/bukti.ts`; server action `kirimBuktiAksi` di `src/app/petugas/actions.ts`; skema zod `skemaKirimBukti` di `src/server/skema-aksi.ts`.

Alur (M04–M10):

1. **M04 Anti-spam**: `count(bukti)` milik petugas dengan `diambil_pada` dalam 60 menit terakhir ≥ 10 → ditolak sebelum langkah lain (validasi pun belum jalan).
2. **M05 Validasi field** (`skemaKirimBukti`).
3. **M06 Kepemilikan + status**: aduan harus `petugas_id = sesi.id` dengan status `dikerjakan`, `foto_ulang`, atau `dibuka_kembali`. Jarak geography dihitung sekalian.
4. **M07 Foto** (`validasiFoto`: JPEG/WebP, maks. 2 MB, dari isi berkas).
5. **M08 Cek sistem** (`periksaSistemBukti`, sama dengan `cekAwalBukti`): gagal → `{ ok: false, pesan: pesan cek gagal pertama, cek }`, **tanpa menyimpan apa pun** (tanpa foto di storage, tanpa baris `bukti`, tanpa perubahan status).
6. **M09 Simpan**: foto ke bucket `bukti` (`{yyyy}/{mm}/{uuid}.{ext}`), lalu `catatBuktiMasuk` dalam satu transaksi: `ubahStatusAduan({ sesi }, aduanId, "menunggu_cek_bukti")` (baris aduan dikunci, transisi ditegakkan) + insert `bukti` (`keputusan` null, `jarak_m`, `akurasi_m`, `diambil_pada` waktu server, `catatan`, `hasil_cek = { cek, ai: null }`). Bila transaksi gagal (mis. dua kiriman serempak: yang kalah melihat status sudah `menunggu_cek_bukti`) foto yang baru disimpan **dihapus** dan pesan dikembalikan. Transisi di bawah kunci baris adalah penentu: dari dua kiriman serempak tepat satu yang sukses.
7. **M10 Keputusan otomatis** (di luar transaksi DB): unduh foto "sebelum" lewat `pathFotoSebelumBukti` (laporan utama, lalu pendukung tertua, lalu aduan asal; laporan tanpa foto dilewati). Tidak ada foto sebelum, atau fotonya tidak ada/bukan JPEG/WebP → AI tidak dipanggil, `putuskanBukti({ tanpaFotoSebelum: true })`. Selain itu `bandingkanBukti(sebelum, sesudah)` lalu `putuskanBukti`. Error tak terduga setelah bukti tercatat tidak membatalkan kiriman: hasil `menunggu_ai` dan cron memutuskan nanti. Bila `putuskanBukti` menunjukkan pihak lain sudah memutuskan lebih dulu, jawaban memakai keputusan dan hasil AI yang tersimpan (bukan hasil panggilan ini); keputusan bukti `gagal` (tidak pernah ditetapkan jalur otomatis) dipetakan ke `perlu_tinjau` karena tipe hasil tidak memuat `gagal`.

### `kirimBuktiAksi(formData)`

Field `FormData` (role `petugas`):

| Field | Aturan |
|---|---|
| `aduanId` | uuid |
| `foto` | wajib; `validasiFoto` (JPEG/WebP, maks. 2 MB). Diambil dari kamera HP (UI) |
| `lat` | angka, -90 sampai 90 |
| `lng` | angka, -180 sampai 180 |
| `akurasiM` | angka >= 0 (akurasi GPS perangkat, meter) |
| `catatan` | opsional, dipangkas, maks. 500 karakter; kosong disimpan `null` |

`mobile` diturunkan dari header request (`adalahPerangkatMobile(await headers())`). Inti: `prosesKirimBukti(sesi, { aduanId, foto, lat, lng, akurasiM, mobile, catatan? }, deps)` dengan `deps = { bandingkan, simpanFoto, hapusFoto, unduhFotoSebelum, sekarang? }` (action memakai `bandingkanBukti`, bucket `bukti` untuk simpan/hapus, bucket `laporan` untuk foto sebelum). Setiap kiriman sukses mengubah status aduan, jadi action memanggil `revalidateTag("aduan-publik", "max")`.

Hasil:

| Hasil | Kapan |
|---|---|
| `{ ok: true, keputusan: "lolos", cek, ai }` | AI: `perbaikanTerlihat && keyakinan >= ambang_keyakinan_ai (0,75) && !indikasiEditan`. Bukti `lolos`, aduan `→ selesai` oleh sistem |
| `{ ok: true, keputusan: "perlu_tinjau", cek, ai }` | AI ragu (tidak terlihat atau keyakinan di bawah ambang) atau ada indikasi editan. Bukti `perlu_tinjau`, aduan `→ perlu_tinjau_bukti`, sengketa `bukti_ragu` dibuat |
| `{ ok: true, keputusan: "perlu_tinjau", cek, ai: null }` | Foto sebelum tidak tersedia (AI tidak dipanggil) |
| `{ ok: true, keputusan: "menunggu_ai", cek, ai: null }` | AI tidak tersedia (kuota, tanpa kunci, format, error, waktu_habis). Bukti `keputusan` null, aduan tetap `menunggu_cek_bukti`; cron (`prosesBuktiMenungguAi`) mengulang |
| `{ ok: false, pesan: "Batas 10 kiriman bukti per jam tercapai. Coba lagi nanti." }` | Anti-spam |
| `{ ok: false, pesan: "Aduan tidak valid." }` / `"Lokasi GPS tidak valid."` / `"Akurasi GPS tidak valid."` / `"Catatan maksimal 500 karakter."` | Validasi field |
| `{ ok: false, pesan: "Aduan tidak ditemukan atau bukan wewenang Anda." }` | Aduan tidak ada atau bukan milik petugas ini (termasuk petugas OPD lain) |
| `{ ok: false, pesan: "Aksi ini tidak dapat dilakukan pada status aduan saat ini." }` | Status bukan `dikerjakan`/`foto_ulang`/`dibuka_kembali`, atau kalah dari kiriman serempak (foto sudah dihapus) |
| `{ ok: false, pesan: "Foto wajib diunggah." }` / `"Ukuran foto maksimal 2 MB."` / `"Foto harus berformat JPEG atau WebP."` | `validasiFoto` |
| `{ ok: false, pesan, cek }` | Cek sistem gagal; `pesan` = pesan cek gagal pertama (urutan `perangkat`, `akurasi`, `lokasi`), mis. `Kirim bukti hanya bisa lewat HP.`, `Akurasi GPS terlalu rendah (72 m, maksimal 50 m). Tunggu sinyal GPS lebih baik lalu foto ulang.`, `Lokasi foto 140 m dari titik aduan (maksimal 30 m). Pastikan Anda berada di lokasi kerusakan, lalu foto ulang.` |
| `{ ok: false, pesan: "Gagal menyimpan foto. Coba lagi." }` | Upload storage gagal |

`ai` (`HasilBukti`): `{ perbaikanTerlihat, keyakinan, indikasiEditan, jenisIndikasi, catatan }` (lihat `bandingkanBukti`).

```ts
const h = await kirimBuktiAksi(formData); // aduanId, foto, lat, lng, akurasiM, catatan?
// { ok: true, keputusan: "lolos", cek: [ ...4 item lolos ],
//   ai: { perbaikanTerlihat: true, keyakinan: 0.9, indikasiEditan: false, jenisIndikasi: "tidak_ada", catatan: "Lubang sudah ditambal rapi." } }
// { ok: false, pesan: "Kirim bukti hanya bisa lewat HP.", cek: [ ... ] }
```

### `putuskanBukti(buktiId, keputusan)`

Satu-satunya fungsi keputusan otomatis bukti (aktor `sistem`, riwayat `oleh = null`); dipakai `prosesKirimBukti` dan cron. `keputusan`: `{ hasil: HasilBukti }` | `{ tidakTersedia: true }` | `{ tanpaFotoSebelum: true }` | `{ terlaluLama: true }` (cron, bukti menunggu AI lebih dari 30 menit: sama seperti `gagalAi` tetapi alasan sengketa `Analisis AI belum tersedia setelah 30 menit; perlu ditinjau admin.`) | `{ gagalAi: true }` (cron, percobaan AI ke-3 gagal: bukti `perlu_tinjau`, aduan `→ perlu_tinjau_bukti`, sengketa `bukti_ragu` dengan alasan `Analisis AI gagal 3 kali; perlu ditinjau admin.`, `hasil_cek.ai` null; aduan tidak kembali ke `dikerjakan`). Ambang dari `pengaturan.ambang_keyakinan_ai`.

| Masukan | Efek |
|---|---|
| `hasil` lolos (`buktiLolos(hasil, ambang)`) | bukti `keputusan = lolos`, `hasil_cek.ai = hasil`; aduan `menunggu_cek_bukti → selesai` |
| `hasil` ragu / indikasi editan | bukti `perlu_tinjau`, `hasil_cek.ai = hasil`; aduan `→ perlu_tinjau_bukti`; insert `sengketa { jenis: bukti_ragu, status: terbuka, alasan, bukti_id }` (bila aduan itu sudah punya sengketa `bukti_ragu` terbuka, baris itu tidak digandakan: `bukti_id` dan `alasan`-nya diperbarui ke bukti terbaru, lewat `on conflict` pada indeks unik parsial) dengan `alasan` = `Indikasi {label} pada foto bukti.` dengan label `foto layar`, `tangkapan layar`, `editan`, atau `buatan AI` (mis. `Indikasi foto layar pada foto bukti.`) bila ada indikasi, selain itu `catatan` AI |
| `tanpaFotoSebelum` | seperti ragu, `hasil_cek.ai = null`, `alasan = "Foto sebelum tidak tersedia untuk dibandingkan."` |
| `tidakTersedia` | tidak ada perubahan (bukti tetap `null`, aduan tetap `menunggu_cek_bukti`) |

Semua perubahan dalam satu transaksi (`ubahStatusAduan` dengan `efek`): kunci baris aduan lalu baris bukti. **Idempoten**: bila `keputusan` bukti sudah terisi (termasuk karena pemanggil serempak memutuskan lebih dulu), tidak mengubah apa pun. Hasil: `{ diputuskan: boolean; keputusan: "lolos" | "perlu_tinjau" | "gagal" | null; ai: HasilBukti | null }` (`diputuskan` true hanya untuk panggilan yang memutuskan; `keputusan` dan `ai` = nilai tersimpan di bukti setelah panggilan, jadi pemanggil yang kalah balapan melihat hasil pemenang). Melempar `Bukti tidak ditemukan: {id}` bila bukti tidak ada (termasuk hilang antara pembacaan awal dan kunci) atau aduan tidak di `menunggu_cek_bukti` sementara bukti belum diputuskan.

```ts
await putuskanBukti(buktiId, { hasil });            // { diputuskan: true, keputusan: "lolos", ai: hasil }
await putuskanBukti(buktiId, { hasil });            // { diputuskan: false, keputusan: "lolos", ai: hasil } (no-op)
await putuskanBukti(buktiId, { tidakTersedia: true }); // { diputuskan: false, keputusan: null, ai: null }
```

### DAL pendukung (`src/server/dal/bukti.ts`)

| Fungsi | Keterangan |
|---|---|
| `periksaAduanUntukBukti(sesi, aduanId, { lat, lng })` | Petugas saja. `{ ok: true, jarakM }` \| `{ ok: false, alasan: "akses" \| "status" }`. Tanpa kunci (penentu akhir = transisi di `catatBuktiMasuk`) |
| `hitungBuktiSejak(sesi, sejak)` | Jumlah bukti petugas dengan `diambil_pada >= sejak` |
| `catatBuktiMasuk(sesi, { aduanId, fotoPath, titik, jarakM, akurasiM, catatan, cek })` | Transisi `→ menunggu_cek_bukti` + insert bukti dalam satu transaksi; mengembalikan id bukti. Melempar `TransisiTidakSahError` / `AksesDitolakError` |
| `pathFotoSebelumAduan(aduanId)` | Path foto "sebelum" (bucket `laporan`) atau `null`. Satu query rekursif: foto laporan `utama` aduan itu (yang punya foto); bila tidak ada, foto laporan `pendukung` tertua; bila tidak ada, ulangi pada `aduan_asal_id` (maksimal 5 tingkat di atas aduan itu; siklus berhenti). Urutan deterministik: tingkat, utama dulu, `dibuat_pada`, `id`. Laporan dengan `foto_path` null dilewati. Untuk sistem |
| `pathFotoSebelumBukti(buktiId)` | `pathFotoSebelumAduan` atas aduan bukti itu; `null` bila bukti atau foto tidak ada. Untuk sistem |
| `buktiLolos(hasil, ambang)` | Aturan lolos murni |
| `listBuktiMenungguAi(limit, opsi?)` | Internal (cron). `opsi.habis = true` hanya mengembalikan bukti yang tinggal diputuskan: `percobaan_ai >= opsi.batasPercobaan` (bawaan 3) **atau** `diambil_pada` lebih tua dari `UMUR_MAKS_BUKTI_MENUNGGU_AI_MENIT` (30 menit). Bukti `keputusan` null, aduan `menunggu_cek_bukti`, `diambil_pada` lebih tua dari 2 menit (jam DB; menghindari tumpang tindih dengan kirim bukti yang AI-nya masih berjalan, maks. 20 dtk). Urut `percobaan_ai` menaik, `diambil_pada` menaik |
| `catatPercobaanAiBuktiGagal(buktiId)` | Internal. `percobaan_ai + 1`; mengembalikan jumlah baru, `null` bila bukti sudah diputuskan |
| `denganKunciCronBukti(fn)` | Internal. Kunci advisory transaksi `aduhai:cron:proses-ai-bukti` (terpisah dari laporan); `null` tanpa menjalankan `fn` bila run lain berjalan |

### `prosesBuktiMenungguAi(limit, deps)`: internal (cron)

**Lokasi:** `src/server/bukti/proses-ai.ts`. Bukan untuk frontend. `deps = { bandingkan, unduhFotoBukti, unduhFotoSebelum }`. Memproses bukti tertunda AI (lihat `listBuktiMenungguAi`): unduh foto bukti dan foto laporan utama, `bandingkanBukti`, lalu `putuskanBukti`. Panggilan AI di luar transaksi DB; hanya kunci advisory yang ditahan satu transaksi (pola sama dengan laporan).

| Kejadian | Efek |
|---|---|
| Hasil AI | `putuskanBukti({ hasil })`: dihitung `selesai` (lolos) atau `perluTinjau`; keduanya masuk `diproses` |
| `kuota` / `tanpa_kunci` | `tertunda` +1 dan loop **berhenti**; `percobaan_ai` tidak naik |
| `waktu_habis` | `tertunda` +1, loop **lanjut** ke item berikut; `percobaan_ai` tidak naik |
| `masihSempat()` false (sebelum unduh atau sebelum bandingkan) | Loop berhenti, item tidak dihitung; diambil run berikutnya |
| `format` / `error`, foto bukti hilang atau tak terbaca, error tak terduga (Storage/DB) | `percobaan_ai` +1, `gagal` +1, lanjut ke item berikut; percobaan ke-3 → `putuskanBukti({ gagalAi: true })` (dihitung `diproses` + `perluTinjau`) |
| Foto sebelum tidak ada (tanpa laporan utama atau tak terbaca) | `putuskanBukti({ tanpaFotoSebelum: true })` tanpa memanggil AI |
| `percobaan_ai` sudah ≥ 3, atau bukti sudah menunggu AI lebih dari 30 menit (apa pun penyebabnya: kuota, `waktu_habis`, Gemini sibuk) | Diputuskan dulu, sebelum loop AI: langsung `putuskanBukti({ gagalAi: true })` (percobaan habis) atau `putuskanBukti({ terlaluLama: true })` (terlalu lama), sehingga bukti pasti masuk antrean Verifikasi Bukti admin paling lambat sekitar 30–40 menit setelah dikirim; tanpa unduh foto atau panggil AI; terisolasi per item (gagal → `gagal` +1) dan tidak terhalang berhenti `kuota`/`tanpa_kunci` maupun batas `limit` |
| Run lain berjalan | semua `0` |

Mengembalikan `{ diproses, selesai, perluTinjau, tertunda, gagal }`. Bukti yang sudah diputuskan pihak lain tidak dihitung.

## Petugas — laporkan kendala

Lokasi: DAL `laporkanKendala`, `listKendala`, `tindaklanjutiKendala`, `kendalaUntukAduan`, `periksaAduanUntukKendala` di `src/server/dal/kendala.ts`; inti `prosesLaporkanKendala` di `src/server/kendala/lapor.ts`; server action `laporkanKendalaAksi` di `src/app/petugas/actions.ts` dan `tindaklanjutiKendalaAksi` di `src/app/opd/actions.ts`; skema `skemaLaporkanKendala`, `skemaTindaklanjutiKendala` di `src/server/skema-aksi.ts`. Petugas melaporkan hambatan ke operator OPD, boleh mengusulkan tambahan waktu 1/3/7 hari dan melampirkan foto dari HP. Operator menandai kendala sudah ditindaklanjuti. Kendala **tidak mengubah status aduan maupun target selesai** (usulan hari hanya informasi; perpanjangan resmi lewat modul perpanjangan), jadi action tidak memanggil `revalidateTag`. Tanpa anti-spam (tidak ada di spesifikasi).

### `laporkanKendalaAksi(formData)` (petugas)

| Field `FormData` | Aturan |
|---|---|
| `aduanId` | uuid |
| `alasan` | `menunggu_material` \| `cuaca` \| `koordinasi_dinas` \| `lainnya` |
| `catatan` | dipangkas, 5-500 karakter |
| `usulanHari` | opsional. Absen atau string kosong = tidak ada. Selain itu hanya `1`, `3`, atau `7` (string angka diterima) |
| `foto` | opsional. `File` kosong (ukuran 0, yang dikirim browser saat input foto tidak diisi) = tanpa foto. Bila ada: wajib dari HP dan `validasiFoto` (JPEG/WebP, maks. 2 MB) |

`fotoPath` tidak pernah diterima dari klien; path dibuat server (`{yyyy}/{mm}/{uuid}.{ext}`, bucket `bukti`). `mobile` diturunkan dari header (`adalahPerangkatMobile(await headers())`); HP hanya diwajibkan bila ada foto, laporan tanpa foto boleh dari desktop.

Inti `prosesLaporkanKendala(sesi, { aduanId, alasan, catatan, usulanHari?, foto, mobile }, { simpanFoto, hapusFoto })`. Urutan: zod, lalu pre-check petugas pemilik + status (`periksaAduanUntukKendala`), lalu cek HP + `validasiFoto`, lalu simpan foto, lalu `laporkanKendala`. Semua penolakan sebelum simpan terjadi **sebelum foto diunggah**, jadi pemanggil yang ditolak tidak meninggalkan foto. `laporkanKendala` mengunci baris aduan (`for update`) dan mengecek ulang kepemilikan dan status di transaksi insert (`aduan.petugas_id = sesi.id`, status `dikerjakan|foto_ulang|dibuka_kembali`); bila gagal di sini (mis. status berubah sejak pre-check) foto yang baru diunggah **dihapus**.

Hasil: `{ ok: true }` atau `{ ok: false, pesan }`.

Pesan `{ ok: false }`: `Aduan tidak valid.` | `Alasan kendala tidak valid.` | `Catatan 5–500 karakter.` | `Usulan tambahan waktu hanya 1, 3, atau 7 hari.` | `Aduan tidak ditemukan atau bukan wewenang Anda.` (bukan tugas petugas ini, aduan tidak ada) | `Kendala hanya bisa dilaporkan untuk tugas yang sedang dikerjakan.` | `Foto kondisi hanya bisa diambil lewat HP.` | `Foto harus berformat JPEG atau WebP.` | `Ukuran foto maksimal 2 MB.` | `Gagal menyimpan foto. Coba lagi.`

DAL `laporkanKendala(sesi, { aduanId, alasan, catatan, usulanHari?, fotoPath? })` (hanya petugas, selain itu `AksesDitolakError`): `{ ok: true, id }`, `{ ok: false, pesan: "Kendala hanya bisa dilaporkan untuk tugas yang sedang dikerjakan." }`, atau `AksesDitolakError` untuk bukan pemilik atau aduan tidak ada.

```ts
const fd = new FormData();
fd.set("aduanId", aduanId); fd.set("alasan", "cuaca");
fd.set("catatan", "Hujan deras, pengaspalan belum bisa"); fd.set("usulanHari", "3");
fd.set("foto", fileDariKamera); // opsional
const h = await laporkanKendalaAksi(fd);
// { ok: true }  |  { ok: false, pesan: "Usulan tambahan waktu hanya 1, 3, atau 7 hari." }
```

### `listKendala(sesi, { status? })` (DAL, server component)

Operator: kendala aduan OPD-nya (fail-closed tanpa `opdId`, hasil kosong); admin: semua; role lain (`petugas`, `warga`): `AksesDitolakError`. Filter `status`: `baru | ditindaklanjuti`. Terbaru dulu (`dibuat_pada`, lalu id), maksimal 200. Signed URL foto (600 detik) dibuat dalam satu panggilan batch; gagal membuat URL membuat `fotoUrl` `null` tanpa menggagalkan daftar.

Item `ItemKendala`: `{ id, aduan: { id, kode, kategoriNama }, petugasNama, alasan, catatan, usulanHari, fotoUrl, status, dibuatPada }` (`usulanHari`: `1 | 3 | 7 | null`; `fotoUrl`: string atau `null`).

```json
[
  {
    "id": "7f0c...", "aduan": { "id": "5b1c...", "kode": "ADH-000042", "kategoriNama": "Jalan & Jembatan" },
    "petugasNama": "Budi Santoso", "alasan": "cuaca", "catatan": "Hujan deras, pengaspalan belum bisa",
    "usulanHari": 3, "fotoUrl": "https://.../bukti/2026/11/...jpg?token=...", "status": "baru",
    "dibuatPada": "2026-11-30T01:20:00.000Z"
  }
]
```

### `tindaklanjutiKendala(sesi, kendalaId)` dan `tindaklanjutiKendalaAksi({ kendalaId })` (operator)

Hanya operator ber-OPD yang sama dengan OPD aduan kendala itu. Admin **tidak** diizinkan. Baris kendala dikunci `for update`: `baru` menjadi `ditindaklanjuti` dengan `ditindaklanjuti_oleh` dan `ditindaklanjuti_pada`. Dua panggilan serempak: tepat satu `{ ok: true }`, satunya `{ ok: false, pesan: "Kendala ini sudah ditindaklanjuti." }`. Operator OPD lain, admin, role lain, dan kendala yang tidak ada semuanya sama: DAL melempar `AksesDitolakError`, action memberi pesan umum (tidak membedakan tidak ada dan bukan wewenang).

Pesan `{ ok: false }` (action): `Kendala tidak valid.` | `Kendala ini sudah ditindaklanjuti.` | `Aduan tidak ditemukan atau bukan wewenang Anda.`. Hasil sukses: `{ ok: true }`.

```ts
const h = await tindaklanjutiKendalaAksi({ kendalaId });
// { ok: true } | { ok: false, pesan: "Kendala ini sudah ditindaklanjuti." }
```

## Statistik publik, titik rawan, dan peringkat wilayah

Status: **Tersedia** (`@/server/dal/statistik`, **server-only**, tanpa sesi: publik, tanpa login). Hitung langsung dengan satu query teragregasi per fungsi, lalu di-cache Next (`"use cache"`, tag `aduan-publik`, `cacheLife("minutes")`). Setiap fungsi punya varian `...TanpaCache` untuk test. Keluaran tidak pernah memuat id/nama/kontak pelapor, petugas, atau admin. Database kosong tidak menimbulkan pembagian nol: hitungan 0, persen dan rata-rata `null`, daftar `[]`.

### `getStatistikPublik()`
`{ totalLaporan, totalAduan, selesai, terverifikasi, persenTerverifikasi, laporanDigabung, responsJam, titikRawan }`
- `totalAduan`: aduan bukan `ditolak`. `selesai`: `selesai` + `selesai_terverifikasi`. `terverifikasi`: `selesai_terverifikasi`.
- `persenTerverifikasi` (bilangan bulat atau `null`): aduan `selesai_terverifikasi` yang pernah selesai / aduan bukan `ditolak` yang pernah selesai ("pernah selesai" = punya riwayat `ke='selesai'`). `null` bila belum ada yang pernah selesai.
- `totalLaporan`: laporan bukan `ditolak` dan tidak menempel pada aduan `ditolak` (termasuk yang masih `menunggu_ai`). `laporanDigabung`: laporan `digabung` (dukungan "Saya juga mengalami" atau hasil gabung admin) pada aduan bukan `ditolak`.
- `responsJam` (satu desimal atau `null`): rata-rata waktu dari disposisi sampai diterima operator, definisi di bawah. Seluruh waktu, bukan periode.
- `titikRawan`: jumlah klaster `listTitikRawan` (sumber SQL yang sama).

### `getBerandaPublik({ terbaru? })`
`{ tuntas, persenTerverifikasi, responsJam, titikRawan, terbaru }` untuk beranda. Menyusun `getStatistikPublik()` dan `listAduanPublik(terbaru)` (keduanya ter-cache, tag `aduan-publik`) secara paralel; tanpa SQL baru, jadi ikut segar saat `revalidateTag("aduan-publik", "max")`. `terbaru` bawaan 6, rentang 1..50.
- `tuntas` = jumlah aduan **berstatus** `selesai` + `selesai_terverifikasi` saat ini (sama dengan `selesai` pada statistik; cocok dengan "Laporan Tuntas" di Figma). Berbeda dengan "pernah selesai" (punya riwayat `ke='selesai'`), yang hanya dipakai sebagai penyebut `persenTerverifikasi`.
- `persenTerverifikasi` dan `responsJam` sama dengan statistik (`null` tanpa data). Database kosong: `tuntas` 0, `titikRawan` 0, `terbaru` `[]`. Galat database tidak disamarkan (dilempar). Varian test: `getBerandaPublikTanpaCache(terbaru)`.

### `getStatistikPengunjung()` (server-only, `@/server/pengunjung`)
`{ hariIni, bulanIni, tahunIni, total } | null`. **`null` = sembunyikan seluruh blok pengunjung di frontend** (env belum diisi, Web Analytics belum aktif, token salah, timeout, atau bentuk respons tidak dikenal; tidak pernah angka 0 pengganti). Sumber: Vercel Web Analytics API, `GET https://api.vercel.com/v1/query/web-analytics/visits/count` dengan `Authorization: Bearer <token>`, query `projectId` (wajib), `teamId` (bila project milik Team), `since`/`until` (epoch milidetik). Respons 200: `{ data: { pageviews, visitors }, query, version }`; yang dipakai adalah **`data.visitors`** (pengunjung unik, sesuai judul blok "Statistik Pengunjung"; BUKAN `pageviews`), divalidasi zod (bilangan bulat >= 0); respons tanpa `visitors` yang sah dianggap bentuk tidak dikenal (`null`).
- Empat permintaan paralel (hari ini, bulan ini, tahun ini sejak awal Asia/Jakarta sampai sekarang, dan `total` tanpa `since` = sejak Web Analytics diaktifkan). Endpoint `count` hanya menghitung data **produksi**. Satu batas waktu 5 detik untuk semuanya; satu permintaan gagal (non-2xx, timeout, bukan JSON, bentuk salah) membuat semuanya `null` dengan satu `console.warn` tanpa token/ID.
- Cache (tag `pengunjung`, tanpa argumen; membaca jam di luar cache membuat build halaman statis gagal, jadi "hari ini" tidak masuk kunci): berhasil = `revalidate` min(1 jam, sisa detik sampai tengah malam Jakarta, minimal 60 detik), `expire` 1 hari, sehingga `hariIni`/`bulanIni`/`tahunIni` tidak tertinggal melewati pergantian hari; setelah tengah malam satu permintaan pertama bisa masih melihat angka kemarin (stale-while-revalidate) lalu segar. `null` = `{ stale: 60, revalidate: 60, expire: 300 }` supaya pulih dalam sekitar 1 menit. Kedua profil sengaja `expire` >= 5 menit: di bawah itu Next menjadikannya lubang dinamis dan hasil build bergantung env. Diverifikasi dengan `npm run build` pada halaman statis, env kosong dan terisi: halaman tetap prerender statis. Fungsi ini tidak melempar, jadi galat tidak di-cache. Peringatan env kosong hanya satu kali per proses.
- Env opsional: `VERCEL_ANALYTICS_TOKEN`, `VERCEL_PROJECT_ID`, `VERCEL_TEAM_ID`. Argumen `deps` (fetch, env, now, timeoutMs, warn) hanya untuk test dan melewati cache.
- Catatan frontend: data hanya terkumpul bila `@vercel/analytics` (`<Analytics />`) dipasang di layout (tugas frontend/deploy, belum ditambahkan di sini). Sembunyikan blok bila `null`. Halaman yang memakainya tetap statis (tidak wajib `<Suspense>`), tetapi bila nanti profil cache diubah menjadi < 5 menit, bungkus dengan `<Suspense>`. Pada Hobby, reporting window 1 bulan: `tahunIni` dan `total` bisa tidak lengkap (tidak mencakup data lebih dari sebulan); tampilkan apa adanya atau sembunyikan bila perlu.

### `listTitikRawan({ limit? })`
`{ kategoriNama, kecamatanNama, pusat: { lat, lng }, jumlahAduan, jumlahUlang, aduanTerakhirPada }[]`. Aduan bukan `ditolak`, 12 bulan terakhir, dikelompokkan per kategori dengan `ST_ClusterDBSCAN` pada EPSG:32749 (meter), eps 50 m, minimal 3 aduan; titik noise tidak tampil. `pusat` = centroid anggota (kembali ke 4326). `kecamatanNama` = kecamatan non-null terbanyak (`null` bila tidak ada). `jumlahUlang` = anggota laporan ulang (`aduan_asal_id`) yang aduan asalnya bukan `ditolak`. Urut: `jumlahAduan` terbanyak, lalu terbaru. `limit` bawaan 50, rentang 1..10.000. Catatan: EPSG:32749 adalah UTM zona 49S (meridian 111 BT) dan akurat hanya di sekitar Jawa; jarak makin menyimpang di timur Indonesia (sekitar 1% pada 9 derajat dari meridian, lebih jauh lagi di Papua), cukup untuk radius 50 m tetapi bukan ukuran jarak yang tepat di sana.

### `listPeringkatWilayah({ limit? })`
`{ kecamatanNama, kategoriNama, jumlah, aktif }[]`: per kecamatan, aduan bukan `ditolak` 12 bulan terakhir (`jumlah`), kategori terbanyak (`kategoriNama`), dan yang belum `selesai`/`selesai_terverifikasi` (`aktif`). Terbanyak dulu. Aduan tanpa kecamatan tidak ikut.

### Potongan SQL bersama (dipakai kinerja OPD, dashboard, riwayat)
Diekspor dari `statistik.ts`; tiap fungsi mengembalikan subquery bertanda kurung untuk dipakai sebagai tabel turunan (``sql`select ... from ${responsSql()} r` ``).
- `responsSql()`: kolom `aduan_id, opd_id, diterima_pada, detik`. Satu baris per aduan bukan `ditolak`. Penerimaan = riwayat `dari='didisposisikan'`, `ke='dikerjakan'`; hanya yang pertama (`dibuat_pada, id`) dihitung. `detik` = selisihnya dengan riwayat `ke='didisposisikan'` terakhir sebelum/pada penerimaan itu. Aduan yang dikembalikan lalu didisposisikan ulang hanya menghitung pasangan yang mengarah ke penerimaan pertama; baris historis `menunggu_cek_bukti -> dikerjakan` bukan penerimaan. `opd_id` adalah OPD aduan saat ini. Per OPD dan bulan Jakarta: `group by r.opd_id, date_trunc('month', r.diterima_pada at time zone 'Asia/Jakarta')`.
- `buktiPertamaSql()`: kolom `aduan_id, opd_id, petugas_id, diambil_pada, keputusan`. Satu baris per aduan bukan `ditolak` yang punya bukti: bukti dengan `(diambil_pada, id)` terkecil. 
- `lolosPertamaSql(keputusan)`: agregat `lolos, diputuskan`, rumus tunggal persen lolos pertama. Diputuskan = `lolos` atau `gagal`; `perlu_tinjau` (menunggu admin) dan `null` (menunggu AI) tidak dihitung. Admin `sahkan` menulis `lolos`, `foto_ulang` menulis `gagal`.
- `klasterRawanSql()`: klaster titik rawan (sumber `titikRawan` dan `listTitikRawan`).
- Helper murni: `persenBulat(pembilang, penyebut)` dan `rataSatuDesimal(x)` (tanpa data `null`).

### Revalidasi `aduan-publik`
Setiap action/cron yang mengubah data tampil memanggil `revalidateTag("aduan-publik", "max")`: aksi admin (disposisi, tolak, koreksi, gabung, keputusan verifikasi bukti), aksi operator (terima, kembalikan, ganti petugas), kirim bukti petugas, `kirimLaporan` (setiap laporan sukses, termasuk yang menunggu AI dan dukungan), penilaian warga (setiap penilaian sukses: bintang, jumlah laporan, dan status tampil), serta cron (`tanggapan.ditutup`, `laporan.jadiAduan` atau `laporan.ditolak`, `bukti.diproses`). Juga kelola OPD (`tambahOpd`, `ubahOpdAksi`, `aturAktifOpdAksi`) dan `putuskanPerpanjanganAksi` (papan transparansi). Tanpa revalidasi karena tidak mengubah data publik: mulai kerjakan, cek awal bukti, kendala, pengajuan perpanjangan, dan kelola petugas.

## Kinerja OPD dan papan transparansi

Status: **Tersedia** (`@/server/dal/kinerja`, **server-only**). Admin, publik, dan peringkat OPD memakai satu perhitungan yang sama. `PeriodeBulan = 1 | 3 | 6 | 12`: bulan Jakarta berjalan dan N-1 bulan sebelumnya. Periode lain melempar `PeriodeTidakSahError` sebelum cache/database, jadi halaman wajib menyaring query string lebih dulu dengan `adalahPeriodeBulan(x)`.

Definisi (aduan `ditolak` tidak pernah dihitung; tanpa data `null`, bukan 0):
- `ditangani`: aduan OPD saat ini yang disposisi **terakhirnya** dalam periode. `selesai`: riwayat `ke='selesai'` terakhir dalam periode. `cukupData`: `selesai` >= 3.
- `responsHari` (satu desimal): rata-rata `responsSql`, menurut waktu diterima dalam periode.
- `lolosPertama` (% bulat): bukti pertama yang diambil dalam periode; penyebut hanya yang sudah diputuskan (`lolos` atau `gagal`; `perlu_tinjau` dan `null` menunggu). Target `TARGET_LOLOS_PERTAMA` = 75.
- `kepuasan` (satu desimal): rata-rata bintang penilaian dalam periode. `jumlahPenilaian` = yang berbintang (dasar rata-rata), `jumlahTanggapan` = semua penilaian termasuk "belum beres" tanpa bintang.
- `laporanUlang` (= `laporanUlangBelumBeres` + `laporanUlangOtomatis`): aduan anak yang dibuat dalam periode dan aduan **asalnya** milik OPD ini.
- `lewatBatas`: kondisi saat ini, tidak mengikuti periode.
- `peringkat`: hanya OPD aktif dengan `cukupData` dan `lolosPertama` tidak `null`. Urut rasio lolos tanpa pembulatan, lalu respons rata-rata tercepat (tanpa data terakhir), lalu nama; tidak ada peringkat kembar. Lainnya `null` ("Belum cukup data" bila `cukupData` false), di bawah, urut nama.

### `getTransparansiPublik(periode)` (publik, tanpa sesi)
`{ peringkat, opd: { nama, singkatan }, ditangani, responsHari, lolosPertama, kepuasan, jumlahTanggapan, jumlahPenilaian, laporanUlang, laporanUlangBelumBeres, laporanUlangOtomatis, lewatBatas, cukupData }[]`, sudah terurut. Semua OPD aktif, tanpa id dan tanpa data petugas. Cache tag `aduan-publik`, `cacheLife("minutes")`; disegarkan juga saat OPD dibuat, diubah, atau diaktifkan/dinonaktifkan, dan saat perpanjangan diputuskan. Varian test: `getTransparansiPublikTanpaCache(periode, sekarang?)`.

### `getKinerjaSemuaOpd(sesi, periode)` (admin)
Selain admin: `AksesDitolakError`. `{ baris, total, trenRespons, laporanUlang }`.
- `baris`: sama dengan papan publik ditambah `selesai` dan `opd: { id, nama, singkatan, aktif }`. OPD nonaktif hanya muncul bila punya data dalam periode, tanpa peringkat.
- `total`: gabungan dari jumlah mentah (bukan rata-rata dari rata-rata). `trenRespons`: `{ bulan: string[], total: (number|null)[], perOpd: { opd: { id, singkatan }, titik: (number|null)[] }[] }`, 6 bulan Jakarta terakhir (`YYYY-MM`, lama ke baru). `total` dan `titik` sejajar dengan `bulan`; `perOpd` memuat OPD pada `baris` dengan urutan sama; `total` memuat semua OPD.
- `laporanUlang`: item seperti di bawah ditambah `opd` (asal); terbaru dulu, maksimal 200.

### `getKinerjaAdmin(sesi, periode, deps?)` (admin; `@/server/dal/kinerja-opd`)
Adaptor tampilan halaman `/admin/kinerja`. **Tidak menghitung apa pun**: membungkus `getKinerjaSemuaOpd` dan hanya mengganti nama field (`responsHari` -> `rataRespons`, `lolosPertama` -> `persenLolos`), jadi angka dan peringkat admin = OPD = papan publik (dijaga `tests/integration/kinerja-opd.test.ts`). Rumus kedua lama (`src/domain/kinerja-opd.ts`, `listFaktaKinerja`, hitung di klien dari 5000 fakta) dihapus. Hasil: `{ periode, baris, kpi, tren, laporanUlang }`.
- `baris`: urutan `getKinerjaSemuaOpd().baris` (peringkat dulu); tiap item `{ opdId, nama, singkatan, aktif, peringkat, cukupData, ditangani, selesai, rataRespons, persenLolos, kepuasan, laporanUlang, lewatBatas }`. OPD aktif tanpa data tetap tampil dengan `null`/0.
- `kpi`: `{ rataRespons, persenLolos, laporanUlang, lewatBatas }` = `total` gabungan dari jumlah mentah. `tren`: `{ bulan, perOpd: { opdId, singkatan, titik }[] }` (6 bulan Jakarta). `laporanUlang`: item `ItemLaporanUlangOpd`, kini memuat `aduanId` (aduan laporan ulangnya, untuk tautan admin; dibuang di `getKinerjaOpd`).
- Periode halaman = `PeriodeBulan` lewat `?periode=1|3|6|12` (bawaan 3; nilai lain jatuh ke 3). Menggantikan pilihan hari/rentang tanggal lama: "7/30/90 hari" dan rentang kustom tidak ada lagi karena rumus tunggal memakai bulan kalender Jakarta; pemetaan terdekat: 30 hari -> 1 bulan, 90 hari -> 3 bulan, semua waktu -> 12 bulan. Perubahan perilaku: peringkat (`#`) kini peringkat resmi (null = belum cukup data), bukan nomor baris; kartu laporan ulang memuat jenis `belum_beres` dan `otomatis`.

### `getKinerjaOpd(sesi, { periode, opdId? })` (admin, operator, petugas)
Admin wajib `opdId`; operator/petugas selalu OPD sendiri. OPD lain, tanpa OPD, admin tanpa `opdId`, atau warga: `AksesDitolakError`. OPD tidak ada: `null`. `{ opd, peringkat, ringkasan, trenLolos, laporanUlang, perPetugas }`.
- `trenLolos`: `{ bulan, lolosPertama }[]` 6 bulan Jakarta terakhir. `laporanUlang`: `{ kode, kategoriNama, alamat, hariSetelahSelesai, jenis }[]`; `hariSetelahSelesai` = hari utuh (24 jam) dari selesai terakhir aduan asal sebelum laporan ulang, `null` bila belum pernah selesai.
- `perPetugas` (`null` untuk petugas): `{ petugasId, nama, selesai, lolosPertama, pengerjaanJam, pengerjaanHari, kepuasan, laporanUlang }[]`, petugas aktif dan petugas nonaktif yang punya data. Selesai, kepuasan, dan laporan ulang milik petugas pemilik bukti lolos terakhir aduan itu; lolos pertama milik pengambil bukti pertama. Pengerjaan: `mulai_dikerjakan_pada` (bila kosong, diterima operator) sampai bukti lolos terakhir diambil, jadi menunggu pemeriksaan tidak dihitung. Batasan: `gantiPetugas` mengosongkan waktu mulai, jadi bila petugas baru tidak menekan "mulai" waktu petugas sebelumnya ikut terhitung; petugas yang sudah pindah OPD tidak tampil, sehingga jumlah baris bisa lebih kecil dari angka OPD.

## Dashboard admin per periode

### `getDashboardAdmin(sesi, periode, deps?)` dan `muatDashboardAksi(periode)` (admin)
`periode`: `{ hari: 1 | 7 | 30 | 90 | null }` (null = semua waktu) atau `{ dari, sampai }` (`YYYY-MM-DD` Jakarta, tanggal nyata, `dari <= sampai`, maksimal 366 hari). Bentuk dari komponen (`{ jenis: "preset" | "rentang", ... }`) juga diterima. Hari kalender Jakarta, awal dan akhir ikut: preset N = hari ini dan N-1 hari sebelumnya. Pembanding = jendela sama panjang tepat sebelumnya; semua waktu tidak punya pembanding.
- DAL: bukan admin `AksesDitolakError`; periode tidak sah `PeriodeDashboardTidakSahError` (pesan Indonesia). Aksi: `requireRole("admin")`, periode tidak sah `{ ok: false, pesan }`, selain itu `{ ok: true, data }`. Data hanya angka/string (aman diserialisasi); tidak ada `Date`. `deps.sekarang` untuk test.
- `periode`: `{ dari: string | null, sampai, hari: number | null, sebelumnya: { dari, sampai } | null }`.
- `kpi.{masuk, menungguVerifikasi, dikerjakanOpd, selesaiTerverifikasi, laporanUlang}`: `{ nilai, sebelumnya: number | null, perubahanPersen: number | null }`. `perubahanPersen` bulat, `null` bila tanpa pembanding atau pembanding 0. **KPI bukan partisi**: jumlahnya tidak sama dengan `masuk`. `selesai` dan `perlu_tinjau_bukti` tidak punya kartu, `selesaiTerverifikasi` dihitung dari riwayat dalam jendela (bukan status aduan yang dibuat dalam jendela), dan `laporanUlang` adalah bagian dari `masuk`. Perbandingan status SAAT INI (`menungguVerifikasi`, `dikerjakanOpd`) memakai snapshot sekarang untuk kedua jendela, jadi aduan jendela lama punya waktu lebih panjang untuk berpindah status (bias snapshot); baca sebagai indikasi, bukan selisih eksak.
  - masuk: aduan dibuat dalam jendela, bukan `ditolak` (termasuk anak laporan ulang).
  - menungguVerifikasi dan dikerjakanOpd: status SAAT INI, dibatasi aduan yang dibuat dalam jendela (pembanding: dibuat dalam jendela pembanding). dikerjakanOpd = `didisposisikan`, `dikerjakan`, `menunggu_cek_bukti`, `foto_ulang`, `dibuka_kembali`.
  - selesaiTerverifikasi: aduan berbeda dengan riwayat `ke='selesai_terverifikasi'` dalam jendela.
  - laporanUlang: aduan anak (`aduan_asal_id`) dibuat dalam jendela, bukan `ditolak`.
- `kepuasan`: `{ nilai (rata-rata bintang, satu desimal, null tanpa data), jumlahPenilaian, sebelumnya }`, penilaian dibuat dalam jendela.
- `perluTindakan` (keadaan sekarang, tidak bergantung periode): `menungguVerifikasi { jumlah, skorTertinggi }`, `buktiPerluDitinjau` (jumlah aduan berbeda yang punya sengketa `bukti_ragu` terbuka pada status `perlu_tinjau_bukti`), `lewatBatas { jumlah, hariTerlama }` (aturan sama dengan kinerja: `target_selesai` < hari ini, status bukan beku/`ditolak`), `laporanGanda` (kondisi sama dengan tab `kemungkinan_duplikat` di `listLaporanMasuk`, tanpa batas 100), `perpanjanganDiajukan`, `laporanUlangAktif` (anak yang belum selesai/ditolak).
- `tren`: `{ satuan: "hari" | "minggu" | "bulan", titik: { kunci, awal, akhir, masuk, terverifikasi }[], perKategori: { kode, nama, jumlah }[] }`. Hari bila periode <= 12 hari, minggu (blok 7 hari dari tanggal awal) bila <= 84 hari, selain itu bulan kalender; maksimal 12 titik, terisi nol. Bucket minggu terakhir bisa lebih pendek dari 7 hari (dipotong ke akhir jendela). Bucket bulan pertama dipotong ke tanggal awal jendela, kecuali bila bulan paling awal dibuang (13 bulan), maka `awal` bucket pertama = tanggal 1 bulan itu. Semua waktu = 12 bulan terakhir; rentang yang menyentuh 13 bulan membuang bulan paling awal dari tren (KPI tetap mencakup seluruh rentang). `perKategori` = aduan masuk selama jendela KPI, jumlah terbesar dulu, hanya yang > 0.
- `kinerja`: sampai 5 OPD berperingkat teratas dari perhitungan yang sama dengan `getKinerjaSemuaOpd` (`bacaPeringkatOpd`), periode bulan terdekat yang mencakup jendela (<= 31 hari: 1 bulan, <= 93: 3, <= 186: 6, selebihnya dan semua waktu: 12). Tiap item `{ peringkat, opd { id, nama, singkatan }, selesai, ditangani, lolosPertama, responsHari, kepuasan, lewatBatas }`; OPD "Belum cukup data" tidak muncul, daftar bisa kosong.
- Performa: 4 query (KPI, perlu tindakan, tren, ganda) + kinerja bersama, paralel; pada 20.000 aduan sintetis 272 ms (30 hari) dan 524 ms (semua waktu) setelah prefilter GiST pada deteksi ganda (sebelumnya 14 detik). Rincian `explain analyze` dan catatan indeks `target_selesai` ada di `docs/performa.md`.

## Operator dan petugas: beranda dan riwayat pekerjaan

Lokasi: `src/server/dal/beranda-opd.ts` dan `src/server/dal/riwayat-pekerjaan.ts` (dibaca dari server component, tanpa aksi). Tanggal Asia/Jakarta.

### `getBerandaOperator(sesi, { sekarang? })`

Hanya operator ber-OPD; role lain atau operator tanpa OPD `AksesDitolakError`. Hanya OPD sesi. Bacaan paralel: satu query hitungan teragregasi, `listTugasAktif` (5 teratas), satu query perlu perhatian, kinerja bulan ini.

```json
{ "tugasMasuk": 2, "dikerjakan": 6, "mendekatiBatas": 2, "menungguHasilCek": 2, "perluTindakLanjut": 1, "lewatBatas": 2,
  "kerjakanDulu": [ /* TugasAktif (lihat listTugasAktif, termasuk titik) */ ],
  "perluPerhatian": [ { "aduanId": "…", "kode": "ADH-000120", "kategoriNama": "Drainase", "jenis": "mendekati_batas", "keterangan": "Sisa 1 hari, belum ada foto bukti" } ],
  "kinerjaBulanIni": { "selesai": 2, "lolosPertama": 50, "kepuasan": 4, "laporanUlang": 1 } }
```

- `tugasMasuk` = `didisposisikan` (= panjang `listTugasMasuk`). `dikerjakan` = `dikerjakan`+`foto_ulang`+`dibuka_kembali` (= `listTugasAktif({status:"dikerjakan"})`). `menungguHasilCek` = `menunggu_cek_bukti`+`perlu_tinjau_bukti`. `perluTindakLanjut` = `foto_ulang`.
- `mendekatiBatas` = bagian `dikerjakan` dengan sisa 0..2 hari (`MENDEKATI_BATAS_HARI`); saklar jam berhenti mati: `menunggu_cek_bukti`/`perlu_tinjau_bukti` ikut dihitung (sama dengan `lewatBatas` dan beranda petugas, yang jendelanya 0..1 hari). `lewatBatas` = `target_selesai` < hari ini dan status bukan beku/selesai/`ditolak` (aturan sama dengan kinerja OPD; ikut menghitung `didisposisikan` yang lewat target).
- `kerjakanDulu`: 5 tugas `dikerjakan` urut skor menurun, lalu target terdekat (target kosong terakhir).
- `perluPerhatian` (maks 50): `mendekati_batas` (sisa terkecil dulu; `keterangan` "Sisa N hari" + ", belum ada foto bukti" bila belum ada bukti) lalu `foto_ulang` (`keterangan` = catatan admin atau "Foto bukti perlu diulang"). Aduan `foto_ulang` yang juga mendekati batas muncul dua kali (seperti beranda petugas).
- `kinerjaBulanIni`: bulan Jakarta berjalan dari perhitungan bersama dengan papan kinerja (`kinerjaOpdBulanIni`); `lolosPertama` % bulat, `kepuasan` satu desimal, `null` tanpa data; OPD tanpa data `{ 0, null, null, 0 }`.

### `listRiwayatPekerjaan(sesi, { cari?, hasil?, dari?, sampai?, halaman, ukuran })`

Operator: aduan OPD sendiri. Petugas: aduan yang bukti lolos TERAKHIR-nya miliknya (lintas OPD bila aduan dipindah). Role lain atau operator tanpa OPD `AksesDitolakError`. Mengembalikan `{ item, total }`, `total` = jumlah baris dengan filter yang sama (tidak bergantung halaman).

```json
{ "item": [ { "aduanId": "…", "kode": "ADH-000120", "kategoriNama": "Drainase", "alamat": "Jl. Mawar",
  "selesaiPada": "2026-11-30T03:00:00.000Z", "pengerjaanHari": 1.5, "hasil": "lolos_setelah_foto_ulang",
  "tanggapan": { "beres": 1, "belumBeres": 0, "rataBintang": 5 }, "petugasNama": "Slamet", "laporanUlangHari": null } ], "total": 12 }
```

- Baris: status saat ini `selesai`/`selesai_terverifikasi` dan punya riwayat `selesai`; `ditolak` dan `dibuka_kembali` tidak muncul. Urut `selesaiPada` (riwayat `selesai` terakhir, `selesaiPadaSql`) menurun, lalu id.
- `pengerjaanHari`: dari `mulai_dikerjakan_pada` (bila kosong, waktu diterima operator) sampai bukti lolos terakhir diambil, satu desimal; `null` bila awal tidak diketahui. Rumus sama dengan `pengerjaanJam/Hari` di kinerja per petugas (`buktiMenangSql`, `pengerjaanDetikSql` di `kinerja.ts`).
- `hasil` (prioritas): `laporan_ulang` (ada anak bukan `ditolak`) > `lolos_setelah_foto_ulang` (ada bukti `gagal` sebelum bukti lolos terakhir, atau riwayat `ke=foto_ulang`) > `lolos`. Tanpa bukti lolos (data lama): `null`.
- `laporanUlangHari`: hari utuh dari `selesaiPada` ke anak bukan `ditolak` pertama, `null` bila tidak ada.
- `petugasNama`: pemilik bukti lolos terakhir untuk operator; `null` untuk petugas. Tanpa identitas pelapor.
- Filter di SQL: `hasil`; `cari` (kode atau alamat, `ILIKE` dengan `%`, `_`, `\` di-escape, maks 100 karakter; kosong diabaikan); `dari`/`sampai` `YYYY-MM-DD` tanggal Jakarta INKLUSIF pada `selesaiPada`. Tanggal tidak berformat/tidak ada di kalender, `dari > sampai`, atau `hasil` di luar enum melempar `RiwayatFilterTidakSahError`. `halaman` 1..1000, `ukuran` 10/25/50/100 (selain itu 10).
- `bacaRiwayatPekerjaan(sesi, filter, { limit, offset })` = inti yang sama (limit maks `LIMIT_CSV_RIWAYAT` = 10.000) untuk ekspor CSV (lihat "Unduh CSV").
- Performa: dua query paralel (halaman, total) dari CTE yang sama; tanggapan hanya dihitung untuk baris halaman. Diukur pada 20.000 aduan sintetis: 10.000 baris (CSV) 46 ms (lihat `docs/performa.md`).

## Unduh CSV (route handler)

`GET /api/unduh/aduan` (admin) dan `GET /api/unduh/riwayat` (operator, petugas). Dipakai sebagai tautan unduh biasa (`<a href>`; cookie sesi ikut terkirim). Tanpa signed URL, tanpa identitas pelapor, dan tanpa foto.
- Tanpa sesi: **401**, role salah (atau operator tanpa OPD): **403**; keduanya JSON `{ "pesan": "..." }` polos, bukan redirect. Filter tidak sah: **400** `{ pesan }`. Galat lain: 500 dengan pesan umum.
- Respons: `text/csv; charset=utf-8` dengan BOM UTF-8 dan baris CRLF, `Content-Disposition: attachment; filename="aduan-YYYY-MM-DD.csv"` (atau `riwayat-pekerjaan-YYYY-MM-DD.csv`; tanggal Jakarta), `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, `X-Baris-Total` (jumlah yang cocok) dan `X-Dipotong: ya` bila lebih dari 10.000 baris (hanya 10.000 pertama yang dikirim).
- Sel teks selalu dikutip; teks yang diawali `= + - @`, tab, CR (juga setelah spasi/kontrol di depan, dan varian lebar penuh) diberi awalan `'`. Angka tetap angka.
- `/api/unduh/aduan` query (semua opsional, nilai kosong = semua): `status` (enum status aduan), `opd` (id OPD atau `belum`), `kategori` dan `kecamatan` (nama persis seperti pilihan di halaman), `prioritas` (`kritis` >= 80, `tinggi` 60..79, `sedang` 40..59, `rendah` < 40), `dari`/`sampai` (`YYYY-MM-DD` Jakarta, inklusif, pada waktu masuk) atau `hari` (1, 7, 30, atau 90; jendela bergulir N x 24 jam terakhir, sama dengan preset `pilih-periode.tsx`; tidak boleh bersama `dari`/`sampai`, kalau tidak 400; "Semua waktu" = tanpa parameter), `cari` (kode, kategori, atau alamat; maks 100 karakter). Kolom: No. aduan, Kategori, Alamat, Kecamatan, OPD, Status, Skor prioritas, Tingkat, Jumlah laporan, Masuk. Urut skor menurun lalu tertua; filter dan batas di SQL (`bacaAduanCsv`).
- `/api/unduh/riwayat` query: `cari`, `hasil`, `dari`, `sampai` (sama dengan `listRiwayatPekerjaan`, cakupan operator/petugas sama; lewat `bacaRiwayatPekerjaan`). Kolom: No. aduan, Kategori, Alamat, Selesai, Pengerjaan (hari), Hasil, Penilaian beres, Penilaian belum beres, Rata-rata bintang, Petugas (kosong untuk petugas), Laporan ulang (hari).
- Frontend: tombol "Unduh CSV" cukup tautan ke route ini dengan query filter yang sedang aktif. Tombol CSV lama di Daftar Aduan (di browser, tanpa neutralisasi rumus) sebaiknya diganti.

## Catatan untuk frontend: sub-rencana 05 (verifikasi dan penilaian)

- **Tidak ada buka kembali, keberatan warga, maupun banding OPD** (spec §16.1). Status `dibuka_kembali` serta jenis sengketa `keberatan_warga`/`banding_opd` hanya tersisa di enum; jangan membuat tombol atau layar untuk itu. Baris lama `dibuka_kembali` masih bisa diselesaikan petugas lewat kirim bukti.
- **Tidak ada garansi.** Penilaian "belum beres" tidak memicu klaim garansi; ia membuat aduan baru (laporan ulang) atau menggabung ke yang sudah aktif, dan aduan lama tetap `selesai` dengan penanda "Ada laporan ulang" (`laporanUlang`).
- Aduan `selesai` tanpa "belum beres" ditutup otomatis menjadi `selesai_terverifikasi` oleh cron setelah masa tanggapan (default 14 hari); penilaian "beres" utama menutupnya lebih cepat.
- Sisa hari operator dibekukan seperti petugas (`menunggu_cek_bukti`, `perlu_tinjau_bukti`, `selesai`, `selesai_terverifikasi` selalu `sisaHari` `null` dan tidak dihitung `lewatBatas`).
- Data contoh (seed): n=8 `dikerjakan`; n=9 `perlu_tinjau_bukti` dengan sengketa `bukti_ragu` terbuka; n=13 laporan ulang `didisposisikan` dari aduan `selesai` n=10 (yang sudah punya penilaian "belum beres" dalam masa tanggapannya); n=14 `selesai` sekitar 5 hari lalu, siap dinilai warga demo. Database yang sudah di-seed sebelumnya tetap memakai baris lama (seed hanya menambah baris baru), jadi data lokal/cloud lama tidak berubah bentuk tanpa reset.

## Catatan untuk frontend: sub-rencana 06 (publik dan analitik)

Semua fungsi di bagian "Statistik publik", "Kinerja OPD", "Dashboard admin", riwayat pekerjaan, dan "Unduh CSV" sudah tersedia; halaman tinggal memakainya.

- **Dashboard admin**: ganti hitungan yang kini dibuat di `src/app/admin/page.tsx` (memuat semua aduan lalu `.filter`) dengan `getDashboardAdmin(sesi, periode)` di server component (periode awal `{ hari: 30 }` atau yang dipilih dari query string) dan `muatDashboardAksi(periode)` saat pemilih periode berubah. Bentuk `StatistikDashboardAdmin` lama tidak sama dengan `DashboardAdmin`; badge sidebar tetap dari `ambilBadgeAdmin`. KPI bukan partisi (lihat catatan di bagian dashboard). `perluTindakan.buktiPerluDitinjau` menghitung aduan berbeda.
- **Beranda publik dan footer**: `getBerandaPublik()` memberi `tuntas`, `persenTerverifikasi`, `responsJam`, `titikRawan`, `terbaru`. Null berarti "Belum cukup data", bukan 0. `getStatistikPengunjung()` (hari ini, bulan ini, tahun ini, total; dihitung dari `visitors`) mengembalikan `null` bila belum diatur: sembunyikan seluruh blok "Statistik Pengunjung" di footer.
- **Garansi**: tidak ada garansi (spec §16). Ganti "Garansi Mutu" dengan jumlah titik rawan yang dipantau (`titikRawan` dari `getBerandaPublik`/`getStatistikPublik`), tautkan ke daftar `listTitikRawan`.
- **Peta**: `listPetaPublik` memuat paling banyak 2.000 titik; bila hasil penuh, beri tahu pengguna agar mempersempit filter. Aduan `menunggu_verifikasi` tampil dengan label "Belum terverifikasi"; `ditolak` tidak pernah tampil. Foto lewat `/api/foto-publik/[kode]/[jenis]` (WebP <= 1024 px); jangan menambahkan query string pada URL itu.
- **Placeholder foto**: `fotoUrl`/`fotoSebelumUrl` bisa `null`; pakai `FOTO_PLACEHOLDER` (lihat "Laporan tanpa foto").
- **Papan transparansi dan peringkat**: `getTransparansiPublik(periode)` (1/3/6/12 bulan, saring query string dengan `adalahPeriodeBulan`); OPD dengan `peringkat: null` tampil "Belum cukup data" (< 3 aduan selesai dalam periode).
- **Unduh CSV**: tombol hanya tautan ke `/api/unduh/aduan` atau `/api/unduh/riwayat` dengan query filter aktif; ganti unduhan CSV di browser pada Daftar Aduan agar sel rumus dinetralkan di server.
- **Vercel Web Analytics**: `<Analytics />` dari `@vercel/analytics/next` sudah terpasang di `src/app/layout.tsx`. Tinggal aktifkan Web Analytics di dashboard Vercel, dan isi `VERCEL_ANALYTICS_TOKEN`, `VERCEL_PROJECT_ID` (dan `VERCEL_TEAM_ID` bila project milik Team). Tanpa itu `getStatistikPengunjung()` tetap `null`.
- **Sumber data dan cache**: tidak ada tabel ringkasan atau `pg_cron`; semuanya dihitung langsung dengan indeks, lalu di-cache Next (tag `aduan-publik`). Angka publik segar setelah `revalidateTag("aduan-publik", "max")` yang sudah dipanggil semua aksi yang mengubah data tampil.

## Notifikasi (semua role)

Sejak 07A semua notifikasi adalah baris `notifikasi` yang ditulis **saat kejadian** (di savepoint transaksi aksi; gagal = dicatat, aksi utama tetap sukses). Tidak ada lagi item sintetis dari status aduan atau antrean, tidak ada baris "dibaca" palsu, dan tidak ada dedupe regex. Event sebelum 07A tidak di-backfill: warga/operator hanya melihat baris yang dulu memang tersimpan. Badge lonceng **semua role** = `hitungBelumDibaca(sesi)`; angka antrean (Laporan Masuk, Verifikasi Bukti, Tugas Masuk, Tindak Lanjut) tetap angka sidebar sendiri dan tidak lagi ditambahkan ke lonceng.

### Aturan domain: `src/domain/notifikasi.ts` (boleh diimpor komponen client)

| Ekspor | Isi |
|---|---|
| `KATEGORI_NOTIFIKASI` | Tab per role: admin `laporan`, `verifikasi_bukti`, `persetujuan`, `batas_waktu`; operator & petugas `tugas`, `hasil_cek`, `keputusan_admin`; warga `status`, `penilaian` |
| `kategoriNotifikasi(peran, jenis)` | Kategori `jenis` untuk penerima ber-role `peran` (jenis tak dikenal → kategori pertama role) |
| `jenisDalamKategori(peran, kategori)`, `adalahKategori(peran, nilai)` | Kebalikan pemetaan; cek nilai tab |
| `PREF_NOTIFIKASI` | Kunci preferensi per role + bawaan + `wajib`. Admin: `laporanBaru`, `laporanKritis`, `buktiDitinjau` (wajib), `perpanjangan` (wajib), `lewatBatas`, `ringkasanHarian` (bawaan mati), `browser`, `email`, `whatsapp` (saluran, belum dipakai penulis in-app). Operator: `tugasBaru`, `fotoUlang`, `hasilCek`, `batasWaktu`, `kendalaPetugas`. Petugas: `tugasBaru` (wajib), `fotoUlang` (wajib), `hasilCek`, `batasWaktu`. Warga: `statusLaporan`, `penilaian` |
| `normalisasiPref(peran, tersimpan)` | Preferensi lengkap dari jsonb tersimpan (kunci wajib selalu `true`, nilai bukan boolean → bawaan) |
| `kunciPrefJenis`, `aturanPref`, `harusDikirim(peran, jenis, tersimpan)` | Kunci yang mengatur suatu jenis; `harusDikirim` adalah cermin TS dari saringan SQL penulis |

Format tersimpan tetap `profil.pref_notifikasi` = objek datar `{ kunci: boolean }` (kompatibel dengan prefs admin lama).

### Penulis (internal DAL): `src/server/dal/notifikasi.ts`

`src/server/notifikasi.ts` kini hanya re-export. Setiap insert mengisi `kategori` per role penerima, memeriksa role penerima, dan menghormati preferensi (`kunci` opsional, `on conflict (penerima_id, kunci) do nothing`).

Semua notifikasi petugas yang terkait aduan (`tugas_baru`, `foto_ulang`, `bukti_ditinjau`, `aduan_selesai`, `tanggapan`, `tindak_lanjut_kendala`, `pengingat_batas`) bertautan ke detail tugas `/petugas/aduan/<id>`; notifikasi akun petugas ke `/petugas/profil`.

| Fungsi | Kejadian → penerima (jenis, kategori) |
|---|---|
| `notifikasiAduanBaru(tx, aduanId)` | Aduan baru: admin (`laporan_baru`/`laporan_kritis`, laporan) + **pelapor (`laporan_diterima`, status; baru)** |
| `notifikasiStatusAduan(tx, aduanId, dari, ke, catatan)` | Disposisi: operator OPD (`aduan_disposisi`, tugas, tautan `/opd/tugas-masuk`) + pelapor (`laporan_diteruskan`). Ditolak: pelapor. Dikembalikan operator (`didisposisikan` → `menunggu_verifikasi`): semua admin (`aduan_dikembalikan`, kategori laporan, `/admin/laporan-masuk?id=<id>`; isi memuat alasan OPD; warga tidak diberi tahu). Dikerjakan: petugas (`tugas_baru`) + pelapor (`aduan_dikerjakan`). Perlu tinjau bukti: admin (`bukti_ditinjau`, wajib). Foto ulang: petugas + **operator OPD (`foto_ulang`, keputusan_admin; baru)**. Selesai: pelapor (`aduan_selesai`, penilaian, tautan `/warga/verifikasi?kode=…`, bila `notifPelaporSelesai`) + operator + **petugas aduan itu (`aduan_selesai`, hasil_cek, `/petugas/aduan/<id>`; baru 07B)**. Dibuka kembali: operator |
| `notifikasiTugasPetugas(tx, aduanId, petugasId)` | **Baru**: `gantiPetugas` ke petugas lain → petugas baru (`tugas_baru`) |
| `notifikasiPerpanjangan(tx, aduanId, hari, alasan)` | Admin (`perpanjangan`, persetujuan, wajib) |
| `notifikasiKeputusanPerpanjangan(tx, aduanId, setujui, hari, catatan?)` | **Baru** (dipanggil `putuskanPerpanjangan`): operator OPD aduan (`keputusan_perpanjangan`, keputusan_admin, tautan `/opd/tugas/<id>`) |
| `notifikasiKendala(tx, aduanId, alasan)` | **Baru** (`laporkanKendala`): operator OPD (`kendala`, tugas, `/opd/tindak-lanjut`); catatan petugas tidak disalin |
| `notifikasiTindakLanjutKendala(tx, aduanId, petugasId)` | **Baru** (`tindaklanjutiKendala`): petugas pelapor kendala (`tindak_lanjut_kendala`, tugas, `/petugas`) |
| `notifikasiLaporanDigabung(tx, laporanIds, tujuanId)` | **Baru** (`gabungkanAduan`, dalam transaksi yang sama): pemilik tiap laporan yang dipindah (utama dan pendukung), satu per pemilik (`laporan_digabung`, status, `/warga/aduan/<tujuan>`) |
| `notifikasiLaporanDitolak(tx, laporanId, alasan)` | **Baru** (`tolakLaporanMenungguAi`, `jadikanAduanDariLaporan` tidak relevan): pemilik laporan itu (`laporan_ditolak`, `/warga/laporanku`). Penolakan admin (`tolakAduan`) tetap lewat `notifikasiStatusAduan`: pemilik setiap laporan aduan itu |
| `notifikasiPenilaian(tx, aduanId, nilai, tanpaOperator?)` | **Baru** (`catatTanggapan`): operator OPD dan petugas aduan (`tanggapan`, hasil_cek). `belum_beres` yang membuat aduan baru: operator hanya mendapat `laporan_ulang` (tidak dobel). Penilaian `belum_beres` membawa `isi` "Warga mengirim laporan ulang. Admin akan memverifikasinya sebelum menjadi tugas baru."; antarmuka membedakannya dari "sudah beres" lewat judul (`penilaianBelumBeres(jenis, judul)` di `src/components/ui/ikon-notif.ts`: ikon peringatan kuning, bukan bintang hijau) |
| `notifikasiAkun(tx, profilId, peran, aktif, alasan?)` | **Baru** (`aturTangguhWarga`, `aturAktifAkunDinas`, `aturAktifPetugas`): yang bersangkutan (`akun_ditangguhkan`/`akun_dinonaktifkan`/`akun_dipulihkan`). Hanya dipanggil bila `aktif` benar-benar berubah: aksi yang menetapkan nilai yang sama (`aturAktifAkunDinas`, `aturAktifPetugas`, `aturTangguhWarga`) mengembalikan `{ ok: true }` tanpa notifikasi dan tanpa log; `gantiPetugas` ke petugas yang sama juga tidak menulis apa pun |
| `notifikasiStatusAduan` (tambahan) | `perlu_tinjau_bukti`: petugas juga mendapat `bukti_ditinjau` ("sedang ditinjau admin", `/petugas/aduan/<id>`). Bukti yang gagal cek sistem dan tidak tersimpan tidak membuat notifikasi. Tautan operator `/opd/tugas/<id>` |
| `notifikasiAduanBaru` (tambahan) | Laporan ulang: admin tetap satu notifikasi (judul "Laporan ulang", `laporan_baru`/`laporan_kritis`) dan operator OPD aduan asal satu (`laporan_ulang`, hasil_cek) |
| `kirimNotifikasiTerjadwal(sekarang?, klien?)` | Cron, **idempoten lewat `kunci`** (unik per penerima, `on conflict do nothing`, urutan baris tetap supaya dua cron serempak tidak deadlock): `lewat_batas:<aduan>:<tgl target>` (admin `/admin/aduan/<id>`, operator `/opd/tugas/<id>`), `pengingat_batas:<aduan>:<tgl target>` (operator `/opd/tugas/<id>`, petugas `/petugas/aduan/<id>`), `ringkasan:<tgl Jakarta>` (admin `/admin`, menghitung **aduan berbeda**, ≥ 07.00 WIB), `masa_penilaian:<aduan>` (warga pelapor yang belum menilai, masa tinggal ≤ 3 hari menurut `selesaiPadaSql`/`batasTanggapanSql` di `tanggapan.ts`, `/warga/verifikasi?kode=`). Tanggal pada kunci = tanggal target, jadi perpanjangan memicu pemberitahuan baru. Menghormati prefs per role. Hasil `{ lewatBatas, pengingat, ringkasan, masaPenilaian }` (jumlah baris baru). Dedupe lama lewat `tautan` dihapus: baris lama tanpa `kunci` tidak dikenali, jadi aduan yang sudah lewat batas saat deploy bisa mendapat satu pemberitahuan lagi |

### Pembaca (DAL, semua role): `src/server/dal/notifikasi.ts`

Semua fungsi menerima `SesiPengguna` dan hanya menyentuh baris `penerima_id = sesi.id`.

| Fungsi | Input | Hasil |
|---|---|---|
| `listNotifikasi(sesi, { tab, kategori?, halaman, ukuran })` | `tab: "semua" \| "belum_dibaca"`, `kategori` salah satu tab role (tab asing → kosong), `halaman` ≥ 1, `ukuran` 1–100 | `{ item: ItemNotifikasi[], total }`, terbaru dulu, paginasi di SQL. `ItemNotifikasi = { id, jenis, kategori, judul, isi, tautan, dibaca, dibuatPada (ISO) }`. Baris lama tanpa `kategori` dipetakan dari `jenis` (juga saat menyaring) |
| `hitungBelumDibaca(sesi)` | | `number` (badge lonceng) |
| `sqlBelumDibaca(penerimaId)` | | Potongan SQL yang sama, untuk digabung ke query ringkas badge (dipakai `hitungBadgeAdmin`, `ringkasShellOperator`) |
| `tandaiDibaca(sesi, id)` | id notifikasi | `true` bila milik sesi; id orang lain/tidak ada/bukan uuid → `false`, tidak mengubah apa pun |
| `tandaiSemuaDibaca(sesi, kategori?)` | | Jumlah baris yang berubah |
| `bacaPrefNotifikasi(sesi)` | | Preferensi lengkap role sesi (`Record<string, boolean>`) |
| `simpanPrefNotifikasi(sesi, masukan)`, `simpanPrefNotifikasiTx(klien, sesi, masukan)` | `{ kunci: boolean }` | Hanya kunci role yang boolean dan tidak wajib disimpan, **digabung** ke jsonb tersimpan (kunci lain tetap); mengembalikan preferensi lengkap |

### Realtime: `src/lib/notifikasi-realtime.ts` (klien)

Tabel `notifikasi` ada di publication `supabase_realtime`. Klien browser (`createClient()` dari `@supabase/ssr`) otomatis memakai JWT sesi untuk Realtime, jadi RLS `notifikasi_milik_sendiri` ikut menyaring event: pengguna lain tidak menerima baris orang lain, bahkan bila memasang filter `penerima_id` milik orang lain. Payload UPDATE membawa baris baru lengkap (tanpa `replica identity full`; `old` hanya berisi kunci utama dan tidak dipakai).

| Ekspor | Isi |
|---|---|
| `useNotifikasiRealtime({ userId, onBaru?, onBerubah?, onTersambung? })` | Hook. Satu kanal per mount dengan topik unik `notifikasi:<userId>:<urutan>` (realtime-js memakai ulang kanal bertopik sama selama leave belum selesai, jadi mount ulang StrictMode bisa kehilangan langganan bila topik tetap), dilepas saat unmount atau `userId` berubah; callback boleh berganti tiap render tanpa berlangganan ulang. `onTersambung` dipanggil pada **setiap** SUBSCRIBED, termasuk yang pertama: SUBSCRIBED bisa tiba sebelum postgres_changes di server aktif, jadi event tepat setelah mount bisa terlewat, dan event selama putus hilang; muat ulang badge/daftar dari server di sini. `userId` kosong = tidak berlangganan |
| `berlanggananNotifikasi(klien, userId, pendengar, onStatus?)` | Versi non-React (dipakai hook dan test); mengembalikan fungsi berhenti. Memasang INSERT dan UPDATE dengan filter `penerima_id=eq.<userId>`, mengabaikan payload yang `penerima_id`-nya bukan `userId`, dan menelan galat callback |
| `BarisNotifikasiRealtime` | Baris mentah (nama kolom DB, `penerima_id`, `dibuat_pada`, ...) |

Cara pasang di shell (frontend; komponen tidak diubah oleh 07A). `userId` = id sesi yang sudah dikenal shell, lalu **muat ulang angka dari server**, jangan menambah/mengurangi dari payload (badge harus sama dengan `hitungBelumDibaca`):

```tsx
const router = useRouter();
useNotifikasiRealtime({
  userId: sesi.id,
  onBaru: () => router.refresh(),     // atau panggil action ringan yang memanggil hitungBelumDibaca / ambilBadge*
  onBerubah: () => router.refresh(),  // tandai dibaca di tab lain
  onTersambung: () => router.refresh(), // muat ulang sekali setelah berlangganan dan setiap sambung ulang
});
```

- Shell yang cocok: `admin-shell` (badge dari `ambilBadgeAdmin`), `navbar-warga` (`ambilBadgeWarga`), shell OPD (`ringkasShellOperator`), shell petugas. Di halaman daftar notifikasi, `onBaru` memuat ulang daftar (`muatNotifikasi*Aksi`) dan boleh menampilkan toast dengan `baris.judul`.
- Untuk menghindari badai refresh saat banyak notifikasi masuk bersamaan (mis. cron), debounce 300-500 ms di callback.
- Pasang sekali per shell (bukan per komponen) supaya satu kanal per tab.

### Pembungkus per role (bentuk lama tetap, field hanya ditambah)

| Role | Fungsi | Catatan |
|---|---|---|
| Admin | `muatNotifikasiAdmin(sesi)` (`notifikasi-admin.ts`) | `tersimpan` = 50 baris terbaru dari `listNotifikasi`, kini punya `kategori`. `perpanjangan`/`bukti`/`masuk`/`lewatBatas`/`dibukaKembali` tetap data antrean (bukan notifikasi, tidak masuk badge) |
| Admin | `tandaiSemuaDibaca(sesi, kategori?)` (`notifikasi-admin.ts`), `hitungBadgeAdmin(sesi)` → `{ laporanMasuk, verifikasiBukti, belumDibaca }` | `ambilBadgeAdmin` (`src/app/admin/badge-admin.ts`) kini tanpa SQL: `jumlahNotifikasi = belumDibaca` |
| Admin | `bacaPrefNotifikasi`/`simpanPrefNotifikasi` (`admin-kelola.ts`, bentuk `{ pref, email, hp }`) | Bawaan dari domain; `buktiDitinjau` dan `perpanjangan` selalu dibaca `true`. Simpan kini **menggabung** ke jsonb tersimpan (`simpanPrefNotifikasiTx`), kunci wajib tidak ditulis |
| Operator | `muatNotifikasiOperator(sesi)` (`opd-tampilan.ts`) | 50 baris terbaru, `kategori` dari kolom. Item `masuk-*`, `foto-*`, `batas-*` dihapus |
| Operator | `ringkasShellOperator(sesi)` | `jumlahNotifikasi` = belum dibaca saja (dulu + tugas masuk + foto ulang) |
| Operator | `bacaPrefNotifOperator`, `simpanPrefNotifOperator` (kini digabung, dan **dipakai penulis**), `tandaiSemuaDibacaOperator(sesi, kategori?)`, `tandaiDibacaOperator(sesi, id)` | |
| Petugas | `muatNotifikasiPetugas(sesi, opsi)` → `{ item, total, belumDibaca }`, `tandaiDibacaPetugas`, `tandaiSemuaDibacaPetugas(sesi, kategori?)`, `bacaPrefNotifPetugas`, `simpanPrefNotifPetugas` (`notifikasi-petugas.ts`, baru) | |
| Warga | `muatNotifikasiWarga(sesi)` (50 terbaru, `tersimpanDb` selalu `true`, `kategori` ditambah), `hitungNotifikasiBelumDibacaWarga`, `tandaiSemuaDibacaWarga`, `tandaiSatuDibacaWarga` (id lama `aduan-…` → `false`, tanpa sisipan), `bacaPrefNotifWarga`, `simpanPrefNotifWarga` (`notifikasi-warga.ts`) | `ambilBadgeWarga` = `hitungBelumDibaca` |

### Server action

Id milik orang lain, tidak ada, atau bukan uuid → `{ ok: false, pesan: "Notifikasi tidak ditemukan." }` (`PESAN_NOTIF_TIDAK_ADA`, generik), tanpa perubahan.

| Action | File | Input → hasil |
|---|---|---|
| `tandaiSemuaDibacaAksi(input?)` | `src/app/admin/actions.ts` | `{ kategori? }` (boleh tanpa argumen) → `{ ok, jumlah }`. Kategori di luar tab role (admin, operator, dan petugas masing-masing) → `{ ok: false, pesan: "Kategori notifikasi tidak valid." }` (`skemaTandaiSemuaNotifikasi(peran)`) |
| `tandaiDibacaAksi({ id })` | `src/app/admin/actions.ts` | baru |
| `tandaiSemuaDibacaOpdAksi(input?)`, `tandaiDibacaOpdAksi({ id })` | `src/app/opd/actions.ts` | `{ kategori? }` → `{ ok, data: { jumlah } }`; mark satu baru |
| `simpanPrefNotifOpdAksi(pref)` | `src/app/opd/actions.ts` | tidak berubah; kini dihormati penulis |
| `muatNotifikasiPetugasAksi({ tab?, kategori?, halaman?, ukuran? })` | `src/app/petugas/actions.ts` | `{ ok, data: { item, total, belumDibaca } }` (bawaan `semua`, 1, 20) |
| `tandaiDibacaPetugasAksi({ id })`, `tandaiSemuaDibacaPetugasAksi({ kategori? })` | `src/app/petugas/actions.ts` | |
| `bacaPrefNotifPetugasAksi()`, `simpanPrefNotifPetugasAksi({ tugasBaru, fotoUlang, hasilCek, batasWaktu })` | `src/app/petugas/actions.ts` | `tugasBaru`/`fotoUlang` wajib (selalu `true`) |
| `tandaiSatuDibacaWargaAksi(id)` | `src/app/warga/notifikasi/actions.ts` | `{ ok: true, data: { selesai: true } }` atau pesan generik |
| `bacaPrefNotifWargaAksi()`, `simpanPrefNotifWargaAksi({ statusLaporan, penilaian })` | `src/app/warga/notifikasi/actions.ts` | baru |

### Catatan untuk frontend

Lihat [Catatan frontend: sub-rencana 07A](#catatan-frontend-sub-rencana-07a).

Penerima: jalur kejadian menulis ke pihak terkait aduan tanpa memeriksa `aktif` (warga yang ditangguhkan tetap menerimanya dan melihatnya setelah dipulihkan); jalur cron hanya ke akun aktif (admin, operator, petugas, warga). `notifikasiAkun` wajib: tidak ada preferensi yang bisa mematikannya.

## Log Aktivitas (admin)

Tiga sumber digabung di SQL oleh `listLogAktivitas`: `riwayat_status` (perubahan status aduan, termasuk tolak, gabung, disposisi, verifikasi bukti), `riwayat_pengaturan` (perubahan pengaturan, kategori, lokasi) dan `log_aktivitas` (aksi lain). Aksi yang sudah punya baris riwayat tidak dicatat dua kali.

### `catatAktivitas(tx, { pelaku, tindakan, objek, rincian? })` (internal DAL, `@/server/dal/log-aktivitas`)
- `tx`: transaksi aksi yang sama (transaksi batal = tidak ada log). `pelaku`: `{ id, role }` (boleh `SesiPengguna`) atau `null` = sistem. `objek`: `{ jenis, id?, label? }` (`aduan` dengan label kode, `akun`, `opd`, `warga`). `rincian`: objek kecil; kunci yang salah satu tokennya (kunci dipecah di batas camelCase, snake_case, kebab-case, huruf kecil, dan angka di ujung token dibuang: `nik2` = `nik`) ada di {nik, ktp, nomorktp, noktp, hp, nohp, wa, nowa, whatsapp, telp, telpon, telepon, handphone, phone, email, alamat, sandi, password, token, secret, otp, kunci, key} dibuang, juga di dalam objek bersarang dan isi array; teks dipotong 300 karakter (`bersihkanRincian`). Nilai teks bebas (mis. `alasan`, `catatan`) tidak disaring isinya: pemanggil tidak boleh memasukkan teks yang bisa memuat data pribadi selain yang memang tampil di UI.
- `catatAktivitasMandiri(input)`: sama, di transaksi sendiri (untuk aksi lewat Supabase Auth, mis. `daftarkanWargaAdminAksi`).
- Kode `tindakan` (`KodeTindakan`, `src/domain/log-aktivitas.ts`) dan pemanggilnya: `koreksi_aduan` (`koreksiAduan`), `abaikan_kandidat_duplikat` (`abaikanKandidatDuplikat`), `ajukan_perpanjangan` (`ajukanPerpanjangan`, operator), `putuskan_perpanjangan` (`putuskanPerpanjangan`, admin; rincian `setujui`, `tambahanHari`), `laporkan_kendala` (`laporkanKendala`, petugas), `tindaklanjuti_kendala` (`tindaklanjutiKendala`, operator), `buat_akun_dinas` (`buatProfilDinas` lewat `buatAkunDinas`, dipakai `buatOpd`, `tambahOperatorOpd`, `tambahPetugasOpd`), `ubah_petugas` (`ubahPetugas`), `aktifkan_akun` / `nonaktifkan_akun` (`aturAktifPetugas`, `aturAktifAkunDinas`), `tangguhkan_warga` / `pulihkan_warga` (`aturTangguhWarga`; rincian `alasan`), `ganti_petugas` (`gantiPetugas`, operator; hanya bila petugas berubah; label kode aduan, rincian `petugasLama`, `petugasBaru` berupa nama; jenis filter pengerjaan), `daftarkan_warga` (`daftarkanWargaAdminAksi`, ditulis setelah akun berhasil dibuat; tanpa data warga), `buat_opd` (`buatOpd`, ditulis saat OPD diaktifkan setelah akun operator ada), `ubah_opd` (`ubahOpd`), `aktifkan_opd` / `nonaktifkan_opd` (`aturAktifOpd`). Penggabungan aduan dibaca dari `riwayat_status` (status `ditolak`, catatan "Digabung ke ...") dan ditampilkan sebagai "Menggabungkan aduan ke aduan lain" (`kalimatTindakan` menerima argumen keempat `catatan`). Tidak dicatat: ubah kata sandi sendiri (`ubahKataSandiAksi`, bukan tindakan admin atas akun lain) dan reset kata sandi akun dinas (belum ada di server).

### `listLogAktivitas(sesi, filter, { nomor, ukuran })` (admin) dan `listPelakuLog(sesi)`
- `filter`: `cari` (kode aduan, catatan, nama pelaku, label objek, kode tindakan; `%` `_` di-escape), `pengguna` (uuid atau `sistem`), `peran`, `jenis` (`verifikasi`, `pengerjaan`, `bukti`, `tanggapan`, `perpanjangan`, `akun`, `pengaturan`; `LABEL_JENIS`), `hari` (hari kalender Asia/Jakarta termasuk hari ini; 1 = hari ini; `null` = semua) atau `dari` / `sampai` (`YYYY-MM-DD` Asia/Jakarta, inklusif; menggantikan `hari`).
- Hasil `{ baris, total }`, filter dan paginasi di SQL, urutan stabil `dibuat_pada desc, sumber, id`. `BarisLog` bentuk lama tetap; tambahan: `objek { jenis, id, label }`, `sumber` (`status` | `pengaturan` | `aktivitas`). `aduan` kini `null` bila objek bukan aduan (komponen menampilkan `objek.label`).
- CSV (`/admin/log/csv`, admin saja, maks 10.000 baris, awalan `= + - @` dinetralkan) memakai `listLogAktivitas` yang sama dan menerima parameter filter yang sama termasuk `dari` / `sampai`; kolom Objek = kode aduan atau label objek.

## Catatan frontend: sub-rencana 07A

- **Halaman notifikasi petugas** `/petugas/notifikasi` (tautan sudah ada di `src/app/petugas/page.tsx`) belum dibuat. Pakai `muatNotifikasiPetugasAksi({ tab?, kategori?, halaman?, ukuran? })`, `tandaiDibacaPetugasAksi({ id })`, `tandaiSemuaDibacaPetugasAksi({ kategori? })`, `bacaPrefNotifPetugasAksi()`, `simpanPrefNotifPetugasAksi(...)` (`src/app/petugas/actions.ts`); tab = `KATEGORI_NOTIFIKASI.petugas`.
- **Realtime:** pasang `useNotifikasiRealtime` sekali per shell (admin-shell, `navbar-warga`, shell OPD, shell petugas) dengan `userId` sesi; di callback muat ulang angka badge/daftar dari server (`router.refresh()` atau aksi muat), debounce 300-500 ms. Jangan menambah/mengurangi badge dari payload. Lihat bagian Realtime di atas.
- **Profil warga:** email, nomor HP, dan NIK tampil sebagai teks terkunci ("Hubungi admin untuk mengubah"); hanya nama dan wilayah yang bisa diubah. Nilai tak sah dari DAL: "NIK tidak valid." / "Nomor HP tidak valid.".
- **Komponen notifikasi admin:** `NotifikasiAdmin` masih memperlakukan item antrean (perpanjangan, bukti, laporan masuk) sebagai "belum dibaca" dan mengelompokkan `tersimpan` sebagai `lain`. Pisahkan: item antrean = daftar kerja (bukan notifikasi, tidak masuk badge); filter "Belum dibaca" dan angka badge memakai `tersimpan[].dibaca` dan `tersimpan[].kategori` agar sama dengan `hitungBadgeAdmin().belumDibaca`.
- **Operator:** `kategori` dari kolom; tombol tandai satu = `tandaiDibacaOpdAksi`.
- **Warga:** halaman `/warga/notifikasi` kini memakai `hitungNotifikasiBelumDibacaWarga` untuk badge dan tidak lagi jatuh ke data contoh bila DAL gagal (daftar kosong, galat dicatat). Detail aduan warga `/warga/aduan/[id]` tidak lagi menimpa data DB dengan data contoh: id uuid lewat `getAduan`, kode (`ADH-`/`ADU-`) lewat `getAduanWargaByKode` (sejak 07B; aduan warga lain yang terbuka di peta publik dimuat satu per kode lewat `getAduanPublikTanpaCache`, tanpa timeline); tidak ketemu = 404. Saklar WhatsApp/email di halaman notifikasi masih state lokal; preferensi in-app lewat `bacaPrefNotifWargaAksi`/`simpanPrefNotifWargaAksi`. Notifikasi lama berlink `aduan_selesai` dapat menunjuk ke halaman verifikasi lama.
- **Petugas (shell):** badge lonceng petugas belum dipasang di shell. DAL sudah ada: `hitungBelumDibaca(sesi)` (juga `muatNotifikasiPetugas(...).belumDibaca`). Frontend perlu memanggilnya di layout/shell petugas dan memasang `useNotifikasiRealtime`.
- **Warga:** daftar notifikasi warga sebaiknya dikelompokkan memakai field `kategori` (`status` | `penilaian`) dari DAL, bukan menurunkannya lagi dari `jenis` di klien.
- **Log aktivitas:** UI filter admin perlu kolom tanggal `dari` / `sampai` (diteruskan ke `listLogAktivitas` dan ke URL `/admin/log/csv`).

## Pengaturan, prioritas, dan cron (sub-rencana 07B)

### Pengaturan: versi dan simpan aman (07B Task 1)

- `bacaPengaturanLengkap(sesi)` mengembalikan `PengaturanLengkap & { versi: string }`. `versi` = sha1 dari seluruh nilai tersimpan.
- `simpanPengaturan(sesi, bagian, ubah, versiDibaca)` (admin): transaksi, baris `pengaturan` dikunci `for update`; bila `versiDibaca` beda dari versi terkini: `{ ok: false, pesan: "Pengaturan sudah diubah admin lain. Muat ulang." }` tanpa menyimpan apa pun. Sukses: `{ ok: true, kunciBerubah }` (kosong = tanpa perubahan, tidak ada riwayat). `ambangKeyakinanAi` hanya 0,65 / 0,75 / 0,85: nilai yang nyaris (toleransi float 1e-4) ditulis sebagai nilai tepatnya, dan dibandingkan dengan toleransi (kolom `real` membaca balik 0,65 dengan selisih kecil) sehingga menyimpan nilai yang sama bukan perubahan.
- `simpanPengaturanAksi({ bagian, ubah, versi })`: `versi` wajib (formulir mengirim `pengaturan.versi` yang dimuat). Revalidate tag `pengaturan` bila ada kunci berubah, ditambah `aduan-publik` bila ambang, bobot, atau `jamBerhentiSaatCek` berubah. `tambahKategoriAksi`/`ubahKategoriAksi` sukses merevalidasi `pengaturan` dan `aduan-publik`.
- `bacaAmbangTersimpan()` (server, ter-cache tag `pengaturan`) melempar saat DB galat (tidak menyimpan bawaan di cache); layout menangkapnya untuk render itu saja. Fungsi `"use cache"` di `publik.ts` (peta, detail) membaca ambang di dalam fungsi dan ber-tag `pengaturan` + `aduan-publik`.

### Lokasi penting: skor dan validasi server (07B Task 2)

- `tambahLokasiPenting(sesi, daftar)`, `ubahLokasiPenting(sesi, id, v)`, `hapusLokasiPenting(sesi, id)` (admin) mengembalikan `{ ok: true, dihitungUlang }` atau `{ ok: false, pesan }`; skor aktif dihitung ulang di transaksi yang sama.
- Validasi di server (`src/domain/lokasi-penting.ts`: `validasiLokasi`, `validasiDaftarLokasi`): nama 3–120 (awalan `=`, `+`, `-`, `@`, versi fullwidth ＝＋－＠, spasi, dan karakter tak terlihat seperti zero-width/BOM dibuang), jenis `sekolah|rumah_sakit|jalan_utama|lainnya`, lat −11…6, lng 95…141, radius bulat 10–2000 m, tambahan skor bulat 0–30. Impor maks. 500 baris, semua-atau-tidak; pesan `Baris N: ...` untuk baris pertama yang salah (`N` = field `baris` yang dikirim klien, nomor baris berkas, atau urutan 1..n); duplikat nama+koordinat dalam berkas ditolak (`Baris N: duplikat dengan Baris M`); duplikat terhadap lokasi yang sudah ada di DB tidak diperiksa (diterima).
- `tambahLokasiAksi`/`ubahLokasiAksi`/`hapusLokasiAksi` sukses merevalidasi tag `aduan-publik`.

### Batas waktu konsisten (07B Task 3)

- `statusTanpaSisa(jamBerhentiSaatCek)` (`@/domain/status`, murni) menggantikan `STATUS_TANPA_SISA` dan `statusTanpaLewatBatas`; `sqlStatusTanpaSisa(jam)` (`@/server/dal/batas-waktu`) membuatnya jadi daftar SQL untuk `status::text not in (...)`. Dipakai: dashboard admin (`getDashboardAdmin`, halaman `/admin`), `getKinerjaOpd`/`bacaKinerjaMentah` (admin, operator, papan publik), `getBerandaOperator`, `listPetugasOpd` (`lewatBatas`), `listTugasAktif`, `listTugasPetugas` (urutan dan `sisaHari`), `getDetailTugasPetugas`, `ringkasanBerandaPetugas` (tugas menunggu cek ikut dihitung bila saklar mati), `muatNotifikasiAdmin`, dan cron `kirimNotifikasiTerjadwal`. Setiap panggilan DAL membaca pengaturan sekali, paralel dengan bacaan lain bila tidak ada ketergantungan.
- `hariBatasDisposisi(batasKategoriHari, skor, ambangKritis)` (`@/domain/batas-waktu`, murni): Kritis = `max(1, ceil(hari/2))`, selain itu `hari`.

### Cron terjadwal dari database (07B Task 5)

- `internal.panggil_cron()` (SQL, `security definer`, `search_path=''`, `execute` dicabut dari public/anon/authenticated/service_role; hanya `postgres`/pg_cron) membaca Vault `aduhai_cron_url` dan `aduhai_cron_secret`, lalu mengantre `net.http_get(url, Authorization: Bearer <secret>, timeout 60000 ms)` dan mengembalikan id permintaan pg_net (`bigint`). Rahasia kosong/belum ada, atau URL bukan `https://` (kecuali `http://localhost`/`127.0.0.1`): mengembalikan `null` tanpa galat, hanya `raise notice` tanpa nilai rahasia.
- Job pg_cron `aduhai-proses` (`*/10 * * * *`, `select internal.panggil_cron()`), dibuat idempoten oleh migrasi `cron_jadwal` (`cron.schedule` dengan nama sama = upsert). pg_net asinkron: DB tidak menunggu respons route; hasil di `net._http_response`. Timeout 60 detik = `maxDuration` route `GET /api/cron/proses-ai`.


## Catatan frontend: sub-rencana 07B

- **Ambang prioritas lewat context.** `AmbangProvider` (`src/components/ambang-prioritas.tsx`, dipasang di `layout.tsx` dengan ambang dari server) menggantikan state modul `prioritas-klien`. Komponen client memakai `useTingkatPrioritas()` (fungsi `skor -> tingkat`) atau `useAmbangPrioritas()`; jangan mengimpor ambang bawaan langsung supaya SSR dan hidrasi sama dengan nilai tersimpan. Helper murni (`infoPrioritas`, `warnaPrioritas`, `warnaSkor`) menerima fungsi `tingkatDari` sebagai parameter.
- **Kinerja admin.** `/admin/kinerja` memakai rumus tunggal `getKinerjaAdmin` (sama dengan papan publik dan `/opd/kinerja`). Pemilih periode berupa Select `?periode=1|3|6|12` bulan (bawaan 3, bulan kalender Jakarta). Pemilih lama (hari ini, 7/30/90 hari, semua, rentang tanggal) dihapus; padanan terdekat 30 hari = 1, 90 hari = 3, semua = 12. Komponen `src/components/admin/kinerja-opd.tsx` kini merender data teragregasi dari server, bukan menghitung ulang di klien.
- **Halaman pengaturan.** Kirim `pengaturan.versi` (dari `bacaPengaturanLengkap`) bersama setiap simpan. Pesan konflik `"Pengaturan sudah diubah admin lain. Muat ulang."` ditampilkan apa adanya (bukan galat umum) dan tombol/aksi muat ulang disediakan; tidak ada yang tersimpan sebagian. Ambang AI hanya tiga pilihan: Sedang 0,65, Tinggi 0,75, Sangat tinggi 0,85. Saklar jam berhenti memengaruhi semua halaman (admin, OPD, petugas, kinerja) dengan aturan yang sama.
- **Impor CSV lokasi penting.** Maksimal 500 baris, semua-atau-tidak. Bila ada baris rusak, galat server berisi pesan untuk baris pertama yang salah (`Baris N: ...`); tampilkan pesan itu apa adanya, perbaiki, lalu unggah ulang. Koordinat di luar Indonesia (lat -11..6, lng 95..141) dan nilai berawalan rumus (`=`, `+`, `-`, `@`) ditolak atau dinetralkan di server; validasi klien hanya kemudahan.
- **Timeline warga.** Catatan pada timeline warga disaring di server (allowlist `catatanTimelineWarga`). Tampilkan `catatan` bila tidak `null`, selain itu teks bawaan per status. Jangan mengambil catatan dari sumber lain.
- **Detail aduan warga menurut kode.** `/warga/aduan/[kode]` memakai `getAduanWargaByKode(sesi, kode)` (menerima `ADH-` atau `ADU-` milik sendiri), bukan memuat daftar publik 100 item. Bila `null`, coba `getAduanPublikTanpaCache(kode)` untuk aduan publik milik orang lain (tanpa timeline); bila tetap kosong, 404.
- **Shell petugas.** Badge lonceng belum dipasang: panggil `hitungBelumDibaca(sesi)` di layout/shell petugas dan pasang `useNotifikasiRealtime`, lalu muat ulang angka dari server (tanpa menambah/mengurangi dari payload).
- **Notifikasi warga.** Kelompokkan memakai field `kategori` (`status` | `penilaian`) dari DAL, bukan menurunkannya dari `jenis` di klien.
- **Log aktivitas.** Filter tanggal `dari` / `sampai` diteruskan ke `listLogAktivitas` dan URL `/admin/log/csv`.

## Login Google (07C)

Hanya untuk **warga**. Akun dinas (admin, operator, petugas) tetap masuk dengan email + kata sandi; bila akun dinas mencoba lewat Google, sesi dibuang dan diarahkan ke `/masuk?galat=google-dinas`. Google sudah membuktikan kepemilikan email, jadi warga Google tidak memakai kata sandi maupun OTP email.

Alur singkat:

```
Tombol Google (/masuk atau /daftar) → mulaiGoogleAksi → Google → GET /auth/callback?code=…
  ├─ profil warga aktif       → /warga
  ├─ belum punya profil       → /daftar?mode=google (layar "Lengkapi data") → lengkapiGoogleAksi → /warga
  └─ gagal / dinas / nonaktif → /masuk?galat=…
```

### `mulaiGoogleAksi()`: mulai login Google

- **Lokasi:** `@/app/masuk/actions`, server action. Dipakai tombol "Masuk dengan Google" (`/masuk`) dan "Daftar dengan Google" (`/daftar`); keduanya sama.
- **Input:** tidak ada. **Hasil:** tidak pernah kembali (`Promise<never>`): redirect ke halaman pilih akun Google (`prompt=select_account`), atau ke `/masuk?galat=google` bila URL OAuth gagal dibuat.
- **Cara kerja:** `signInWithOAuth({ provider: "google" })` dengan PKCE; verifier ditulis ke cookie oleh client Supabase server. `redirectTo` = origin permintaan + `/auth/callback` (`bangunRedirectGoogle` di `@/domain/oauth`: host divalidasi, jatuh ke `NEXT_PUBLIC_SITE_URL` bila header host tidak sah). Tidak ada parameter `next`; tujuan akhir ditentukan server. Cookie `aduhai_sesi_singkat` (pilihan "ingat saya" mati dari login sandi sebelumnya) dihapus dulu, jadi sesi Google selalu bertahan seperti "ingat saya".
- **Pemanggilan dari klien:** di dalam `startTransition` atau sebagai `<form action>`, supaya redirect ke URL luar (Google) dijalankan Next.js sebagai navigasi penuh.

```tsx
const [proses, mulai] = React.useTransition();
<TombolGoogle label="Masuk dengan Google" onClick={() => !proses && mulai(() => mulaiGoogleAksi())} />
```

### `GET /auth/callback`: tukar kode OAuth jadi sesi

- **Lokasi:** `src/app/auth/callback/route.ts`, logika di `prosesCallbackGoogle(code, deps)` (`@/server/auth-google`) dan `tujuanSetelahOAuth(profil)` (`@/domain/oauth`, murni).
- **Input:** query `code` dari Supabase. Redirect akhir memakai origin tervalidasi (`originSah`); bila host tidak sah dan `NEXT_PUBLIC_SITE_URL` kosong, jatuh ke `request.nextUrl.origin`.

| Keadaan | Tindakan | Arah |
|---|---|---|
| Tanpa `code`, kode gagal ditukar, atau galat tak terduga | (sesi dibuang bila sudah terbentuk) | `/masuk?galat=google` |
| Profil warga aktif | sesi dipertahankan | `/warga` |
| Belum ada profil | sesi dipertahankan | `/daftar?mode=google` |
| Profil admin, operator, atau petugas | `signOut({ scope: "local" })` | `/masuk?galat=google-dinas` |
| Profil warga nonaktif | `signOut({ scope: "local" })` | `/masuk?galat=nonaktif` |

`signOut` lokal hanya menghapus sesi di peramban ini; sesi akun yang sama di perangkat lain tidak dicabut.

### `bacaAkunGoogleTertunda()`: data awal layar "Lengkapi data"

- **Lokasi:** `@/server/akun-google`, hanya di server. Dipanggil `src/app/daftar/page.tsx` saat `?mode=google`, di dalam `<Suspense>`.
- **Hasil:** `{ email, nama } | null`. `email` dari sesi (`auth.getUser()`); `nama` dari metadata Google (`full_name`, lalu `name`, kosong bila tidak ada).
- **Redirect:** profil sudah ada → beranda role-nya (`BERANDA_ROLE`); profil nonaktif → `/masuk?galat=nonaktif`. Tidak ada user, atau user tanpa identitas Google (`punyaIdentitasGoogle` di `@/domain/oauth`, mis. akun email + kata sandi) → `null` (halaman lalu mengarahkan ke `/masuk?galat=google`).

### `lengkapiGoogleAksi(input)`: buat profil warga untuk akun Google

- **Lokasi:** `@/app/daftar/actions`, server action. Logika di `lengkapiProfilGoogle(user, input)` (`@/server/daftar-google`).
- **Input:** `InputDataWarga` (objek biasa, sama dengan daftar biasa): `nama`, `nik`, `noHp`, `email`, `kota`, `kecamatan`, `kelurahan`, `setuju`. **`email` dari input diabaikan**; server selalu memakai email sesi. Tanpa kata sandi dan OTP.
- **Hasil (`HasilDaftar`):** `{ ok: true }` (profil `warga` aktif dibuat, sesi sudah ada; arahkan ke `/warga`) atau `{ ok: false, pesan, field? }`.

| Keadaan | Hasil |
|---|---|
| Tidak ada sesi, atau sesi tanpa identitas Google | `{ ok: false, pesan: "Sesi Google berakhir. Masuk dengan Google lagi." }` |
| Format data salah | sama dengan `validasiDataWarga` (`field` + pesan) |
| Profil sudah ada | `{ ok: false, pesan: "Akun ini sudah terdaftar. Silakan masuk." }` |
| NIK / nomor HP / email dipakai akun lain | `{ ok: false, field, pesan }` dari `PESAN_TERPAKAI` |
| Kecamatan tidak ada di kota itu | `{ ok: false, field: "kecamatan", pesan: "Pilih kecamatan." }` |
| Galat lain | `{ ok: false, pesan: "Pendaftaran gagal. Coba lagi." }` |

Bila gagal, user auth Google **tidak** dihapus (beda dengan daftar email): pengguna bisa langsung mencoba lagi dengan sesi yang sama.

### `providerAkunEmail(email)`: provider identitas sebuah email

- **Lokasi:** `@/server/dal/profil`, internal (server-only). Membaca `auth.identities` join `auth.users` (email dibandingkan huruf kecil).
- **Hasil:** `string[]`, mis. `["google"]`, `["email", "google"]`, atau `[]`.
- **Dipakai:** `hasilEmailTerpakai(email, providerAkunEmail)` (`@/server/lapor/daftar`) di `mulaiDaftarWarga` (`kirimOtpDaftarAksi`), baik saat cek keunikan sebelum `signUp` maupun sebagai cadangan sesudahnya. Bila email sudah terdaftar dan hanya punya identitas Google, daftar email + kata sandi menjawab `{ ok: false, field: "email", pesan: "Email ini sudah terhubung dengan Google. Lanjutkan dengan tombol Google." }`. Selain itu tetap `"Email sudah dipakai akun lain."`.

### `statusAkun()`: status login lengkap

- **Lokasi:** `@/server/auth`, hanya di server. Di-cache per request.
- **Hasil:** `"tamu"` (belum login) | `"tanpa-profil"` (login Google, data belum dilengkapi) | `"nonaktif"` | `SesiPengguna`.
- `getSesi()` dan `requireRole()` memakai fungsi ini. `requireRole`: tamu/nonaktif → `/masuk`, tanpa profil → `/daftar?mode=google`, role salah → beranda role-nya. Jadi akun Google yang belum melengkapi data tidak bisa membuka halaman warga mana pun.

### Nilai `?galat=` di `/masuk`

Dibaca `bacaGalatMasuk(searchParams.galat)` (`@/domain/oauth`); nilai lain diabaikan. Pesan dari `PESAN_GALAT_MASUK`:

| `galat` | Pesan |
|---|---|
| `google` | "Masuk dengan Google gagal atau dibatalkan. Coba lagi." |
| `google-dinas` | "Akun dinas masuk dengan email dan kata sandi, bukan Google." |
| `nonaktif` | "Akun tidak aktif. Hubungi admin." |

### Catatan frontend: 07C

- **`/masuk`:** `page.tsx` membaca `?galat=` di dalam `<Suspense>` (fallback: form tanpa galat) dan meneruskan `galatAwal` ke `FormMasuk`. Pesan tampil di `PesanGalat` yang sudah ada sampai form email dikirim.
- **`/daftar`:** `?mode=google` merender `FormDaftar akunGoogle={{ email, nama }}`; tanpa sesi Google → `/masuk?galat=google`. Mode Google: email terisi dari sesi dan read-only (hanya tampilan), kata sandi disembunyikan, tombol kirim memanggil `lengkapiGoogleAksi` lalu layar "Pendaftaran berhasil" → `/warga`. Tanpa `?mode=google` form berjalan seperti biasa (kata sandi + OTP email).
- **Persetujuan:** isi Kebijakan Privasi diekspor sebagai `IsiKebijakanPrivasi` (`@/components/auth/dokumen-legal`), dipakai dialog persetujuan dan halaman publik `/privasi`. `/privasi` juga dipakai sebagai URL Privacy policy di layar persetujuan OAuth Google. Isi Ketentuan Layanan diekspor sebagai `IsiKetentuanLayanan`, dipakai dialog yang sama dan halaman publik `/ketentuan` (URL Terms of service di Branding Google).
- **Layar Lengkapi data (mode Google):** tanpa stepper, tanpa field email (email tampil sebagai teks di kotak "Terhubung dengan Google"), tanpa tombol ganti akun. Galat server untuk field `email` ditampilkan sebagai galat umum.
- **Akun lama:** akun email + kata sandi yang emailnya sama dengan akun Google otomatis tertaut oleh Supabase; kata sandinya tetap berlaku.
- Konfigurasi Google Cloud dan Supabase: [panduan-setup.md](panduan-setup.md#login-google-warga).

## Belum tersedia

Semua fungsi inti sudah ada. Yang tersisa hanya opsional dan di luar cakupan lomba:

| Fitur | Catatan |
|---|---|
| Notifikasi WhatsApp, email, dan push browser | Opsional; notifikasi dalam aplikasi (Realtime) sudah tersedia. Saklar WhatsApp/email di UI masih state lokal |
| OTP (masuk dengan nomor HP, verifikasi ganti email/HP) | Menunggu penyedia SMS; sementara email, HP, dan NIK warga terkunci di profil |

Pekerjaan deploy (migrasi cloud, rahasia Vault, env Vercel, Analytics) ada di [panduan-setup.md](panduan-setup.md#deploy).
