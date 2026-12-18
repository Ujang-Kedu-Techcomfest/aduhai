# Desain Antarmuka

> Komentar di kode yang menyebut `GAMBARAN.md`, `DESIGN.md`, `MOTION.md`, `RESPONSIF.md`, atau `AUDIT.md` merujuk ke dokumen lama yang isinya sudah digabung ke sini dan ke [gambaran-produk.md](gambaran-produk.md).

## Prinsip

1. **Akuntabel.** Antarmuka menunjukkan siapa melakukan apa dan kapan. Keputusan penting wajib disertai alasan.
2. **Bahasa pemerintahan daerah, bukan bahasa IT.** Aduan, disposisi, dan OPD; bukan tiket, triase, dan SLA.
3. **Ketat untuk yang diaudit, ringan untuk warga.** Petugas wajib memakai kamera langsung. Warga boleh memilih foto dari galeri.
4. **Jujur soal AI.** Hasil pemeriksaan bukti dibedakan antara pemeriksaan sistem dan penilaian AI.
5. **Warna punya arti tetap.** Warna status tidak dipakai untuk hiasan.

## Warna

Token didefinisikan di `@theme` pada `src/app/globals.css`.

| Token | Nilai | Dipakai untuk |
|---|---|---|
| `brand` | `#0F2C59` | Tombol utama, menu aktif, logo |
| `brand-soft` | `#E8EEF7` | Latar lembut |
| `accent-gold` | `#CA8A04` | Aksen dekoratif |
| `oranye` | `#D9480F` | Aksen halaman Warga dan Publik |
| `page` / `card` / `subtle` | `#F8FAFC` / `#FFFFFF` / `#F1F5F9` | Latar halaman, kartu, dan hover |
| `fg` / `fg-muted` | `#1E293B` / `#64748B` | Teks utama dan sekunder |
| `border` / `border-control` | `#E2E8F0` / `#8A94A6` | Garis kartu dan garis input |

| Status | Latar | Teks | Contoh |
|---|---|---|---|
| Menunggu | `#FEF3C7` | `#854D0E` | Menunggu Verifikasi |
| Info | `#E0E7F1` | `#0F2C59` | Didisposisikan |
| Dikerjakan | `#DBEAFE` | `#1D4ED8` | Dalam Pengerjaan |
| Sukses | `#DCFCE7` | `#15803D` | Selesai |
| Bahaya | `#FEE2E2` | `#B91C1C` | Ditolak, Foto Ulang |

| Prioritas | Skor bawaan | Latar | Teks |
|---|---|---|---|
| Kritis | 80 ke atas | `#FEE2E2` | `#B91C1C` |
| Tinggi | 60–79 | `#FFEDD5` | `#9A3412` |
| Sedang | 40–59 | `#FEF3C7` | `#854D0E` |
| Rendah | di bawah 40 | `#F1F5F9` | `#475569` |

## Tipografi dan tata letak

- **Font:** Inter, disimpan di repo dan dimuat dengan `next/font/local`. **Ikon:** Lucide.
- **Ukuran teks:** 28 (judul halaman), 20 (judul bagian), 16 (judul kartu), 14 (isi dan input), 13 (tabel), 12 (keterangan), 11 (label grup).
- **Sudut:** 8 px kontrol, 12 px kartu, 16 px kartu besar, bulat penuh untuk badge.
- **Kerangka per role:** navbar atas untuk Publik dan Warga, sidebar untuk Admin dan Operator, navigasi bawah untuk Petugas di HP.

## Responsif

| Role | Prioritas tampilan |
|---|---|
| Publik dan Warga | HP lebih dulu, semua fitur tersedia di HP |
| Petugas | HP. Versi desktop untuk memantau; foto bukti hanya dari HP |
| Admin dan Operator | Desktop, tetap bisa dipakai di tablet dan HP |

Breakpoint memakai bawaan Tailwind (`sm` 640, `md` 768, `lg` 1024, `xl` 1280).

| Pola | Layar lebar | Layar sempit |
|---|---|---|
| Sidebar | 248 px, bisa diringkas ke 72 px | Panel geser (di bawah `lg`) |
| Tabel (`DataList`) | Tabel | Daftar kartu (di bawah `md`) |
| Dialog (`ResponsiveDialog`) | Di tengah layar | Lembar dari bawah (di bawah `md`) |
| Daftar dan detail | Dua kolom | Ditumpuk satu kolom |

Lebar acuan pemeriksaan: 360, 390, 768, 1024, dan 1440 px, tanpa gulir horizontal pada halaman.

## Animasi

- Setiap animasi memberi umpan balik, menunjukkan perubahan, atau mengarahkan perhatian.
- Durasi 150 ms untuk hover dan tekan, 220 ms untuk dropdown dan toast, 300 ms untuk dialog dan panel.
- Yang dianimasikan terutama `transform` dan `opacity`, supaya tidak menggeser tata letak.
- Intensitas mengikuti role: paling terasa di halaman Publik dan Warga, seperlunya di Admin dan Operator.
- Pengaturan `prefers-reduced-motion` pengguna dihormati.
- Alat: transisi CSS untuk kebutuhan dasar dan pustaka `motion` untuk animasi masuk dan keluar.

## Aksesibilitas

Acuannya WCAG 2.2 tingkat AA. Rasio kontras di bawah dihitung dari nilai token.

| Pasangan | Rasio | Syarat |
|---|---|---|
| Teks utama di putih | 14,63 | 4,5 |
| Putih di navy (tombol utama) | 13,77 | 4,5 |
| Teks sekunder di putih | 4,76 | 4,5 |
| Badge Menunggu | 6,15 | 4,5 |
| Badge Didisposisikan | 11,06 | 4,5 |
| Badge Dikerjakan | 5,49 | 4,5 |
| Badge Selesai | 4,57 | 4,5 |
| Badge Bahaya | 5,30 | 4,5 |
| Garis input di putih | 3,06 | 3,0 |

- Status dan tingkat prioritas selalu disertai teks, tidak hanya warna.
- Fokus keyboard terlihat pada kontrol interaktif.
- Aksi berisiko meminta konfirmasi, dan galat form muncul di dekat field yang salah.

Batasan: antarmuka belum diuji dengan pengguna pembaca layar.
