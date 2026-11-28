# API untuk Tim Frontend

ADUHAI tidak memakai REST API terpisah. Frontend memanggil backend lewat dua cara:

1. **Server action** dari form atau tombol (`"use server"`, di `src/app/**/actions.ts`).
2. **Fungsi DAL** yang dipanggil langsung dari Server Component (`src/server/dal/`).

Route handler (`app/api/**/route.ts`) hanya dibuat untuk hal yang tidak bisa dilakukan dua cara di atas, misalnya endpoint yang dipanggil `pg_cron`.

Aturan untuk frontend:
- Jangan query database atau Supabase (selain Auth, Storage, Realtime) dari komponen. Pakai fungsi di dokumen ini. Kalau yang dibutuhkan belum ada, minta ke backend.
- Fungsi DAL yang membaca data per role menerima `SesiPengguna` dan membatasi data sesuai role. Pengecualian: `cariAduanDalamRadius` (tanpa batas role, untuk cek duplikat), `listAduanPublik`/`listAduanPublikTanpaCache` (data publik), dan `bacaProfil` (internal untuk auth). Frontend tidak perlu dan tidak boleh memfilter hak akses sendiri.
- Layout BUKAN batas hak akses: Next.js merender segmen page terlepas dari layout. Setiap page dan server action yang menyentuh data per role wajib memanggil `requireRole(...)` atau `getSesi()` sendiri, lalu meneruskan sesinya ke DAL.
- Server action mengembalikan objek hasil `{ ok: true, ... } | { ok: false, pesan: string }` untuk kesalahan yang perlu ditampilkan ke pengguna, misalnya password salah. Exception hanya dipakai untuk bug.

## Auth

Status: **Tersedia** (sub-rencana 01, Task 4).

| Fungsi | Lokasi | Keterangan |
|---|---|---|
| `masuk(state, formData)` | `app/masuk/actions.ts` | Dipakai dengan `useActionState`. Field `email`, `password`. Gagal → `{ ok: false, pesan }`. Berhasil → redirect ke beranda role |
| `masukCepat(role)` | `app/masuk/actions.ts` | Login akun demo. Melempar error jika `DEMO_LOGIN_ENABLED` bukan `true`. Gagal login → `{ ok: false, pesan }` |
| `keluar()` | `app/masuk/actions.ts` | Logout lalu redirect ke `/` |
| `getSesi()` | `server/auth.ts` | `SesiPengguna \| null`. Di-cache per request. `null` juga jika profil `aktif=false` |
| `getSesiDariUserId(id)` | `server/auth.ts` | Versi tanpa cookie, dipakai `getSesi` dan test |
| `requireRole(...roles)` | `server/auth.ts` | Dipanggil di setiap `page.tsx` (dan server action) area role. Tanpa sesi → `/masuk`. Role salah → beranda role-nya |
| `BERANDA_ROLE` | `server/auth.ts` | Peta role → path beranda |
| `AKUN_DEMO`, `AKUN_DEMO_TAMBAHAN` | `lib/akun-demo.ts` | Kredensial akun demo (dipakai login cepat dan seed) |

```ts
type Role = "warga" | "admin" | "operator" | "petugas";
type SesiPengguna = { id: string; role: Role; opdId: string | null; nama: string };
type HasilMasuk = { ok: false; pesan: string } | null;
```

Catatan untuk frontend:
- Tiap `page.tsx` area role memanggil `await requireRole(<role>)` sendiri (di komponen dalam `<Suspense>`, syarat Cache Components). Layout tidak memberi proteksi, jadi tidak ada guard di layout.
- `proxy.ts` hanya cek optimistis: tanpa sesi login, path `/warga`, `/admin`, `/opd`, `/petugas` dibalas 307 ke `/masuk` (`perluLogin` di `lib/rute.ts`). Cek role sebenarnya ada di page.

Beranda per role: warga `/warga`, admin `/admin`, operator `/opd`, petugas `/petugas`.

Akun demo (data lokal dan demo juri):

| Role | Email |
|---|---|
| Warga | `warga@demo.aduhai.id` |
| Admin | `admin@demo.aduhai.id` |
| Operator DPU | `operator.dpu@demo.aduhai.id` |
| Petugas DPU | `petugas.dpu@demo.aduhai.id` |
| Operator Dishub | `operator.dishub@demo.aduhai.id` |
| Petugas Dishub | `petugas.dishub@demo.aduhai.id` |

Password diambil dari env `DEMO_PASSWORD`. Akun dibuat oleh `scripts/seed.ts` (`seed(db, authAdmin)`, idempoten).

## Aduan

Status: **Tersedia** untuk `listAduan`, `getAduan`, `cariAduanDalamRadius`, `ubahStatusAduan` (`src/server/dal/aduan.ts`). `listAduanPublik` **Tersedia** di `src/server/dal/publik.ts`.

