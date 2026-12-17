# ADUHAI: Threat Model

Tanggal: 17 Desember 2026 · Cakupan: repo `aduhai` (Next.js 16 App Router + Supabase Auth/Storage + Postgres via Drizzle, Gemini, deploy Vercel) · Status: risiko teratas sudah ditangani di commit "fix(keamanan)" pada tanggal yang sama (lihat kolom *Status* di tabel ancaman).

## Executive summary

ADUHAI adalah layanan publik di internet: siapa pun bisa mendaftar sebagai warga (OTP email atau Google), sementara akun dinas (admin, operator OPD, petugas) dibuat oleh admin/operator. Database produksi berisi akun dan data asli (email, nama, foto, lokasi laporan). Kontrol inti sudah kuat: setiap server action dan route memanggil `requireRole` (langsung atau lewat `jalankanAdmin`/`jalankan`), akses data dibatasi kepemilikan di DAL, RLS aktif tanpa policy di semua tabel, bucket foto privat, upload divalidasi dari magic bytes, dan cron memakai secret dengan perbandingan waktu-konstan. Risiko terbesar justru ada di tepi sistem: **(1)** kuota Gemini free tier yang dibagi bersama bisa dihabiskan satu akun warga (AI mati untuk semua), **(2)** tebak sandi akun dinas karena login dipanggil dari server sehingga batas per-IP Supabase tidak efektif, **(3)** login cepat demo yang memberi akses admin tanpa sandi bila dinyalakan, dan **(4)** IDOR pada action warga yang menerima id dari klien (satu kasus ditemukan dan diperbaiki hari ini). Keempatnya sudah diperbaiki; sisa risiko utama adalah pemalsuan bukti perbaikan dan konfigurasi env Vercel.

## Scope and assumptions

**In scope:** `src/app` (pages, server actions, route handlers), `src/server` (auth, DAL, AI, foto, cron), `src/lib/supabase`, `src/proxy.ts`, `next.config.ts`, `supabase/migrations`, konfigurasi produksi Vercel/Supabase (dibaca lewat MCP, tanpa membuka nilai rahasia).

**Out of scope:** `tests/`, `scripts/` (seed/bersihkan lokal), dokumen, keamanan internal Supabase/Vercel/Google sebagai platform, perangkat pengguna.

**Asumsi (sudah dikonfirmasi pemilik):**
- Database produksi berisi akun dan data asli (tim dan teman-teman), bukan hanya data demo.
- Login cepat demo tidak boleh ada: semua akun wajib email + sandi.
- Gemini memakai **free tier**; kuota harus dibatasi per akun per hari.
- Web publik di internet; pendaftaran warga terbuka; akun dinas hanya dibuat admin/operator.

**Open questions:**
- Apakah tim memakai MFA di akun Supabase/Vercel/GitHub? (kompromi akun pengembang = kompromi total)
- Apakah akun demo (`*@demo.aduhai.id`) di database produksi masih dibutuhkan, atau dinonaktifkan?

## System model

### Primary components
- **Browser** (warga, petugas di HP, operator, admin, tamu publik): halaman React, kamera/GPS (`getUserMedia`, geolocation).
- **Next.js di Vercel**: `src/proxy.ts` (refresh sesi, redirect optimistis), Server Components, server actions (`src/app/**/actions.ts`), route handler (`src/app/api/**`, `src/app/auth/callback`, `src/app/admin/log/csv`).
- **Supabase Auth**: sesi cookie (`@supabase/ssr`, `getClaims` memverifikasi JWT), OTP email, OAuth Google (PKCE).
- **Postgres (Supabase)**: diakses server via `DATABASE_URL` (Drizzle, melewati RLS); RLS aktif tanpa policy (kecuali `notifikasi_milik_sendiri` untuk Realtime).
- **Supabase Storage**: bucket privat `laporan`, `bukti` (2 MB, JPEG/WebP); akses hanya via secret key di server, signed URL 600 dtk.
- **Gemini API**: analisis foto laporan, banding foto duplikat, banding bukti sebelum/sesudah.
- **Vercel Cron / pg_cron** → `GET /api/cron/proses-ai` (Bearer `CRON_SECRET`).

