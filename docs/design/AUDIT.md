# ADUHAI — Audit Heuristik & Aksesibilitas (Admin, hi-fi)

- **Tanggal:** 21 November 2026
- **Cakupan:** 13 layar hi-fi Admin di file Figma `uiux` (page Admin, baris HI-FI) + komponen Sidebar/Topbar.
- **Metode:** evaluasi heuristik Nielsen (1 evaluator — idealnya ditambah 2–4 evaluator lain dari tim) dan audit WCAG 2.2 AA dengan **perhitungan rasio kontras** semua pasangan warna yang dipakai.
- **Batasan:** belum diuji dengan pengguna nyata maupun pembaca layar; perilaku keyboard/ARIA baru bisa diuji setelah implementasi.

Skala keparahan heuristik: 0 bukan masalah · 1 kosmetik · 2 minor · 3 mayor (penting diperbaiki) · 4 katastrofik.

---

## A. Evaluasi heuristik (Nielsen)

| # | Heuristik | Temuan | Lokasi | Kep. | Rekomendasi | Status |
|---|---|---|---|---|---|---|
| H1 | 3 · Kontrol & kebebasan | Aksi berisiko (Tolak, Buka kembali, Sahkan, Nonaktifkan operator, Tangguhkan warga) langsung terjadi tanpa konfirmasi/urungkan | Laporan Masuk, Keberatan, Detail OPD, Warga | **3** | Modal konfirmasi dengan konsekuensi + alasan wajib; toast dengan "Urungkan" untuk aksi yang bisa dibatalkan | ✅ Pola dibuat (`Spesifikasi / Pola Umpan Balik`); ⏳ belum dipasang di tiap layar |
| H2 | 1 · Status sistem | Belum ada umpan balik setelah aksi (berhasil/gagal) dan state memuat | Semua layar beraksi | **3** | Toast sukses/gagal; skeleton saat memuat | ✅ Toast dibuat; ⏳ skeleton |
| H3 | 1 · Status sistem | Halaman tanpa data belum didesain | Laporan Masuk, Keberatan, daftar lain | 2 | Tampilan kosong dengan penjelasan + aksi lanjut | ✅ Pola dibuat; ⏳ per halaman |
| H4 | 5 · Pencegahan galat | Tombol keputusan Keberatan aktif walau catatan wajib kosong; total bobot skor bisa ≠ 100% | Keberatan, Pengaturan 07a | 2 | Tombol nonaktif sampai valid; pesan galat di bawah field | ✅ Pola validasi dibuat; ⏳ dipasang |
| H5 | 8 · Estetika & minimalis | Detail Laporan Masuk panjang; tombol Disposisi di paling bawah perlu scroll | Laporan Masuk | 2 | Bilah aksi lengket di bawah panel detail (Tolak · Minta info · Disposisikan) | ⏳ |
| H6 | 7 · Fleksibilitas | Tidak ada aksi massal (pilih beberapa baris) dan pintasan keyboard | Laporan Masuk, Daftar Aduan | 2 | Checkbox baris + bilah aksi massal; pintasan (mis. J/K pindah item, D disposisi) | ⏳ |
| H7 | 4 · Konsistensi | Format skor berbeda: "86 · Kritis" (Laporan Masuk) vs "91" (Daftar Aduan) | Laporan Masuk, Daftar Aduan | 1 | Samakan; di tabel cukup angka berwarna + tooltip tingkat | ⏳ (diterima sebagai variasi ruang sempit) |
| H8 | 4 · Konsistensi | Periode tidak selaras: filter "7 hari terakhir" tapi KPI "± dari pekan lalu"/"Hari ini" | Dashboard | 1 | Keterangan KPI mengikuti periode filter | ⏳ |
| H9 | 8 · Minimalis | Kartu sambutan dan panel "Perlu tindakan" sebagian berulang | Dashboard | 1 | Kartu = ringkasan + aksi utama; panel = rincian per prioritas | ⏳ |
| H10 | 10 · Bantuan | Cara hitung skor & arti tingkat hanya teks kecil | Laporan Masuk, Pengaturan | 1 | Ikon info + tooltip penjelasan; tautan "Bantuan & Panduan" sudah ada | ⏳ |
| H11 | 2 · Sesuai dunia nyata | Istilah sudah memakai bahasa pemda (disposisi, OPD, keberatan) | Semua | 0 | — | ✅ |
| H12 | 6 · Mengenali > mengingat | Sidebar Ringkas hanya ikon | Sidebar | 1 | Tooltip nama menu (sudah didesain) + `aria-label` | ✅ desain |

**Yang sudah kuat:** visibilitas status aduan (badge + timeline + kartu verifikasi 5 state), jejak audit yang tidak bisa diubah, kartu sambutan adaptif, label [Sistem]/[AI] yang jujur, istilah yang sesuai pengguna pemda.

---

## B. Audit aksesibilitas (WCAG 2.2 AA)

### B.1 Kontras — hasil ukur