Fungsi yang membaca data per role (`listAduan`, `getAduan`, `ubahStatusAduan`) menerima `SesiPengguna` dan menegakkan cakupan sendiri; halaman tetap wajib memanggil `requireRole`. Yang tidak menerimanya: `cariAduanDalamRadius` (tidak dibatasi role, untuk cek duplikat), `listAduanPublik`/`listAduanPublikTanpaCache` (data publik), `bacaProfil` (internal auth).

| Fungsi | Keterangan |
|---|---|
| `listAduan(sesi, { status?: StatusAduan[], limit? }): Promise<AduanRingkas[]>` | Urut `skor_prioritas desc, dibuat_pada asc`, `limit` default 50. Cakupan: admin semua; operator `opd_id` sendiri; petugas `petugas_id` sendiri; warga aduan yang punya laporannya |
| `getAduan(sesi, id): Promise<AduanRingkas \| null>` | Cakupan sama; `null` jika tidak ada atau di luar cakupan |
| `cariAduanDalamRadius({ lat, lng }, radiusM, { statusAktifSaja? }): Promise<{ id, kode, jarakM }[]>` | PostGIS `ST_DWithin` pada `geography`, urut jarak. Tanpa batas role (untuk cek duplikat 20 m). Status aktif = selain `ditolak`, `selesai`, `selesai_terverifikasi` |
| `ubahStatusAduan(aktor: { sesi } \| "sistem", aduanId, ke, catatan?): Promise<void>` | Satu transaksi: kunci baris (`for update`), cek cakupan dinas, `assertTransisi`, cek `catatanWajib` (kosong/spasi saja → `CatatanWajibError`, tanpa perubahan), update status, insert `riwayat_status` (`oleh = null` untuk `"sistem"`) |
| `listAduanPublik(limit): Promise<{ kode, kategoriNama, status, alamat, dibuatPada }[]>` | Aduan terbaru selain `ditolak`, urut `dibuat_pada desc`. Tanpa identitas pelapor/petugas dan tanpa `id`/`opdId`. Ter-cache: `"use cache"`, `cacheTag("aduan-publik")`, `cacheLife("minutes")`. Inti query tanpa cache: `listAduanPublikTanpaCache(limit)` (untuk test) |

Cache publik: siapa pun yang mengubah status aduan harus memanggil `revalidateTag("aduan-publik")` (dari `next/cache`) setelah transaksi berhasil, supaya halaman publik tidak menampilkan status lama sampai cache kedaluwarsa. Pemanggilan ini dipasang di server action pada sub-rencana berikutnya.

Error:

- `TransisiTidakSahError` (dari `@/domain/status`): transisi tidak diizinkan untuk role itu.
- `AksesDitolakError` (dari `@/server/dal/aduan`): operator/petugas/warga mengubah aduan di luar cakupannya, atau aduan tidak ada. Aduan tidak ada untuk admin/sistem melempar `Error` biasa.

```ts
type AduanRingkas = {
  id: string; kode: string; status: StatusAduan; kategoriNama: string;
  alamat: string | null; skorPrioritas: number;
  opdId: string | null; petugasId: string | null; dibuatPada: Date;
};
```

## Domain (bisa dipakai di mana saja, termasuk komponen client)

Status: **Tersedia** (`src/domain/`).

| Fungsi | Keterangan |
|---|---|
| `STATUS_ADUAN` | Daftar status aduan (urutan spec §7), juga `type StatusAduan` dan `type Aktor` |
| `bolehTransisi(dari, ke, aktor)` | `true` jika transisi diizinkan. `dari` bernilai `null` untuk aduan baru. Bisa dipakai untuk menampilkan atau menyembunyikan tombol aksi |
| `assertTransisi(dari, ke, aktor)` | Melempar `TransisiTidakSahError` (field `dari`, `ke`, `aktor`) jika transisi tidak diizinkan |
| `catatanWajib(dari, ke, aktor)` | `true` jika transisi wajib disertai catatan (spec §7): operator `didisposisikan → menunggu_verifikasi` (alasan kembalikan disposisi) dan admin keluar dari `selesai`/`dibuka_kembali` (keputusan sengketa). Tombol aksi sebaiknya mewajibkan field catatan; DAL melempar `CatatanWajibError` jika kosong |
| `hitungSkorPrioritas(input, bobot?)` | Skor 0–100. `bobot` bawaan `BOBOT_BAWAAN`; melempar error jika jumlah bobot ≤ 0 |
| `tingkatPrioritas(skor)` | `"kritis" \| "tinggi" \| "sedang" \| "rendah"` |
| `formatKodeAduan(n)`, `formatKodeLaporan(tahun, n)` | `ADH-000123`, `ADU-2026-0391` |

## Belum dirancang detail

Lapor + analisis AI, disposisi, bukti petugas, tanggapan warga, sengketa, statistik, dan notifikasi. Kontraknya ditambahkan di sini saat sub-rencana 02–07 ditulis.