### Data flows and trust boundaries
- **Internet → Next.js (pages/actions)**: form data, file foto, koordinat, id aduan; HTTPS; auth via cookie Supabase; `requireRole` di setiap page/action (`src/server/auth.ts`); validasi Zod (`src/server/skema-aksi.ts`); body action dibatasi 3 MB (`next.config.ts`); anti-spam 10 laporan/jam (`src/server/lapor/kirim.ts`).
- **Internet → route handler publik** `/api/foto-publik/[kode]/[jenis]`: kode aduan; tanpa auth; hanya aduan non-ditolak, foto di-re-encode WebP ≤1024 px tanpa EXIF dengan `limitInputPixels` (`src/server/foto-publik.ts`); URL kanonis anti cache-busting.
- **Vercel Cron → `/api/cron/proses-ai`**: header Bearer; `timingSafeEqual` (`src/app/api/cron/proses-ai/route.ts`).
- **Next.js → Supabase Auth**: email/sandi, OTP, kode OAuth; dari IP server Vercel (batas per-IP Supabase melihat IP Vercel, bukan pengguna).
- **Next.js → Postgres**: SQL via Drizzle (parameterized; `sql.raw` hanya untuk konstanta); peran DB penuh (melewati RLS) sehingga otorisasi sepenuhnya di DAL.
- **Next.js → Storage**: unggah/unduh/signed URL dengan secret key (`src/lib/supabase/admin.ts`, `src/server/foto.ts`).
- **Next.js → Gemini**: foto + prompt tetap; keluaran divalidasi skema Zod (`src/server/ai/*.ts`).
- **Browser → Supabase Realtime**: hanya `notifikasi` milik sendiri (policy `auth.uid()`).

#### Diagram

```mermaid
flowchart LR
  subgraph Internet
    W["Warga dan tamu"]
    D["Akun dinas"]
    C["Vercel Cron"]
  end
  subgraph Vercel
    P["Proxy sesi"]
    A["Pages dan server actions"]
    R["Route handler"]
  end
  subgraph Supabase
    AU["Auth"]
    DB["Postgres"]
    ST["Storage privat"]
  end
  G["Gemini API"]
  W --> P
  D --> P
  P --> A
  P --> R
  C --> R
  A --> AU
  A --> DB
  A --> ST
  A --> G
  R --> DB
  R --> ST
  R --> G
```

## Assets and security objectives

| Asset | Why it matters | Security objective (C/I/A) |
|---|---|---|
| Akun admin / operator / petugas | Admin bisa memutus aduan, menghapus data pribadi warga, mengubah pengaturan, membuat akun dinas | C, I |
| Data pribadi warga (email, nama, telepon, lokasi rumah/laporan, foto) | Data asli orang sungguhan; kebocoran merugikan pengguna | C |
| Integritas status aduan dan bukti perbaikan | Inti transparansi publik; bukti palsu = laporan "selesai" palsu | I |
| Kuota Gemini (free tier, kunci bersama) | Habis = analisis AI mati untuk semua pengguna | A |
| Secret server (`SUPABASE_SECRET_KEY`, `DATABASE_URL`, `CRON_SECRET`, `GEMINI_API_KEY`) | Kebocoran = akses penuh DB/storage | C, I |
| Papan publik dan statistik | Citra layanan; manipulasi skor/status menyesatkan publik | I, A |

## Attacker model

### Capabilities
- Tamu anonim di internet: membuka halaman publik, memanggil route publik, mencoba login/daftar.
- Warga terdaftar (gratis lewat OTP email/Google), bisa punya banyak akun: memanggil server action warga dengan input sembarang (id, koordinat, file), mengotomasi permintaan.
- Petugas lapangan (orang dalam berwenang terbatas) yang ingin menutup tugas tanpa kerja nyata.
- Penebak sandi otomatis terhadap email akun dinas yang mudah ditebak/diketahui.

### Non-capabilities
- Tidak punya akses ke dashboard Vercel/Supabase/GitHub tim (di luar cakupan; lihat open question MFA).
- Tidak bisa membaca tabel/bucket langsung lewat kunci publishable: RLS tanpa policy dan bucket privat (diverifikasi di produksi).
- Tidak bisa memalsukan JWT Supabase (`getClaims` memverifikasi tanda tangan).
- Tidak ada eksekusi kode/templating sisi server dari input pengguna; tidak ada `dangerouslySetInnerHTML`.

## Entry points and attack surfaces

