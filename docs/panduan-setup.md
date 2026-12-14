# Panduan Setup

## Kebutuhan

- Node.js 20 atau lebih baru (project dibuat dengan Node 26 dan npm 12)
- Docker (untuk Supabase lokal)
- Git

## Menjalankan di laptop

Perintah di bawah dijalankan dari root repo.

```bash
npm install
npm run db:start          # menyalakan Supabase lokal (Docker). Pertama kali agak lama
npx supabase status       # catat API URL, Publishable key, Secret key, DB URL
cp .env.example .env.local
```

Isi `.env.local` dengan nilai dari `supabase status`:

| Variabel | Isi |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | API URL, biasanya `http://127.0.0.1:54321` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key |
| `SUPABASE_SECRET_KEY` | Secret key. Hanya untuk server dan seed |
| `DATABASE_URL` | `postgresql://postgres:postgres@127.0.0.1:54322/postgres` |
| `GEMINI_API_KEY` | Dari Google AI Studio |
| `GEMINI_MODEL` | Model Gemini untuk analisis foto. Opsional, bawaan `gemini-3.5-flash` |
| `GEMINI_MODEL_CADANGAN` | Model cadangan (dipisah koma), dicoba berurutan bila model utama sibuk/lambat. Opsional, bawaan `gemini-3.1-flash-lite,gemini-3.5-flash-lite,gemini-2.5-flash` |
| `CRON_SECRET` | Rahasia untuk endpoint cron (header `Authorization: Bearer ...`). Opsional di lokal, wajib di produksi |
| `DEMO_LOGIN_ENABLED` | `true` untuk menampilkan tombol login cepat |
| `DEMO_PASSWORD` | Password akun demo. Opsional di lokal (bawaan `aduhai-demo-2026`), wajib kuat untuk database cloud |
| `NEXT_PUBLIC_SITE_URL` | URL situs tanpa `/` di akhir, mis. `http://localhost:3000`. Cadangan origin untuk redirect login Google bila header host tidak sah. Opsional di lokal |

Lalu:

```bash
npm run db:reset          # terapkan migrasi + isi data contoh Kota Semarang
npm run dev               # http://localhost:3000
```

Supabase Studio lokal ada di `http://127.0.0.1:54323`.

`npm run seed` bisa dijalankan kapan saja dan idempoten (upsert berdasarkan nama/kode/email, tidak menghapus baris, karena `riwayat_status` append-only). Seed mengisi Kota Semarang (16 kecamatan, 8 kategori, 4 OPD), 5 lokasi penting, pengaturan bawaan, 6 akun demo, dan 13 aduan contoh. Integration test `auth` dan `seed` menjalankan seed sendiri, jadi tidak perlu `db:reset` dulu.

## Perintah

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Server development |
| `npm run build` | Build produksi. Butuh `DATABASE_URL` yang bisa dijangkau (halaman `/` prerender data publik) |
| `npm run typecheck` | Cek tipe TypeScript |
| `npm run lint` | ESLint |
| `npm test` | Unit test |
| `npm run test:int` | Integration test (Supabase lokal harus menyala) |
| `npm run db:start` | Menyalakan Supabase lokal (Docker) |
| `npm run db:generate` | Buat migrasi dari perubahan `src/db/schema.ts` |
| `npm run db:reset` | Reset database lokal: migrasi + seed |
| `npm run seed` | Isi data contoh tanpa reset (idempoten) |
| `npm run bersihkan:lokal` | Hapus notifikasi dan log aktivitas akun demo (sisa test/percobaan). Hanya jalan bila `DATABASE_URL` ke 127.0.0.1 atau localhost; `-- --dry-run` hanya menghitung. Tidak menyentuh aduan atau akun lain |
| `npm run db:studio` | Drizzle Studio |

Catatan build: `npm run build` memerlukan `DATABASE_URL` yang bisa dijangkau karena halaman `/` melakukan prerender data publik. Lokal: Supabase harus menyala. Di Vercel: env build harus mengarah ke database cloud.

Test integrasi membersihkan sendiri notifikasi dan log akun demo yang dibuatnya (`tests/integration/setup-bersih-notifikasi.ts`, per berkas test).

Uji Realtime (`tests/integration/notifikasi-realtime.test.ts`) otomatis dilewati bila server Realtime lokal tidak terjangkau. Set `AKTIFKAN_UJI_REALTIME=1` agar ketidakterjangkauan itu menjadi kegagalan, bukan skip: `AKTIFKAN_UJI_REALTIME=1 npm run test:int`.

## Memicu cron proses AI

