# Uji Serang OWASP Top 10:2025 (lokal)

Tanggal: 17 Desember 2026 · Target: `next dev` port 3100 dengan Supabase **lokal** (bukan produksi), Gemini dimatikan · Metode: skrip manual (server action dipanggil langsung lewat header `Next-Action`, sesi tiap role dari akun seed lokal). Strix tidak dipakai (butuh API key LLM berbayar).

Catatan: hasil di mode dev; pesan galat dan stack trace di mode dev memang lebih verbose daripada produksi (produksi hanya mengirim `digest`).

| Kategori | Yang dicoba | Hasil |
|---|---|---|
| A01 Broken Access Control | Warga membuka verifikasi/detail laporan aduan orang lain; operator menerima, mengganti petugas, dan menonaktifkan petugas OPD lain; petugas menandai notifikasi milik admin; tamu/warga/operator/petugas memanggil action admin (`tolak`, `fotoAduanAksi`, `muatDashboardAksi`); unduh CSV aduan/riwayat/log oleh role lain; CSRF action admin dari Origin lain | **Semua ditolak**, tidak ada data berubah (status aduan, notifikasi, akun dicek di DB). CSV riwayat operator/petugas hanya berisi data OPD/petugas sendiri. Action dari Origin lain ditolak Next.js |
| A01 Open redirect | `/auth/callback` dengan header `Host` / `X-Forwarded-Host` palsu | **Ditemukan:** `X-Forwarded-Host: evil.example` membuat redirect ke `http://evil.example/masuk`. **Diperbaiki:** di Vercel hanya host terdaftar (`NEXT_PUBLIC_SITE_URL`, `VERCEL_URL`, `VERCEL_BRANCH_URL`, `VERCEL_PROJECT_PRODUCTION_URL`) yang dipercaya (`hostIzinDariEnv` di `src/domain/oauth.ts`). Dampak di produksi sebelumnya kecil (Vercel mengisi header host sendiri; Supabase membatasi URL redirect OAuth) |
| A02 Security Misconfiguration | Header respons, `x-powered-by`, halaman `/dev/ui` | Header keamanan ada di halaman dan API; `x-powered-by` tidak dikirim; `/dev/ui` 404 di produksi |
| A03 Supply Chain | `npm audit` | Dependensi produksi: 0 celah. Dev: `cross-spawn` (critical, khusus Windows) dan `minimatch` diperbarui lewat `npm audit fix`. Sisa 4 moderate: `esbuild` lama di dalam `drizzle-kit` (celah server dev esbuild, tidak dipakai drizzle-kit; perbaikan otomatis menurunkan drizzle-kit = breaking), diterima |
| A04 Cryptographic Failures | Secret cron dengan panjang sama tapi salah | 401 (perbandingan waktu-konstan). Penyimpanan sandi diurus Supabase Auth |
| A05 Injection | SQL meta-karakter di `q`, `pengguna`, `hal`, `per`, `status`, `opd` (admin log, daftar aduan, CSV log); traversal & SQL di path foto publik; XSS tersimpan di `alamat` aduan (halaman publik + admin) | Semua 200/404 tanpa galat SQL; XSS ter-escape (React), tidak ada HTML mentah |
| A06 Insecure Design | Penilaian ganda paralel; kuota AI paralel | Ditolak oleh unique index `tanggapan_aduan_warga_unik`; kuota atomik (tes integrasi `keamanan.test.ts`) |
| A07 Authentication Failures | Cron tanpa/dengan secret salah; kunci login & OTP (tes integrasi) | 401; kunci 5 gagal/15 menit berfungsi |
| A08 Integrity | — | Tidak ada deserialisasi tak aman yang terjangkau; CI/CD tidak diuji |
| A09 Logging & Alerting | — | **Tidak bisa diuji dari luar** |
| A10 Exceptional Conditions | Action dengan argumen salah tipe / dari Origin lain | Galat 500 tanpa perubahan data (fail closed) |

Ringkasan: 1 temuan (open redirect via `X-Forwarded-Host`, tingkat rendah), sudah diperbaiki dengan tes unit. Tidak ada IDOR, eskalasi role, injeksi, atau XSS yang berhasil.
