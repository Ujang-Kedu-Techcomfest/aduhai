# ADUHAI

Aplikasi web untuk melaporkan kerusakan fasilitas umum dan mengawasi perbaikannya. Dibuat dengan Next.js 16, Supabase (Postgres + PostGIS + Auth), dan Drizzle ORM.

Dokumentasi lengkap ada di [`../docs`](../docs/README.md). README ini hanya ringkasan cara menjalankan.

## Menjalankan di laptop

Butuh Node.js 20+, Docker, dan Git.

```bash
npm i
npm run db:start                  # Supabase lokal (Docker)
npx supabase status               # lihat URL dan key
cp .env.example .env.local        # isi dari keluaran supabase status
npm run db:reset                  # migrasi + data contoh Kota Semarang
npm run dev                       # http://localhost:3000
```

`npm run build` butuh `DATABASE_URL` yang bisa dijangkau (halaman `/` melakukan prerender data publik), jadi Supabase lokal harus menyala. Di Vercel, env build harus mengarah ke database cloud.

Variabel `.env.local` dijelaskan di [panduan-setup.md](../docs/panduan-setup.md).

## Akun demo

Password dari env `DEMO_PASSWORD`, bawaan `aduhai-demo-2026`. Login cepat aktif jika `DEMO_LOGIN_ENABLED=true`.

`DEMO_LOGIN_ENABLED=false` hanya menyembunyikan tombol login cepat. Akun tetap ada dan bisa dipakai lewat login email/password biasa. Set `DEMO_PASSWORD` yang kuat sebelum seed ke database cloud (seed menolak berjalan ke Supabase non-lokal dengan password bawaan).

| Role | Email |
|---|---|
| Warga | `warga@demo.aduhai.id` |
| Admin | `admin@demo.aduhai.id` |
| Operator DPU | `operator.dpu@demo.aduhai.id` |
| Petugas DPU | `petugas.dpu@demo.aduhai.id` |
| Operator Dishub | `operator.dishub@demo.aduhai.id` |
| Petugas Dishub | `petugas.dishub@demo.aduhai.id` |

Akun dibuat oleh `scripts/seed.ts`. Detail di [api.md](../docs/api.md).

## Aturan penting

- Query database hanya lewat `src/server/dal/` (dan `scripts/`). Halaman dan komponen tidak boleh memanggil Drizzle langsung.
- Fungsi DAL menegakkan cakupan role sendiri. Halaman tetap memanggil `requireRole`.
- Perubahan fungsi DAL, tabel, atau script ikut memperbarui `docs/` di commit yang sama. Lihat [aturan-coding.md](../docs/aturan-coding.md).

## Perintah

`npm test`, `npm run test:int`, `npm run typecheck`, `npm run lint`, `npm run build`. Daftar lengkap di [panduan-setup.md](../docs/panduan-setup.md).

## Status deploy

Belum di-deploy. Project Supabase cloud (Singapura) dan Vercel belum disiapkan, jadi `supabase db push`, seed ke cloud, dan pengukuran TTFB belum dijalankan. Hasil pengukuran dicatat di [performa.md](../docs/performa.md).
