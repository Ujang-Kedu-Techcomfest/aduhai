# Aturan Responsif ADUHAI

Wajib dibaca dan diikuti di setiap halaman & komponen. Pelengkap: `DESIGN.md` (token & komponen), `GAMBARAN.md` (role & layar), `MOTION.md` (animasi).

## Target perangkat per role

- **Publik & Warga:** HP dulu (mobile-first), lalu tablet & desktop. Semua fitur jalan di HP.
- **Petugas:** HP utama (390). Versi desktop hanya memantau. Ambil foto bukti **hanya di HP**.
- **Admin & Operator:** desktop utama (1440), tapi **tidak boleh rusak di 1024** dan tetap bisa dipakai di tablet/HP (tidak ada scroll horizontal halaman).

## Breakpoint (Tailwind bawaan, jangan bikin sendiri)

| Prefix | Lebar | Perangkat |
|---|---|---|
| *(tanpa prefix)* | 360–639 | HP — tulis class dasar untuk HP |
| `sm` | ≥ 640 | HP besar |
| `md` | ≥ 768 | Tablet |
| `lg` | ≥ 1024 | Laptop kecil |
| `xl` / `2xl` | ≥ 1280 / ≥ 1536 | Desktop |

Selalu **mobile-first**: class dasar untuk HP, lalu `md:`/`lg:` untuk layar besar. Jangan kebalikannya.

## Pola wajib

1. **Layout**
   - Sidebar Admin/Operator: ≥ `lg` tampil (lebar 248 / ringkas 72); < `lg` jadi **drawer** (tombol menu di topbar, overlay, tutup dengan Esc/klik luar, fokus terkunci di drawer).
   - Navbar Publik/Warga: ≥ `md` menu horizontal; < `md` tombol hamburger → panel menu.
   - Petugas HP: bottom nav fixed (Beranda · Tugas · Tindak Lanjut · Peta · Lainnya) + app bar atas fixed; konten diberi padding agar tidak tertutup; pakai `env(safe-area-inset-bottom)`.
   - Padding area kerja: HP 16px, `md` 24px, `lg` 32px.
   - Grid kartu/KPI: 1 kolom (HP) → 2 (`md`) → 3–5 (`lg`/`xl`) dengan `grid-cols-*`.
2. **Tabel**
   - ≥ `md`: tabel biasa di dalam wadah `overflow-x-auto` (scroll hanya di tabel, bukan halaman).
   - < `md`: ubah jadi **daftar kartu** (kode, status, prioritas, lokasi, aksi). Data & aksi sama, hanya tampilannya.
3. **Detail 2 kolom** (antrean + detail, info + timeline): < `lg` ditumpuk 1 kolom; panel kanan pindah ke bawah.
4. **Modal:** ≥ `md` dialog tengah; < `md` **bottom sheet** penuh lebar dengan pegangan di atas.
5. **Toolbar daftar:** < `md` cari selebar penuh di baris sendiri, chip filter bisa di-scroll horizontal (`overflow-x-auto`, tanpa wrap berantakan), tombol aksi tetap terlihat.
6. **Form:** label di atas field; 1 kolom di HP, boleh 2 kolom ≥ `md`; tombol kirim selebar penuh di HP.
7. **Peta:** tinggi pakai `dvh` (mis. `h-[60dvh]` di HP), bukan `vh`; kontrol peta tidak tertutup bottom nav.
8. **Teks & angka panjang:** pakai `truncate` / `line-clamp-*` / `break-words`; kode aduan & alamat tidak boleh memecah layout.
9. **Gambar/foto:** `aspect-ratio` tetap + `object-cover`; `next/image` dengan `sizes` yang benar.

## Komponen responsif bersama (buat sekali, pakai ulang)

- `AppShell` — sidebar ≥ `lg` / drawer < `lg` + topbar.
- `DataList` — tabel ≥ `md` / kartu < `md` dari satu definisi kolom.
- `ResponsiveDialog` — dialog ≥ `md` / bottom sheet < `md`.

Halaman memakai komponen ini, bukan menulis ulang pola responsifnya.

## Sentuh & aksesibilitas

- Target sentuh minimal **44×44px** di HP (tombol ikon, item menu, chip).
- Jangan bergantung pada hover untuk info penting (tooltip juga harus bisa lewat fokus/tap).
- Input HP: `type`/`inputMode` yang tepat (`tel`, `numeric`, `email`) dan font input **≥ 16px** di HP agar iOS tidak auto-zoom.
- Tidak ada lebar tetap dalam px untuk wadah utama (pakai `w-full`, `max-w-*`, `min-w-0` di flex child).

## Syarat lolos (wajib sebelum bilang selesai)

Untuk setiap halaman yang dibuat/diubah, buka dengan Playwright di lebar:

`360×740` · `390×844` · `768×1024` · `1024×768` · `1440×900`

dan pastikan:

- tidak ada scroll horizontal halaman: `document.documentElement.scrollWidth <= window.innerWidth`
- tidak ada teks/tombol terpotong atau saling tumpuk
- navigasi (drawer / hamburger / bottom nav) bisa dibuka-tutup
- screenshot disimpan ke `screenshots/<halaman>-<lebar>.png` dan hasilnya disebutkan di laporan

Halaman role desktop (Admin/Operator) minimal dicek di 1024 dan 1440, tetap cek 390 agar tidak hancur.