| Surface | How reached | Trust boundary | Notes | Evidence (repo path / symbol) |
|---|---|---|---|---|
| Login sandi | Form `/masuk` | Internet → Auth | Kini dikunci 15 menit setelah 5 gagal per email | `src/app/(auth)/masuk/actions.ts` `masuk`, `src/server/batas-masuk.ts` |
| Login cepat demo | (dihapus) | Internet → Auth | Sebelumnya admin tanpa sandi bila `DEMO_LOGIN_ENABLED=true` | dulu `masukCepat`; kini tidak ada |
| Daftar & lupa sandi (OTP) | `/daftar`, `/lupa-sandi` | Internet → Auth | Bergantung batas email Supabase | `src/app/(auth)/daftar/actions.ts`, `src/server/daftar-warga.ts` |
| OAuth Google callback | `/auth/callback?code=` | Internet → Auth | PKCE; origin dari `originSah` | `src/app/auth/callback/route.ts` |
| Server action warga (lapor, analisis AI, dukung, nilai, laporanku) | Fetch action dari browser | Internet → Next.js → DB/AI | id dari klien; AI dikuota | `src/app/warga/**/actions.ts`, `src/server/kuota-ai.ts` |
| Server action petugas (bukti, kendala) | Fetch action | Internet → Next.js → Storage/AI | Kepemilikan `petugas_id = sesi.id`; GPS & "wajib kamera" dari klien | `src/app/petugas/actions.ts`, `src/server/dal/bukti.ts` |
| Server action admin/operator | Fetch action | Internet → Next.js → DB | `jalankanAdmin`/`jalankan` → `requireRole` | `src/app/admin/actions.ts`, `src/app/opd/actions.ts` |
| Unduh CSV | `GET /api/unduh/*`, `/admin/log/csv` | Internet → DB | Role dicek; sel diberi awalan anti formula | `src/server/unduh.ts`, `src/lib/csv.ts` |
| Foto publik | `GET /api/foto-publik/{kode}/{jenis}` | Internet → Storage | Tanpa auth; re-encode tanpa EXIF | `src/server/foto-publik.ts` |
| Cron | `GET /api/cron/proses-ai` | Cron → Next.js | Bearer + `timingSafeEqual` | `src/app/api/cron/proses-ai/route.ts` |
| Upload foto | Field `foto` di action | Internet → Storage | Magic bytes, 2 MB, bucket membatasi MIME | `src/server/foto.ts` `validasiFoto` |

## Top abuse paths

1. **Matikan AI untuk semua orang**: daftar akun warga → panggil `analisisFoto`/`cekDuplikat` berulang dengan foto yang sama → kuota harian Gemini free tier habis → semua laporan jatuh ke isi manual. *(Ditutup: 20 panggilan/akun/hari.)*
2. **Ambil alih admin dengan tebak sandi**: tebak email dinas → kirim ribuan percobaan ke action `masuk` (dari IP Vercel, tidak terkena batas per-IP) → masuk sebagai admin → baca/hapus data warga, ubah pengaturan. *(Ditutup sebagian: kunci 5 gagal/15 menit per email; MFA belum ada.)*
3. **Admin tanpa sandi saat penjurian**: `DEMO_LOGIN_ENABLED=true` di produksi → siapa pun memanggil `masukCepat("admin")` → akses penuh ke data asli. *(Ditutup: fitur dihapus.)*
4. **Membaca aduan warga lain (IDOR)**: login warga → panggil `muatDetailLaporankuAksi` dengan `aduanId` milik orang lain → dapat daftar laporan, deskripsi, dan signed URL foto. *(Ditutup hari ini: id dicocokkan ke laporan milik warga.)*
5. **Tutup tugas dengan bukti palsu**: petugas memotret layar/foto lama atau gambar hasil edit AI → GPS dipalsukan di browser → AI ragu → admin meloloskan → aduan "selesai" di papan publik. *(Residual; mitigasi: AI banding sebelum/sesudah, tinjauan admin, penilaian warga + laporan ulang.)*
6. **Clickjacking admin**: sematkan halaman admin dalam iframe situs lain → arahkan klik admin ke tombol aksi. *(Ditutup: `frame-ancestors 'none'` + `X-Frame-Options: DENY`.)*
7. **Lockout akun dinas**: penyerang sengaja salah sandi 5× pada email admin → admin terkunci 15 menit. *(Risiko sisa yang diterima: dampak singkat, admin bisa memakai Lupa sandi.)*
8. **Spam laporan palsu**: banyak akun warga mengirim laporan berlokasi acak → antrean admin penuh, skor prioritas menyimpang. *(Mitigasi: 10 laporan/jam/akun, deteksi duplikat, verifikasi admin sebelum publik.)*

## Threat model table