Route ini juga menutup masa tanggapan warga lebih dulu (maksimal 100 aduan `selesai` yang masa penilaiannya habis tanpa "belum beres" menjadi `selesai_terverifikasi`). Laporan yang tersimpan saat AI tidak tersedia (kuota habis atau tanpa kunci) diproses ulang oleh route `GET /api/cron/proses-ai`, maksimal 10 laporan per panggilan. Route yang sama lalu memproses ulang bukti perbaikan petugas yang tertunda AI (maksimal 10 per panggilan; bukti yang masih berumur di bawah 2 menit dilewati agar tidak bentrok dengan kiriman yang AI-nya sedang berjalan). Wajib header `Authorization: Bearer $CRON_SECRET`; tanpa `CRON_SECRET` di env (atau kosong) route menjawab `503`, header salah `401`.

```bash
curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/proses-ai
# {"laporan":{"diproses":2,"jadiAduan":1,"ditolak":1,"tertunda":0,"gagal":0},"bukti":{"diproses":1,"selesai":1,"perluTinjau":0,"tertunda":0,"gagal":0}}
```

Bentuk respons berubah dari sub-rencana 04: ringkasan laporan kini di `laporan`, ringkasan bukti di `bukti`. Status HTTP `500` bila salah satu tahap melempar error (tahap itu `null`; tahap lain tetap berjalan). Untuk bukti, `kuota`/`tanpa_kunci` menghentikan batch tanpa menaikkan `percobaan_ai`; kegagalan `format`/`error` menaikkannya dan pada percobaan ke-3 bukti dikirim ke tinjauan admin (`perlu_tinjau_bukti`, sengketa `bukti_ragu`).

`gagal` menghitung laporan yang gagal dianalisis (`format`/`error` Gemini atau error tak terduga; lihat log server). Tiap kegagalan menambah `percobaan_ai`; di percobaan ke-3 laporan ditolak otomatis (dihitung `ditolak`). Laporan dengan foto hilang atau rusak ditolak otomatis dengan alasan "Foto laporan tidak dapat dibaca.", dihitung di `ditolak`.

Setelah menutup masa tanggapan, route juga mengirim notifikasi terjadwal (idempoten, aman dipanggil berkali-kali): aduan lewat batas waktu ke admin & operator OPD, pengingat ke OPD & petugas N hari sebelum batas (Pengaturan › Prioritas), dan ringkasan harian admin sekali sehari mulai 07.00 WIB. Makin sering cron dipanggil, makin cepat notifikasi ini muncul (disarankan tiap 10–15 menit).

