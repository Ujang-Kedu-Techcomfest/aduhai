# Status Role Petugas Lapangan

Per 7 Desember 2026. Seluruh halaman Petugas Lapangan (11 rute aktif, mencakup desain HP `M01`–`M20` dan Desktop `D01`–`D09`) sudah dibangun, tersambung ke DAL/Server Action & Supabase Realtime, serta diverifikasi dengan Playwright pada 5 ukuran layar (`360×740`, `390×844`, `768×1024`, `1024×768`, `1440×900`) dengan **0 overflow horizontal** dan **0 console/page error**.

## Cara Kerja Mode HP, Tablet, & Desktop Saat Ini

- **Batas pemisah utama adalah lebar layar `lg` (`1024px`)**:
  - **`< 1024px` (HP `360`–`639px` dan Tablet `640`–`1023px`, mis. `768×1024`):** menampilkan **mode HP yang melebar mengikuti layar** (header khas tiap halaman HP, daftar berbentuk kartu, bar aksi bawah menempel di Detail Tugas, peta layar penuh + lembar bawah di Peta Tugas, serta *bottom nav* pil *navy* mengambang di bawah tengah).
  - **`>= 1024px` (Tablet *landscape* besar / Laptop / Desktop `1024`–`1440px+`):** menampilkan **mode Desktop** (`ShellPanel` dengan sidebar *navy* di kiri, topbar putih di atas, tabel *sortable* + *pagination*, layout 2 kolom, dan kartu *"Unggah bukti lewat HP"*).

---

## Catatan Penyempurnaan untuk Claude (Menuju 100%)

### 1. Penyeragaman Mode Tablet (`768px`–`1023px`) agar Konsisten Penuh Seperti Mode HP Lebar
- [ ] **Lebar penuh di halaman `Lainnya` (`src/components/petugas/lainnya-petugas.tsx`) dan `Profil` (`src/components/petugas/profil-petugas.tsx`)**:
  - Halaman lain (`Beranda`, `Daftar Tugas`, `Detail Tugas`, `Tindak Lanjut`, `Peta`, `Riwayat`, `Notifikasi`, `Bantuan`) pada `< lg` (`768px`) sudah melebar penuh mengikuti layar tablet (`px-4`, `md:px-6` bila ingin ditambah).
  - Namun `lainnya-petugas.tsx` dan `profil-petugas.tsx` masih dibungkus `mx-auto max-w-xl` (`576px`), sehingga di tablet `768px` kartu dan Header Navy `Lainnya` menyisakan ruang kosong di kiri-kanan (tidak *full-bleed* seperti `Beranda`). Lepas/longgarkan `max-w-xl` pada `< lg` (atau khusus header dibuat *full-bleed* dan konten memakai padding seragam `px-4 md:px-6`) agar rasa tabletnya 100% konsisten dengan halaman Petugas lain.
- [ ] **Padding horizontal nyaman di Tablet (`md:px-6`)**:
  - Saat ini pada `< lg` sebagian halaman memakai `px-4` langsung lompat ke `lg:px-0` (karena di `>= lg` padding `lg:px-8` dipegang `<main>` `ShellPanel`). Menambahkan `md:px-6` pada konten `< lg` akan sesuai persis dengan aturan `RESPONSIF.md` (*HP 16px, `md` 24px, `lg` 32px*).
- [ ] **Lebar maksimum *bottom nav* pil & lembar peta di Tablet (`768px`)**:
  - `BottomNavPetugas` di `src/components/layout/shell-panel.tsx` dan lembar tugas mengambang di `peta-tugas-petugas.tsx` memakai `max-w-md` (`448px`) di tengah bawah — sudah rapi dan tidak kepanjangan di tablet, namun silakan cek visual apakah di `768px` lebih proporsional `max-w-md` atau `md:max-w-lg`.
- [ ] **`ResponsiveDialog` di Tablet (`768px`)**:
  - `ResponsiveDialog` (`src/components/ui/responsive-dialog.tsx`) beralih dari *bottom sheet* ke dialog tengah pada `md:` (`768px`). Ini sesuai `RESPONSIF.md` #4 (`>= md` dialog tengah, `< md` *bottom sheet*), tetapi bila untuk Petugas di tablet portrait (`768px`) diinginkan tetap berupa *bottom sheet* seperti HP, bisa ditambahkan prop opsional pada `ResponsiveDialog`.