| Threat ID | Threat source | Prerequisites | Threat action | Impact | Impacted assets | Existing controls (evidence) | Gaps | Recommended mitigations | Detection ideas | Likelihood | Impact severity | Priority |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TM-001 | Warga terdaftar / bot | Akun warga (gratis) | Memanggil action AI berulang untuk menghabiskan kuota Gemini bersama | AI mati untuk semua pengguna sampai reset harian | Kuota Gemini | **Baru:** `ambilKuotaAi`/`denganKuotaAi` 20/akun/hari, atomik, fail-closed (`src/server/kuota-ai.ts`); anti-spam laporan 10/jam | Banyak akun sekaligus tetap bisa menghabiskan kuota global | Batas global harian (mis. 80% kuota) dengan pesan "AI sibuk"; CAPTCHA/Turnstile saat daftar | Hitung `pemakaian_ai` per hari; alert bila total > ambang | medium | medium | **high → mitigated** |
| TM-002 | Penyerang internet | Tahu/menebak email akun dinas | Tebak sandi lewat action `masuk` | Ambil alih admin/operator → akses data asli, ubah status | Akun dinas, data warga | **Baru:** kunci 5 gagal/15 menit per email (`src/server/batas-masuk.ts`); Supabase Auth; sesi JWT terverifikasi | Tidak ada MFA; lockout bisa dipakai untuk DoS akun; API Auth Supabase langsung (kunci publishable) tidak terkena kunci per email, hanya batas per-IP Supabase. **Diterima pemilik (17 Des 2026):** tanpa captcha/MFA agar alur login tetap sederhana | MFA (TOTP Supabase) untuk admin/operator; sandi minimal 12 karakter untuk akun dinas | Log `percobaan_masuk` yang terkunci; alert login admin dari perangkat baru | medium | high | **high → mitigated (partial)** |
| TM-003 | Siapa pun | `DEMO_LOGIN_ENABLED=true` | Login cepat sebagai admin tanpa sandi | Akses admin penuh ke data asli | Akun admin, data warga | **Baru:** `masukCepat` dan env dihapus; akun demo hanya di `scripts/` | Akun `*@demo.aduhai.id` masih ada di DB produksi (bisa login dengan sandi) | Nonaktifkan akun demo di produksi; hapus `DEMO_PASSWORD` dari Vercel | Alert login akun demo | high (saat penjurian) | high | **critical → mitigated** |
| TM-004 | Warga terdaftar | Akun warga, tahu/menebak UUID aduan | Kirim id aduan orang lain ke action yang menerima id dari klien | Bocor deskripsi, alamat, foto laporan warga lain | Data pribadi warga | DAL warga memakai `cakupan(sesi)` (`src/server/dal/aduan.ts`); **diperbaiki** `muatDetailLaporankuAksi` (id+kode dicocokkan ke `listLaporanSaya`) | Fungsi helper non-DAL (`muat-pendukung.ts`) tidak mengecek pemilik sendiri | Aturan: helper yang menerima id harus dipanggil setelah cek kepemilikan; tes IDOR per action warga | Log akses yang mengembalikan `null` berulang | medium | medium | **high → mitigated** |
| TM-005 | Petugas (orang dalam) | Akun petugas, tugas aktif | Unggah foto palsu/layar/editan AI, GPS dipalsukan di browser | Aduan "selesai" palsu tampil di papan publik | Integritas status | AI banding sebelum/sesudah (moiré, tempat berbeda) `src/server/ai/bandingkan-bukti.ts`; tinjauan admin; penilaian warga + laporan ulang (`src/server/dal/tanggapan.ts`) | GPS & "wajib kamera" dipercaya dari klien; admin bisa meloloskan foto meragukan | Tandai bukti dengan jarak GPS > radius atau akurasi buruk sebagai `perlu_tinjau` wajib; tampilkan peringatan AI mencolok ke admin; audit petugas dengan banyak laporan ulang | Metrik laporan ulang per petugas/OPD | medium | medium | **medium (residual)** |
| TM-006 | Situs pihak ketiga | Admin login di browser | Clickjacking halaman admin dalam iframe | Aksi admin tak sengaja | Integritas data | **Baru:** `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy` (`next.config.ts`) | Belum ada CSP penuh (script-src) | CSP nonce penuh setelah lomba (perlu uji peta/Realtime) | Report-URI CSP | low | medium | **low → mitigated** |
| TM-007 | Anggota tim / token bocor | Akses ke dashboard Vercel | Membaca env bertipe "encrypted" (bukan "sensitive") | Kebocoran `DATABASE_URL`, `GEMINI_API_KEY`, `CRON_SECRET` | Secret server | Env tidak di repo; `.env.local` di-ignore | Vercel menandai 4 env "readable-secret" | Ubah `DATABASE_URL`, `GEMINI_API_KEY`, `CRON_SECRET` jadi tipe Sensitive; MFA akun tim | Audit log Vercel | low | high | **medium** |
| TM-008 | Bot pendaftar | Banyak email | Spam akun/laporan | Antrean admin penuh, skor menyimpang | Ketersediaan, integritas | 10 laporan/jam/akun; deteksi duplikat; verifikasi admin sebelum publik | Tidak ada CAPTCHA saat daftar | Cloudflare Turnstile di daftar; batas akun per domain email sekali pakai | Lonjakan akun baru/hari | low | medium | **low** |
| TM-010 | Penyerang internet | Tahu email korban (mis. admin) | Minta kode lupa sandi lalu tebak 6 digit berulang lewat app | Ambil alih akun | Akun dinas | **Baru:** kunci 5 kode salah/15 menit per email per jalur (`src/server/batas-masuk.ts` jenis `pulih`/`daftar`) | Jalur API Supabase langsung hanya dibatasi per IP | Pendekkan masa berlaku OTP di Supabase Auth | Kunci jenis `pulih` pada akun dinas | low | high | **medium → mitigated** |
| TM-009 | Penyerang internet | — | Lockout disengaja akun admin (5× salah sandi) | Admin tidak bisa login 15 menit | Ketersediaan admin | Lupa sandi tetap berfungsi | — | Terima; atau kunci per (email, IP) bila tersedia IP asli | Alert kunci pada akun dinas | low | low | **low (accepted)** |

