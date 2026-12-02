# Aturan Animasi & Micro-interaction ADUHAI

Wajib dibaca bersama `DESIGN.md`, `GAMBARAN.md`, dan `RESPONSIF.md`.

## Prinsip

- Setiap animasi harus punya alasan: **umpan balik aksi, perubahan state, kesinambungan** (dari mana ke mana), atau **mengarahkan perhatian**. Tidak ada animasi hiasan yang memperlambat kerja.
- **Cepat:** interaksi 150–200ms, masuk/keluar panel 200–300ms. Tidak ada yang > 400ms kecuali animasi hero di halaman publik.
- **Halus:** hanya animasikan `transform` & `opacity` (bukan width/height/top/left/box-shadow besar).
- Wajib hormati `prefers-reduced-motion` (sudah ada di `globals.css`; animasi JS juga harus dicek).

## Intensitas per role

| Role | Intensitas | Contoh |
|---|---|---|
| Publik & Warga | **Paling hidup** | Reveal saat scroll, angka statistik menghitung naik, hero bergerak halus, alur lapor terasa ramah |
| Petugas (HP) | **Umpan balik kuat & jelas** | Tombol tekan, progres cek bukti, hasil Lolos/Gagal yang terasa |
| Admin & Operator | **Halus saja** | Hover, transisi panel, toast. Mereka bekerja lama; animasi tidak boleh mengganggu |

## Token gerak (tambahkan ke `@theme` di `globals.css`)

```css
--ease-out: cubic-bezier(0.22, 1, 0.36, 1);     /* elemen masuk / muncul */
--ease-in-out: cubic-bezier(0.65, 0, 0.35, 1);  /* pindah posisi */
--duration-cepat: 150ms;   /* hover, tekan, warna */
--duration-sedang: 220ms;  /* dropdown, tooltip, toast */
--duration-lambat: 300ms;  /* drawer, modal, bottom sheet */
```

## Alat

1. **CSS/Tailwind** `transition` + `@keyframes` → 80% kebutuhan (hover, tekan, dropdown, skeleton).
2. Paket **`motion`** (motion.dev) → hanya untuk animasi masuk/keluar komponen (modal, drawer, toast, list yang berubah) dan layout animation. Import dari `"motion/react"`, taruh di komponen `"use client"` kecil.
3. **GSAP + ScrollTrigger** → hanya di halaman Publik/Warga (hero, reveal scroll, count-up). Jangan di Admin/Operator.

Jangan memasang library animasi lain.

## Micro-interaction wajib per komponen

- **Button:** hover warna 150ms; tekan `scale(0.97)`; loading → spinner menggantikan ikon tanpa tombol berubah lebar.
- **Card yang bisa diklik:** hover naik `translateY(-2px)` + bayangan sedikit lebih tegas.
- **Input/Select:** transisi warna garis saat fokus; pesan error muncul fade + geser 4px dari atas; field error bergetar kecil (shake 1×) saat form dikirim gagal.
- **Select/Dropdown/Popover:** fade + scale 0.96 → 1, origin dari arah tombol.
- **FilterTabs:** latar aktif meluncur ke chip yang dipilih (layout animation), bukan lompat.
- **StatusBadge:** saat status berubah, crossfade warna + pulse sekali.
- **Sidebar:** menu aktif bergeser halus; mode Lebar ↔ Ringkas dianimasikan, label fade.
- **Drawer/Modal:** overlay fade; panel geser dari kiri (drawer) / scale-fade (dialog) / naik dari bawah (bottom sheet HP, bisa ditarik turun untuk menutup).
- **Toast:** masuk dari bawah-tengah, auto hilang 4 detik dengan garis progres, bisa di-swipe; "Urungkan" jelas.
- **Tabel/daftar:** baris baru fade + slide kecil (stagger 30–40ms, maksimal 8 item pertama); hover baris berganti latar.
- **Skeleton:** shimmer halus saat memuat; konten asli fade-in menggantikan skeleton tanpa layout bergeser.
- **Angka KPI/statistik:** count-up sekali saat pertama terlihat (± 800ms).
- **Badge jumlah** di sidebar/lonceng: bump sekali saat angka bertambah.

## Momen penting (beri perhatian lebih)

- **Warga kirim laporan:** tahap "Analisis AI" dengan langkah yang menyala bergiliran (foto dicek → kategori → keparahan → cek duplikat), lalu centang hijau sukses dengan sedikit "pop".
- **"Saya juga mengalami":** angka pendukung naik dengan animasi +1.
- **Petugas cek bukti:** indikator "Sedang diperiksa" (pemindaian halus di atas foto), lalu hasil **Lolos** (centang tergambar) / **Perlu ditinjau** / **Gagal** (shake halus) dengan warna status.
- **Timeline aduan:** titik & garis tergambar berurutan saat dibuka; tahap sekarang berdenyut pelan.
- **Foto sebelum–sesudah:** slider pembanding yang bisa digeser.
- **Pindah halaman:** fade cepat 150ms (boleh View Transitions bila stabil di Next 16; kalau ragu, lewati).

## Larangan

- Tidak ada animasi yang menunda pengguna bekerja (harus menunggu animasi selesai untuk klik).
- Tidak ada bounce/elastic berlebihan, parallax berat, atau animasi berulang terus-menerus kecuali indikator loading/"sedang diperiksa".
- Tidak menganimasikan teks panjang huruf per huruf.
- Tidak ada animasi saat data sekadar di-refresh (hanya saat benar-benar ada perubahan).

## Urutan pengerjaan

1. Dasar, bersamaan dengan shell layout: token gerak, micro-interaction komponen dasar, drawer, modal/bottom sheet, toast, skeleton.
2. Momen penting saat halamannya dibuat: analisis AI lapor, cek bukti petugas, timeline, slider sebelum–sesudah.
3. GSAP Publik/Warga paling akhir: reveal scroll, count-up, hero.

## Syarat lolos

- Semua animasi mati/instan bila `prefers-reduced-motion: reduce` (cek dengan emulasi di Playwright).
- Tidak ada layout shift saat animasi (CLS ≈ 0).
- Tetap 60fps di HP: tidak ada animasi pada width/height/top/left.
- Laporan menyebutkan animasi apa yang ditambahkan di halaman itu dan kenapa.