Penjadwalan memakai pg_cron dari database (lihat [Cron terjadwal dari database](#cron-terjadwal-dari-database-pg_cron--pg_net)); Vercel Hobby hanya mendukung cron sekali sehari. Panggilan yang tumpang tindih aman: run kedua dilewati.

## Cron terjadwal dari database (pg_cron + pg_net)

Migrasi `cron_jadwal` mengaktifkan `pg_cron` dan `pg_net` (keduanya tersedia di Supabase cloud; bila `db push` gagal pada `create extension`, aktifkan dulu di Database → Extensions) dan menjadwalkan job `aduhai-proses` tiap 10 menit yang memanggil `internal.panggil_cron()`. Fungsi itu mengantre `GET` ke route `/api/cron/proses-ai` lewat pg_net dengan header `Authorization: Bearer <CRON_SECRET>`. Tanpa rahasia Vault job tetap berjalan tetapi tidak melakukan apa pun (tidak galat), jadi aman di lokal dan di cloud sebelum diatur.

Isi dua rahasia di SQL Editor Supabase cloud (ganti placeholder; jangan menaruh nilai asli di repo). `aduhai_cron_secret` harus sama dengan `CRON_SECRET` di Vercel. URL wajib `https://` (http hanya diterima untuk `localhost`/`127.0.0.1`); selain itu panggilan dilewati agar rahasia tidak terkirim ke alamat yang salah.

```sql
select vault.create_secret('https://<DOMAIN-VERCEL-ANDA>/api/cron/proses-ai', 'aduhai_cron_url');
select vault.create_secret('<NILAI-CRON_SECRET>', 'aduhai_cron_secret');

-- Mengganti nilai kemudian:
select vault.update_secret(id, '<NILAI-BARU>') from vault.secrets where name = 'aduhai_cron_secret';
```

Memeriksa:

```sql
select jobid, jobname, schedule, active from cron.job where jobname = 'aduhai-proses';
select status, return_message, start_time from cron.job_run_details
  where jobid = (select jobid from cron.job where jobname = 'aduhai-proses')
  order by start_time desc limit 10;
-- Hasil HTTP (pg_net asinkron: pg_cron hanya mencatat bahwa permintaan diantre, bukan respons route)
select id, status_code, left(content, 200) as isi, error_msg, created from net._http_response order by id desc limit 10;
```

`status_code` 200 = route berjalan, 401 = rahasia beda dengan `CRON_SECRET`, 503 = `CRON_SECRET` belum diatur di Vercel, kosong dengan `error_msg` = tidak terjangkau/timeout. Timeout permintaan 60 detik (sama dengan `maxDuration` route); DB tidak menunggu respons. `net._http_response` disimpan sementara (bersih otomatis sekitar 6 jam).

Mematikan sementara atau permanen:

```sql
select cron.alter_job((select jobid from cron.job where jobname = 'aduhai-proses'), active := false);  -- jeda
select cron.alter_job((select jobid from cron.job where jobname = 'aduhai-proses'), active := true);   -- lanjut
select cron.unschedule('aduhai-proses');                                                               -- hapus
```

Menjalankan ulang migrasi menjadwalkan ulang job dengan nama sama: job yang dijeda (`active := false`) atau dihapus (`unschedule`) aktif kembali. Jadi jeda/hapus ini bersifat sementara sampai migrasi diterapkan lagi; setelah `db push` berikutnya, periksa `cron.job` dan jeda ulang bila perlu. Di lokal job juga terpasang, tetapi tanpa rahasia Vault ia tidak melakukan apa pun. Untuk menghapus rahasia: `delete from vault.secrets where name in ('aduhai_cron_url','aduhai_cron_secret');`.

Catatan keamanan pg_net: permintaan diantre di `net.http_request_queue` (header termasuk Bearer sempat tersimpan di sana sebentar) dan hasilnya di `net._http_response`. Schema `net` tidak boleh diekspos lewat API Supabase.

## Mengubah skema database

1. Ubah `src/db/schema.ts`.
2. `npm run db:generate`, lalu periksa file SQL baru di `supabase/migrations/`.
3. `npm run db:reset`, lalu jalankan test.
4. Perbarui [database.md](database.md).

Migrasi hanya diterapkan lewat Supabase CLI: `npx supabase db reset` (lokal) atau `npx supabase db push` (cloud). Jangan pakai `drizzle-kit migrate` (script `db:migrate` sudah dihapus) karena bentrok dengan riwayat migrasi Supabase.

## Deploy

Kerjakan berurutan. Urutan penting: migrasi cloud harus sudah diterapkan sebelum kode baru berjalan.

### 1. Terapkan migrasi ke Supabase cloud (sebelum deploy kode)

Buat project Supabase di region **Singapore**, lalu `npx supabase link` dan `npx supabase db push`. Jangan memakai `db reset` ke cloud. Daftar migrasi sejak `main` (sub-rencana 07B):

| Migrasi | Isi |
|---|---|
| `20261205163043_cron_jadwal` | Ekstensi `pg_cron` dan `pg_net`, fungsi `internal.panggil_cron()`, job `aduhai-proses` tiap 10 menit |

Semua migrasi yang sudah ada di `main` (termasuk 07A: publikasi Realtime `notifikasi`, kolom `notifikasi.kategori`/`kunci`, tabel `log_aktivitas`) ikut terpasang oleh `db push`; urutan sebelum deploy tetap wajib: kode membaca kolom, tabel, dan publikasi Realtime itu. Bila `db push` gagal pada `create extension`, aktifkan `pg_cron` dan `pg_net` dulu di Database -> Extensions, lalu ulangi. Cek hasilnya dengan `npx supabase migration list`. Setelah itu isi data awal bila perlu: set `DEMO_PASSWORD` yang kuat sebelum `npm run seed` ke cloud (password bawaan `aduhai-demo-2026` tercatat di repo; `scripts/seed.ts` menolak berjalan ke Supabase non-lokal bila kosong atau masih bawaan).

### 2. Supabase Auth

- Authentication -> Sign In / Providers -> Email: aktifkan **Secure email change**.
- Ganti nomor HP wajib **OTP** (Phone). Tanpa dua pengaturan ini, pengguna bisa memanggil `auth.updateUser` dari browser dan mengubah email/HP sendiri, melewati kunci identitas profil.
- Authentication -> URL Configuration: isi **Site URL** dan redirect URL dengan domain produksi (detail untuk login Google ada di [Login Google (warga)](#login-google-warga)).
- **Confirm email:** harus tetap **aktif** (Email -> Confirm email). Daftar warga memakai OTP email dari templat "Confirm signup" (`{{ .Token }}`). Jangan dimatikan, juga untuk demo: tanpa konfirmasi, penyerang bisa mendaftarkan Gmail milik orang lain dengan kata sandinya sendiri, dan akses itu tetap ada setelah pemilik asli masuk dengan Google (identitas Google ditautkan ke akun yang sama). SMTP bawaan Supabase sangat terbatas (beberapa email per jam); pasang SMTP kustom bila kuota itu tidak cukup.

### 3. Rahasia cron di Vault

Lakukan **setelah deploy pertama ke Vercel** (langkah 4), karena `aduhai_cron_url` harus domain produksi, bukan URL preview. Isi `aduhai_cron_url` dan `aduhai_cron_secret` di SQL Editor sesuai [Cron terjadwal dari database](#cron-terjadwal-dari-database-pg_cron--pg_net). `aduhai_cron_secret` harus sama dengan `CRON_SECRET` di Vercel. Catatan keamanan: header `Authorization: Bearer ...` sempat melewati tabel antrean `net.http_request_queue` milik pg_net sebelum dikirim, jadi **schema `net` tidak boleh pernah diekspos lewat API** (Settings -> API -> Exposed schemas hanya `public`). Selama rahasia belum diisi, job tetap berjalan tetapi tidak melakukan apa pun. Penjadwal eksternal (misalnya cron-job.org) tetap bisa dipakai sebagai alternatif; Vercel Hobby hanya mengizinkan cron sekali sehari.

### 4. Environment variable di Vercel

Hubungkan repo ke Vercel (root directory = root repo; region function `sin1` sudah diatur di `vercel.json`). Env build juga harus mengarah ke database cloud, karena `npm run build` melakukan prerender halaman `/` yang membaca data publik.

| Variabel | Catatan |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` | Dari project cloud |
| `DATABASE_URL` | Connection string **Transaction pooler** (port 6543) |
| `GEMINI_API_KEY` | Dari Google AI Studio; `GEMINI_MODEL` opsional |
| `CRON_SECRET` | Wajib di produksi; sama dengan `aduhai_cron_secret` di Vault |
| `VERCEL_ANALYTICS_TOKEN`, `VERCEL_PROJECT_ID` (`VERCEL_TEAM_ID` untuk project Team) | Statistik pengunjung, lihat bagian di bawah; opsional |
| `DEMO_LOGIN_ENABLED` | `true` **hanya** selama penjurian. `false` hanya menyembunyikan tombol login cepat; akun demo tetap bisa login lewat email/password |
| `NEXT_PUBLIC_SITE_URL` | `https://aduhai-tawny.vercel.app` (Production). Cadangan origin redirect login Google |
| `DEMO_PASSWORD` | Kuat; nilai yang **sama** dipakai untuk seed cloud dan di Vercel (login cepat memakainya; tanpa variabel ini dipakai password bawaan dan login cepat gagal ke DB cloud) |

### 5. Setelah deploy

- **Foto publik:** buka satu aduan publik dan pastikan foto tampil lewat `GET /api/foto-publik/[kode]/[jenis]` (route ini membaca `params` sebagai Promise; bila gambar 404, periksa dulu pembacaan params dan aksesnya ke bucket).
- **Realtime:** tabel `notifikasi` ada di publikasi `supabase_realtime` (Database -> Publications). Masuk sebagai dua akun berbeda dan pastikan notifikasi baru muncul real-time hanya di akun penerimanya.
- **Cron:** tunggu 10 menit lalu jalankan query pemeriksaan di bagian cron (`cron.job_run_details` dan `net._http_response`); `status_code` harus 200.
- **Web Analytics:** aktifkan di dashboard Vercel dan pastikan `<Analytics />` terpasang; angka pengunjung muncul setelah ada kunjungan.
- Ukur performa sesuai [performa.md](performa.md) dan catat hasilnya.

### 6. Hanya untuk lokal

`npm run bersihkan:lokal` membersihkan sisa notifikasi dan log akun demo di database **lokal**. Skrip menolak berjalan bila `DATABASE_URL` bukan 127.0.0.1/localhost. Jangan dijalankan untuk cloud.

## Login Google (warga)

Login Google hanya untuk warga (lihat [api.md](api.md#login-google-07c)). Konfigurasinya di luar kode, dikerjakan sekali di Google Cloud dan Supabase cloud. Project Supabase cloud: `otmuftcfxprhnoaxenkm`; domain produksi: `https://aduhai-tawny.vercel.app`.

### 1. Google Cloud Console

1. APIs & Services -> **OAuth consent screen**: tipe **External**. Isi nama aplikasi (ADUHAI), email dukungan, **Home page** `https://aduhai-tawny.vercel.app`, **Privacy policy** `https://aduhai-tawny.vercel.app/privasi`, **Terms of service** `https://aduhai-tawny.vercel.app/ketentuan`, dan **Authorized domains** `aduhai-tawny.vercel.app` serta `otmuftcfxprhnoaxenkm.supabase.co`. Scope cukup bawaan (`openid`, `email`, `profile`).
2. APIs & Services -> **Credentials** -> Create credentials -> **OAuth client ID**, tipe **Web application**:
   - **Authorized JavaScript origins:** `http://localhost:3000` dan `https://aduhai-tawny.vercel.app`.
   - **Authorized redirect URIs:** `https://otmuftcfxprhnoaxenkm.supabase.co/auth/v1/callback` (callback milik Supabase, bukan `/auth/callback` aplikasi).
   - Catat **Client ID** dan **Client secret**.
3. Kembali ke OAuth consent screen lalu **Publish app** (status *In production*). Selama masih *Testing*, hanya akun yang terdaftar sebagai test user yang bisa masuk.

### 2. Supabase (cloud)

1. Authentication -> Sign In / Providers -> **Google**: aktifkan, isi Client ID dan Client secret dari langkah 1.
2. Authentication -> **URL Configuration**:
   - **Site URL:** `https://aduhai-tawny.vercel.app`.
   - **Redirect URLs:** `http://localhost:3000/auth/callback` dan `https://aduhai-tawny.vercel.app/auth/callback`. Supabase menolak `redirectTo` yang tidak ada di daftar ini (pengguna kembali ke Site URL tanpa sesi). URL preview Vercel tidak terdaftar, jadi login Google hanya jalan di produksi dan localhost.

### 3. Vercel

`NEXT_PUBLIC_SITE_URL=https://aduhai-tawny.vercel.app` di environment Production (sudah diisi). Nilai ini hanya cadangan: origin redirect diambil dari header host permintaan yang sudah divalidasi.

### 4. Lokal dan pemeriksaan

- Supabase lokal (Docker) tidak dikonfigurasi untuk Google. Untuk mencoba login Google di laptop, arahkan `.env.local` ke Supabase cloud lalu buka `http://localhost:3000/masuk`.
- Periksa alur: akun Google baru -> layar "Lengkapi data" (`/daftar?mode=google`) -> isi NIK, HP, wilayah -> `/warga`. Masuk lagi dengan akun yang sama -> langsung `/warga`. Akun dinas yang emailnya Gmail -> `/masuk` dengan pesan "Akun dinas masuk dengan email dan kata sandi, bukan Google.".
- Halaman `https://aduhai-tawny.vercel.app/privasi` dan `/ketentuan` harus bisa dibuka tanpa login (Google memeriksanya saat verifikasi consent screen).

## Statistik pengunjung (Vercel Web Analytics)

Beranda publik menampilkan pengunjung hari ini, bulan ini, tahun ini, dan total lewat Vercel Web Analytics API (`GET /v1/query/web-analytics/visits/count`, hanya data produksi). Semua opsional; bila belum diatur, `getStatistikPengunjung()` mengembalikan `null` dan bagian itu disembunyikan.

1. Vercel Dashboard -> project -> Analytics -> **Enable Web Analytics**.
2. `@vercel/analytics` dan `<Analytics />` sudah terpasang di `src/app/layout.tsx` (tanpa ini tidak ada data yang terkumpul).
3. Buat token: Account Settings -> Tokens -> Create (scope: Team yang memuat project bila project milik Team). Simpan hanya sebagai env, jangan di repo atau log.
4. Isi env di Vercel (dan `.env.local` bila ingin mencoba lokal): `VERCEL_ANALYTICS_TOKEN` (token), `VERCEL_PROJECT_ID` (Project Settings -> General, `prj_...`, atau nama project), `VERCEL_TEAM_ID` (`team_...`, hanya untuk project Team; kosongkan untuk akun pribadi).
5. Batasan: Hobby menyertakan 50.000 event/bulan dengan reporting window 1 bulan (Pro 12 bulan); setelah kuota habis pengumpulan berhenti. Cache hingga 1 jam (dipotong sampai tengah malam Jakarta supaya angka harian tidak basi); pada Hobby `tahunIni` dan `total` bisa tidak lengkap karena reporting window 1 bulan. Gagal/timeout 5 detik mengembalikan `null` (dicoba lagi dalam sekitar 1 menit; peringatan env kosong hanya sekali per proses).
