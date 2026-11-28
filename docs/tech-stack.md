# Tech Stack

| Bagian | Pilihan | Versi | Dipakai untuk |
|---|---|---|---|
| Framework | Next.js (App Router, Turbopack, Cache Components) | 16.4 | Halaman, server action, route handler |
| Bahasa | TypeScript | 5 | Seluruh kode |
| Styling | Tailwind CSS | 4 | UI (tim frontend) |
| Database | Postgres + PostGIS di Supabase | - | Data utama, perhitungan jarak, klaster titik rawan |
| ORM | Drizzle ORM + drizzle-kit | 0.45 | Skema, migrasi, query bertipe di server |
| Auth, file, realtime | Supabase (`@supabase/ssr`, `@supabase/supabase-js`) | - | Login, foto, notifikasi langsung |
| Validasi | zod | 4 | Input server action, env, output AI |
| AI | Gemini (tier gratis) | - | Analisis foto laporan dan perbandingan foto sebelum/sesudah |
| Peta | MapLibre GL + OpenFreeMap | - | Peta, cluster marker, heatmap |
| Data di browser | TanStack Query | - | Cache data dashboard |
| Test | Vitest | - | Unit test dan integration test |
| Hosting | Vercel (region `sin1`) + Supabase (Singapura) | - | Deploy |

## Alasan pilihan utama

**Next.js + Supabase, bukan backend terpisah (Go/Rust/Laravel).** Supabase sudah menyediakan login, penyimpanan foto, realtime, PostGIS, dan `pg_cron`. Dengan backend terpisah, semua itu harus dibangun sendiri, dan kita mengurus dua deploy dalam waktu 4 minggu. Lambatnya project Next.js sebelumnya bukan karena bahasa. Penyebabnya server dan database yang berjauhan, query berurutan, dan bundle berat. Aturan untuk mencegahnya ada di [performa.md](performa.md).

**Drizzle, bukan Prisma.** Drizzle lebih cepat saat cold start di Vercel, dan query PostGIS (`ST_DWithin`, `ST_ClusterDBSCAN`) bisa ditulis langsung tanpa SQL mentah terpisah.

**Drizzle untuk data, supabase-js hanya untuk Auth, Storage, dan Realtime.** Koneksi Drizzle memakai role database dengan hak penuh, sehingga aturan RLS Supabase dilewati. Karena itu semua cek hak akses dikumpulkan di satu lapisan, `src/server/dal/` (lihat [arsitektur.md](arsitektur.md#lapisan-kode)).

**Gemini tier gratis.** Pertimbangannya biaya. Ada dua konsekuensi yang ditangani di desain:
1. Ada batas jumlah request. Hasil AI disimpan di database, dan request yang gagal karena kuota masuk antrean lalu dicoba ulang, bukan ditampilkan sebagai error.
2. Data di tier gratis dapat dipakai Google. Untuk produksi, gunakan tier berbayar.

Semua panggilan AI ada di `src/server/ai/`, jadi kalau perlu, penyedia AI bisa diganti di satu tempat.
