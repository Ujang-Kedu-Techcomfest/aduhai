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
| `CRON_SECRET` | Rahasia untuk endpoint cron (header `Authorization: Bearer ...`). Opsional di lokal, wajib di produksi |
| `DEMO_LOGIN_ENABLED` | `true` untuk menampilkan tombol login cepat |
| `DEMO_PASSWORD` | Password akun demo. Opsional di lokal (bawaan `aduhai-demo-2026`), wajib kuat untuk database cloud |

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

Penjadwalan dipasang saat deploy (lihat bagian Deploy: Vercel Hobby hanya sekali sehari, pakai penjadwal eksternal). Panggilan yang tumpang tindih aman: run kedua dilewati.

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

Menjalankan ulang migrasi menjadwalkan job lagi (`cron.schedule` dengan nama sama memperbarui job), jadi `unschedule` bersifat sementara sampai migrasi baru diterapkan; untuk jeda yang tahan lama, gunakan `active := false`. Di lokal job juga terpasang, tetapi tanpa rahasia Vault ia tidak melakukan apa pun. Lalu hapus rahasia dengan `delete from vault.secrets where name in ('aduhai_cron_url','aduhai_cron_secret');`.

## Mengubah skema database

1. Ubah `src/db/schema.ts`.
2. `npm run db:generate`, lalu periksa file SQL baru di `supabase/migrations/`.
3. `npm run db:reset`, lalu jalankan test.
4. Perbarui [database.md](database.md).

Migrasi hanya diterapkan lewat Supabase CLI: `npx supabase db reset` (lokal) atau `npx supabase db push` (cloud). Jangan pakai `drizzle-kit migrate` (script `db:migrate` sudah dihapus) karena bentrok dengan riwayat migrasi Supabase.

## Deploy

1. Buat project Supabase di region **Singapore**. Terapkan migrasi dengan `npx supabase link` lalu `npx supabase db push`.
2. Hubungkan repo ke Vercel (root directory = root repo). Region function sudah diatur `sin1` lewat `vercel.json`.
3. Isi environment variable di Vercel. Untuk `DATABASE_URL`, pakai connection string **Transaction pooler** (port 6543).
4. Set `DEMO_PASSWORD` yang kuat sebelum seed ke database cloud. Password bawaan (`aduhai-demo-2026`) tercatat di repo, dan `scripts/seed.ts` menolak berjalan ke Supabase non-lokal jika `DEMO_PASSWORD` kosong atau masih bawaan. `DEMO_LOGIN_ENABLED=false` hanya menyembunyikan tombol login cepat; akun demo tetap ada dan bisa login lewat email/password.
5. Env build di Vercel harus mengarah ke database cloud: `npm run build` melakukan prerender halaman `/` yang membaca data publik.
6. **Konfirmasi email:** Supabase cloud mengaktifkan "Confirm email" secara bawaan dengan SMTP bawaan yang sangat terbatas. Untuk demo, matikan di Authentication → Sign In / Providers → Email → Confirm email; `daftar` lalu langsung redirect ke `/warga`. Alternatifnya, pasang SMTP kustom.
7. **Cron proses AI:** Vercel Hobby hanya menjalankan cron paling banyak sekali sehari. Migrasi `cron_jadwal` sudah menjadwalkan Supabase `pg_cron` + `pg_net` (tiap 10 menit); tinggal mengisi dua rahasia Vault, lihat [Cron terjadwal dari database](#cron-terjadwal-dari-database-pg_cron--pg_net). Penjadwal eksternal (misalnya cron-job.org) tetap bisa dipakai sebagai alternatif.
8. **Statistik pengunjung (opsional):** lihat bagian di bawah. Tanpa pengaturan ini blok pengunjung di beranda disembunyikan.
9. **Checklist 07A (notifikasi, profil, log):**
   - Terapkan migrasi **sebelum** deploy kode (`npx supabase db push`): kode baru membaca kolom `notifikasi.kategori`/`kunci`, tabel `log_aktivitas`, dan publikasi Realtime.
   - Realtime: pastikan tabel `notifikasi` ada di publikasi `supabase_realtime` (migrasi `notifikasi_realtime`; cek di Database → Publications) dan Realtime menyala untuk project.
   - Supabase Auth: aktifkan **Secure email change** dan wajibkan OTP untuk ganti nomor HP (Authentication → Sign In / Providers dan Email/Phone). Tanpa ini, pengguna bisa memanggil `auth.updateUser` dari browser dan mengubah email/HP sendiri, melewati kunci identitas profil.
   - Pastikan `CRON_SECRET` terisi dan penjadwal memanggil `/api/cron/proses-ai` tiap 10-15 menit (notifikasi terjadwal ikut berjalan).
10. Setelah deploy, ukur performa sesuai [performa.md](performa.md) dan catat hasilnya.

## Statistik pengunjung (Vercel Web Analytics)

Beranda publik menampilkan pengunjung hari ini, bulan ini, tahun ini, dan total lewat Vercel Web Analytics API (`GET /v1/query/web-analytics/visits/count`, hanya data produksi). Semua opsional; bila belum diatur, `getStatistikPengunjung()` mengembalikan `null` dan bagian itu disembunyikan.

1. Vercel Dashboard -> project -> Analytics -> **Enable Web Analytics**.
2. Pasang `@vercel/analytics` dan `<Analytics />` di layout root (tugas frontend/deploy; tanpa ini tidak ada data yang terkumpul).
3. Buat token: Account Settings -> Tokens -> Create (scope: Team yang memuat project bila project milik Team). Simpan hanya sebagai env, jangan di repo atau log.
4. Isi env di Vercel (dan `.env.local` bila ingin mencoba lokal): `VERCEL_ANALYTICS_TOKEN` (token), `VERCEL_PROJECT_ID` (Project Settings -> General, `prj_...`, atau nama project), `VERCEL_TEAM_ID` (`team_...`, hanya untuk project Team; kosongkan untuk akun pribadi).
5. Batasan: Hobby menyertakan 50.000 event/bulan dengan reporting window 1 bulan (Pro 12 bulan); setelah kuota habis pengumpulan berhenti. Cache hingga 1 jam (dipotong sampai tengah malam Jakarta supaya angka harian tidak basi); pada Hobby `tahunIni` dan `total` bisa tidak lengkap karena reporting window 1 bulan. Gagal/timeout 5 detik mengembalikan `null` (dicoba lagi dalam sekitar 1 menit; peringatan env kosong hanya sekali per proses).