| Pasangan | Rasio | Syarat | Hasil | Perbaikan |
|---|---|---|---|---|
| Teks utama `#1E293B` / putih | 14,63 | 4,5 | ✅ | — |
| Tombol & menu aktif putih / `#0F2C59` | 13,77 | 4,5 | ✅ | — |
| Teks muted `#64748B` / putih | 4,76 | 4,5 | ✅ | — |
| Teks muted `#64748B` / `#F8FAFC` | 4,55 | 4,5 | ✅ (tipis) | — |
| Teks muted `#64748B` / `#F1F5F9` (placeholder, skor Rendah) | **4,34** | 4,5 | ❌ | → `#475569` (≈ 7) ✅ diterapkan (20 elemen) |
| Skor Tinggi `#B45309` / `#FFEDD5` | **4,38** | 4,5 | ❌ | → `#9A3412` ✅ diterapkan (6) |
| Badge Selesai `#15803D` / `#DCFCE7` | 4,57 | 4,5 | ✅ (tipis) | — |
| Badge Menunggu `#854D0E` / `#FEF3C7` | 6,15 | 4,5 | ✅ | — |
| Badge Didisposisikan `#0F2C59` / `#E0E7F1` | 11,06 | 4,5 | ✅ | — |
| Badge Dikerjakan `#1D4ED8` / `#DBEAFE` | 5,49 | 4,5 | ✅ | — |
| Badge Dibuka kembali `#B91C1C` / `#FEE2E2` | 5,30 | 4,5 | ✅ | — |
| Rusak kembali putih / `#B91C1C` | 6,47 | 4,5 | ✅ | — |
| Teks 70% putih di kartu sambutan | 6,03 | 4,5 | ✅ | — |
| Chip "0" (50% putih) di kartu sambutan | **4,12** | 4,5 | ❌ | → opasitas 72% ✅ diterapkan |
| Garis input/cari `#CBD5E1`/`#E2E8F0` / putih (1.4.11) | **1,48** | 3 | ❌ | → `#8A94A6` (3,06) ✅ diterapkan (56) |
| Toggle nonaktif `#CBD5E1` (1.4.11) | **1,48** | 3 | ❌ | → `#8A94A6` ✅ diterapkan |
| Ikon sort `#94A3B8` / `#F8FAFC` (1.4.11) | **2,45** | 3 | ❌ | → `#64748B` ✅ diterapkan (70) |
| Titik legenda gold `#CA8A04` (1.4.11) | **2,94** | 3 | ❌ (ada label teks) | → `#A16207` ✅ diterapkan |
| Gold solid + teks putih | 2,9 | 4,5 | ❌ | **Dilarang** — gunakan gold lembut |
| Pagination nonaktif `#CBD5E1` | 1,48 | — | Dikecualikan (komponen nonaktif) | — |

### B.2 Kriteria lain

| Kriteria | Temuan | Kep. | Remediasi |
|---|---|---|---|
| 1.4.1 Penggunaan warna | Status, tingkat, dan ambang kinerja selalu disertai teks/angka | — | ✅ Lolos |
| 2.4.7 Fokus terlihat | State fokus menu didesain (garis navy 2 px); belum untuk input/tombol | Minor | Terapkan cincin fokus navy 2 px + offset 2 px ke semua kontrol saat implementasi |
| 2.5.8 Ukuran target (min 24 px) | Kontrol umumnya 32–40 px; ikon sort 14 px berada di dalam header yang dapat diklik | — | ✅ Lolos (seluruh sel header jadi area klik) |
| 1.1.1 / 4.1.2 Nama aksesibel | Ikon-saja: sidebar Ringkas, notifikasi, toggle sidebar | Mayor (implementasi) | `aria-label` + tooltip; toggle pakai `role="switch"` + `aria-checked` |
| 3.3.1 / 3.3.3 Identifikasi & saran galat | Pola galat dibuat (garis merah + ikon + pesan solutif) | — | ✅ Pola; pasang di semua form |
| 2.2.1 Batas waktu | Toast hilang otomatis | Minor | Toast ≥ 5 detik, berhenti saat di-hover/fokus, aksi Urungkan juga tersedia di Log |
| 2.3.3 / gerak | Animasi belum didefinisikan | — | Hormati `prefers-reduced-motion` |
| 1.3.1 Struktur | Tabel & form | — | Implementasi dengan `<table>`, `<th scope>`, `<label for>` |

---

## C. Prioritas tindak lanjut
1. Pasang modal konfirmasi + toast di Laporan Masuk, Keberatan, Detail OPD, Warga, Pengaturan (H1, H2).
2. Bilah aksi lengket di detail Laporan Masuk (H5).
3. Tampilan kosong per halaman & validasi form aktif (H3, H4).
4. Aksi massal Laporan Masuk/Daftar Aduan (H6).
5. Uji usability singkat dengan 3–5 orang (idealnya ASN/admin pemda) untuk memvalidasi temuan.