## Criticality calibration

- **Critical:** akses admin tanpa autentikasi (TM-003 sebelum perbaikan); kebocoran `SUPABASE_SECRET_KEY`/`DATABASE_URL`; bypass `requireRole` di action admin.
- **High:** ambil alih akun dinas lewat tebak sandi (TM-002); IDOR yang membuka data pribadi warga lain (TM-004); kuota AI bersama habis oleh satu akun (TM-001).
- **Medium:** bukti perbaikan palsu yang lolos (TM-005); secret terbaca anggota tim (TM-007); bocor sebagian metadata aduan.
- **Low:** clickjacking dengan header sudah dipasang (TM-006); lockout singkat (TM-009); spam laporan yang tersaring verifikasi (TM-008).

## Focus paths for security review

| Path | Why it matters | Related Threat IDs |
|---|---|---|
| `src/server/auth.ts` | `requireRole`/`statusAkun`, satu-satunya gerbang role | TM-002, TM-004 |
| `src/app/(auth)/masuk/actions.ts` | Login sandi dan pembatas | TM-002, TM-003, TM-009 |
| `src/server/batas-masuk.ts` | Logika kunci login | TM-002, TM-009 |
| `src/server/kuota-ai.ts` | Kuota Gemini per akun | TM-001 |
| `src/app/warga/**/actions.ts` | Action warga yang menerima id dari klien | TM-001, TM-004 |
| `src/app/warga/laporanku/muat-pendukung.ts` | Helper tanpa cek pemilik sendiri | TM-004 |
| `src/server/dal/aduan.ts` (`cakupan`) | Batas data per role | TM-004 |
| `src/app/petugas/actions.ts`, `src/server/dal/bukti.ts`, `src/server/bukti/kirim.ts` | Bukti, GPS, kepemilikan tugas | TM-005 |
| `src/server/ai/bandingkan-bukti.ts` | Prompt dan ambang AI bukti | TM-005 |
| `src/app/admin/actions.ts` | Aksi admin berdampak besar (hapus data, pengaturan) | TM-002 |
| `src/server/foto-publik.ts`, `src/app/api/foto-publik` | Satu-satunya akses foto tanpa auth | TM-004 |
| `src/app/api/cron/proses-ai/route.ts` | Endpoint cron | TM-001 |
| `src/server/unduh.ts`, `src/lib/csv.ts` | Ekspor data massal | TM-004 |
| `next.config.ts` | Header keamanan, batas body | TM-006 |
| `supabase/migrations` | RLS, bucket, policy Realtime | TM-004, TM-007 |

## Quality check

- [x] Semua entry point yang ditemukan tercakup (6 route handler, 12 file server action, proxy, upload, cron, Realtime).
- [x] Setiap trust boundary muncul di minimal satu ancaman.
- [x] Runtime dipisah dari tes/seed/dev (`scripts/`, `tests/` di luar cakupan).
- [x] Klarifikasi pemilik tercermin (data asli, demo dihapus, Gemini free tier dikuota).
- [x] Asumsi dan pertanyaan terbuka dicantumkan.
