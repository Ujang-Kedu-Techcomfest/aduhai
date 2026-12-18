# Tech Stack

| Bagian | Pilihan | Versi | Dipakai untuk |
|---|---|---|---|
| Framework | Next.js (App Router, Turbopack, Cache Components) | 16.4 | Halaman, server action, route handler |
| UI | React, Tailwind CSS | 19.3, 4 | Antarmuka |
| Animasi dan ikon | `motion`, Lucide | 14, 1 | Transisi komponen, ikon |
| Bahasa | TypeScript | 5 | Seluruh kode |
| Database | Postgres + PostGIS di Supabase | - | Data utama, jarak, klaster titik rawan |
| ORM | Drizzle ORM + drizzle-kit | 0.45 | Skema, migrasi, query bertipe |
| Auth, file, realtime | Supabase (`@supabase/ssr`, `@supabase/supabase-js`) | - | Login, foto, notifikasi langsung |
| Validasi | zod | 4 | Input server action dan keluaran AI |
| AI | Gemini (`@google/genai`) | - | Analisis foto, cek duplikat, perbandingan bukti |
| Peta | MapLibre GL + OpenFreeMap | 6 | Peta dan pengelompokan titik |
| Gambar | sharp | 0.35 | Foto publik berukuran kecil tanpa metadata |
| Penjadwalan | pg_cron + pg_net | - | Proses berkala |
| Test | Vitest | 5 | Unit test dan integration test |
| Hosting | Vercel (`sin1`) + Supabase (Singapura) | - | Deploy |

## Alasan pilihan utama

**Next.js dan Supabase, bukan backend terpisah.** Supabase sudah menyediakan login, penyimpanan foto, realtime, PostGIS, dan `pg_cron`. Tim cukup mengurus satu aplikasi dan satu deploy, dan tipe data mengalir dari database sampai antarmuka.

**PostGIS untuk semua hitungan jarak.** Deteksi duplikat, pemeriksaan lokasi bukti, lokasi penting, dan titik rawan adalah pertanyaan spasial. PostGIS menjawabnya di database dengan indeks GiST.

**Drizzle, bukan Prisma.** Query PostGIS (`ST_DWithin`, `ST_ClusterDBSCAN`) bisa ditulis bersama query bertipe tanpa lapisan tambahan.

**Drizzle untuk data, supabase-js hanya untuk Auth, Storage, dan Realtime.** Koneksi Drizzle melewati RLS, jadi cek hak akses dikumpulkan di satu lapisan, `src/server/dal/` (lihat [arsitektur.md](arsitektur.md#lapisan-kode)).

**MapLibre dan OpenFreeMap.** Keduanya terbuka dan tidak membutuhkan kunci API.

**Gemini tier gratis.** Pertimbangannya biaya. Konsekuensinya ditangani sebagai berikut:

1. **Kuota terbatas.** Tiap warga dibatasi 20 analisis per hari. Bila model utama sibuk, model cadangan dicoba berurutan.
2. **AI bisa tidak tersedia.** Laporan tetap bisa diisi dan dikirim manual, lalu diperiksa admin. Bukti perbaikan menunggu dan diperiksa ulang oleh cron.
3. **Privasi data.** Data pada tier gratis dapat dipakai Google. Untuk penggunaan resmi oleh pemerintah daerah, gunakan tier berbayar.

Semua panggilan AI ada di `src/server/ai/`, sehingga penyedia bisa diganti di satu tempat.