### 2. Deteksi Perangkat di Alur Kamera Bukti (`/petugas/bukti/[id]`)
- [ ] **Perbedaan lebar layar CSS vs deteksi `User-Agent` (`src/app/petugas/bukti/[id]/page.tsx` & `src/lib/perangkat.ts`)**:
  - Berbeda dari halaman lain yang murni memakai lebar CSS (`< lg` vs `>= lg`), halaman `/petugas/bukti/[id]` memeriksa `adalahPerangkatMobile(await headers())` di server karena backend `prosesKirimBukti` & `periksaSistemBukti` menolak pengiriman bukti jika `mobile === false` (*"Kirim bukti hanya bisa lewat HP"*).
  - **Dua kasus tepi yang perlu diperhatikan**:
    1. **Tablet iPadOS 13+ (Safari default):** Safari iPad mengirim `User-Agent` menyerupai `Macintosh` (tanpa kata `iPad`) dan tanpa `sec-ch-ua-mobile: ?1`, sehingga `adalahPerangkatMobile()` di server mengembalikan `false` walaupun dibuka dari tablet fisik.
    2. **Demo juri di laptop yang hanya mengecilkan jendela browser tanpa menyalakan emulasi *Mobile User-Agent* di DevTools:** halaman `/petugas/bukti/[id]` akan menampilkan kartu arahan *"Unggah bukti lewat HP"*, bukan tampilan kamera `M04`–`M10`. (Jika memakai *Toggle Device Toolbar* Chrome DevTools seperti iPhone/Pixel, `User-Agent` otomatis mobile sehingga alur `M04`–`M10` langsung jalan normal).
  - Pertimbangkan apakah `AlurBuktiPetugasClient` perlu juga mengecek dukungan layar sentuh di klien (`navigator.maxTouchPoints > 1` untuk kasus iPad, dengan sinkronisasi aturan di `cekAwalBuktiAksi` / `kirimBuktiAksi` bila disepakati tim backend).

### 3. Satu Instance WebGL MapLibre di `/petugas/peta` (`src/components/petugas/peta-tugas-petugas.tsx`)
- [ ] **Hindari dua `<KanvasPetaPetugas />` hidup bersamaan di DOM**:
  - Saat ini `peta-tugas-petugas.tsx` merender satu `<KanvasPetaPetugas />` di blok HP (`lg:hidden`) dan satu lagi di blok Desktop (`hidden lg:block`). Selain membuat 2 konteks WebGL MapLibre sekaligus, kanvas yang awalnya `display: none` bisa berukuran `0×0` bila pengguna memutar tablet dari *portrait* (`768px`, mode HP) ke *landscape* (`1024px`, mode Desktop) tanpa *reload*.
  - Lebih bersih jika dirender **1 instance saja** berdasarkan *hook* `matchMedia("(min-width: 1024px)")` di klien, atau dipasangi `ResizeObserver` yang memanggil `peta.resize()`.

### 4. Tautan Langsung ke Detail Tugas pada Notifikasi Petugas (Lintas Backend)
- [ ] **`tautan` notifikasi petugas di `src/server/dal/notifikasi.ts`**:
  - Saat `notifikasi.ts` ditulis sebelumnya, halaman `/petugas/aduan/[id]` dan `/petugas/tindak-lanjut` belum ada, sehingga penulis notifikasi mengisi `tautan: "/petugas"` untuk `tugas_baru`, `bukti_ditinjau`, `foto_ulang`, `aduan_selesai`, `pengingat_batas`, dan `lewat_batas`.
  - Sekarang semua rute Petugas sudah aktif — `tautan` untuk petugas dapat diarahkan spesifik ke `/petugas/aduan/${aduanId}` (atau `/petugas/tindak-lanjut` untuk `foto_ulang`) beserta penyesuaian ekspektasi di `tests/integration/notifikasi*.test.ts` bila diperlukan.
