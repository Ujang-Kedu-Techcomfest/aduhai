# Keamanan

Dokumen ini merangkum aset yang dilindungi, pengamanan yang terpasang, hasil uji, dan batasan yang diketahui. Keadaan per 18 Desember 2026.

## Yang dilindungi

| Aset | Alasan |
|---|---|
| Data pribadi warga (NIK, nomor HP, email, lokasi, foto) | Dilindungi UU Pelindungan Data Pribadi |
| Akun admin, operator, dan petugas | Bisa mengubah status aduan dan melihat data dinas |
| Riwayat status dan bukti perbaikan | Dasar akuntabilitas aplikasi |
| Kunci rahasia (database, Supabase, Gemini, cron) | Membuka akses penuh bila bocor |
| Kuota AI | Dibagi seluruh pengguna |

## Pengamanan

### Akses
- Setiap halaman, server action, dan route handler yang menyentuh data per role memeriksa role di server. Menyembunyikan tombol tidak dianggap pengamanan.
- Lapisan akses data membatasi hasil menurut pemilik, OPD, atau petugas dari sesi pengguna.
- RLS aktif di semua tabel. Satu-satunya policy baca adalah notifikasi milik sendiri, untuk Realtime.

### Akun
- Warga mendaftar dengan kode OTP email atau Google. Akun dinas hanya dibuat oleh admin atau operator.
- Login, lupa sandi, dan verifikasi pendaftaran dikunci 15 menit setelah 5 kali gagal per email. Email hanya disimpan sebagai hash.
- Jawaban lupa sandi sama untuk email yang terdaftar maupun tidak.

### Data dan foto
- Bucket foto privat. Pengguna berhak mendapat tautan bertanda tangan yang berlaku 10 menit.
- Jenis file diperiksa dari isinya, bukan dari nama. Ukuran maksimal 2 MB.
- Foto publik dirender ulang paling besar 1024 px tanpa metadata, sehingga koordinat dari kamera tidak ikut terbuka.
- Identitas pelapor tidak ditampilkan ke publik, dan data pribadi disamarkan di daftar admin.
- Data pribadi warga bisa dihapus atas permintaan tanpa merusak riwayat aduan.

### Jejak audit
- `riwayat_status` dan `log_aktivitas` hanya bisa ditambah. Trigger database menolak perubahan dan penghapusan.

### Penyalahgunaan
- Batas 10 laporan per jam per warga, 10 kiriman bukti per jam per petugas, dan 20 panggilan AI per hari per warga.
- Laporan baru diverifikasi admin sebelum diteruskan ke dinas. Di peta publik, laporan yang belum diverifikasi diberi label.

### Aplikasi
- Input divalidasi dengan zod dan query memakai parameter.
- Header: HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, serta CSP untuk `frame-ancestors`, `base-uri`, dan `object-src`.
- Redirect login hanya menerima host yang terdaftar.
- Endpoint cron memakai rahasia dengan perbandingan waktu-konstan.

## Ancaman utama

| Ancaman | Dampak | Pengamanan | Sisa risiko |
|---|---|---|---|
| Menebak sandi atau kode OTP | Ambil alih akun | Kunci setelah 5 kali gagal, aturan kekuatan sandi | Sedang |
| Membuka data warga lain lewat id | Kebocoran data pribadi | Pemeriksaan kepemilikan di server, uji akses antar role | Rendah |
| Bukti perbaikan palsu | Aduan ditutup tanpa perbaikan | Kamera langsung, GPS, waktu server, AI, tinjauan admin, penilaian warga | Sedang |
| Menghabiskan kuota AI | Analisis otomatis berhenti | Kuota per akun, model cadangan, pengisian manual | Rendah |
| Laporan palsu massal | Antrean admin penuh | Batas per jam, deteksi duplikat, verifikasi admin | Rendah |
| Mengubah riwayat aduan | Hilangnya akuntabilitas | Trigger append-only di database | Rendah |
| Kebocoran kunci rahasia | Akses penuh ke data | Kunci hanya di server dan tidak disimpan di repo | Rendah |

## Hasil uji OWASP Top 10:2025

Diuji 17 Desember 2026 pada lingkungan lokal dengan data contoh, memakai skrip yang memanggil fungsi server langsung dengan sesi tiap role.

| Kategori | Yang diuji | Hasil |
|---|---|---|
| A01 Broken Access Control | Akses aduan orang lain, aksi lintas OPD, aksi admin oleh role lain, unduh CSV, permintaan dari origin lain | Semua ditolak |
| A01 Open redirect | Header host palsu pada callback login | 1 temuan tingkat rendah, sudah diperbaiki |
| A02 Security Misconfiguration | Header respons, halaman pengembangan | Lolos |
| A03 Supply Chain | `npm audit` | Dependensi produksi: 0 celah. Tersisa 4 tingkat sedang pada alat pengembangan |
| A04 Cryptographic Failures | Rahasia cron yang salah | Ditolak |
| A05 Injection | SQL, traversal path, XSS tersimpan | Tidak ada yang berhasil |
| A06 Insecure Design | Penilaian ganda dan kuota AI secara paralel | Dicegah di database |
| A07 Authentication Failures | Kunci login dan OTP | Berfungsi |
| A08 Integrity Failures | Deserialisasi tidak aman | Tidak ditemukan. CI/CD tidak diuji |
| A09 Logging and Alerting | - | Tidak diuji |
| A10 Exceptional Conditions | Argumen dengan tipe salah | Galat tanpa perubahan data |

Aturan keamanan inti juga dijaga oleh test otomatis di `tests/integration/`, antara lain `keamanan.test.ts`.

## Batasan yang diketahui

- Login belum memakai captcha atau autentikasi dua faktor, supaya alurnya tetap sederhana bagi warga. Untuk penggunaan resmi, autentikasi dua faktor disarankan bagi akun dinas.
- Wajah dan pelat nomor pada foto tidak diburamkan otomatis. Pengguna diminta memotret objek kerusakan saja.
- Lokasi GPS berasal dari perangkat petugas, sehingga hasilnya dilengkapi penilaian AI, tinjauan admin, dan penilaian warga.
- Pengujian dilakukan oleh tim sendiri, belum oleh pihak luar.
