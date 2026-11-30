# Arsitektur

## Role

| Role | Perangkat | Bisa melakukan |
|---|---|---|
| Publik (tanpa login) | Desktop/HP | Lihat landing, peta aduan, detail aduan publik, statistik, papan transparansi |
| Warga | HP/desktop | Lapor, dukung laporan yang sudah ada ("Saya juga mengalami"), pantau laporan sendiri, menilai hasil perbaikan |
| Admin | Desktop | Verifikasi laporan masuk, gabung laporan ganda, disposisi ke OPD, putuskan sengketa, kelola OPD dan akun operator, atur pengaturan |
| Operator OPD | Desktop | Terima aduan dan tugaskan ke petugas, kembalikan disposisi, kelola akun petugas OPD-nya, ajukan perpanjangan |
| Petugas Lapangan | HP | Lihat tugas, ambil foto bukti di lokasi, foto ulang bila diminta |

Hanya ada satu tingkat admin. Akun petugas dibuat oleh operator OPD masing-masing, bukan oleh admin.

## Alur aduan

1. Warga memotret kerusakan dari kamera. GPS terisi otomatis.
2. Gemini mengisi kategori, jenis kerusakan, keparahan 1–5, dan deskripsi. Foto yang tidak relevan ditolak.
3. Jika ada aduan aktif dalam radius 20 m, warga ditawari untuk mendukung aduan itu, bukan membuat aduan baru.
4. Admin memverifikasi lalu mendisposisikan aduan ke OPD.
5. Operator OPD menerima aduan dan menugaskannya ke petugas.
6. Petugas mengirim foto bukti dari kamera. Sistem memeriksa jarak (≤ 30 m), memastikan foto dari kamera langsung, dan mencatat waktu server. Setelah itu Gemini membandingkan foto sebelum dan sesudah.
7. Jika lolos, status menjadi `selesai` dan warga punya 14 hari untuk menilai. Hanya pelapor yang menilai. "Beres" dari pelapor utama menutup aduan (`selesai_terverifikasi`); "belum beres" (alasan wajib, foto opsional) membuat aduan baru untuk kerusakan yang sama, sedangkan aduan lama tetap `selesai`. Tanpa "belum beres" sampai masa habis, cron menutupnya otomatis. Tidak ada buka kembali (spec §16).

Operator dan petugas tidak pernah bisa mengubah status menjadi `selesai` secara langsung. Hanya sistem (setelah bukti lolos) atau admin (setelah meninjau) yang bisa.

## Status aduan

```mermaid
stateDiagram-v2
    [*] --> menunggu_verifikasi: sistem
    menunggu_verifikasi --> didisposisikan: admin
    menunggu_verifikasi --> ditolak: admin
    didisposisikan --> dikerjakan: operator (tugaskan petugas)
    didisposisikan --> menunggu_verifikasi: operator (kembalikan)
    dikerjakan --> menunggu_cek_bukti: petugas
    foto_ulang --> menunggu_cek_bukti: petugas
    dibuka_kembali --> menunggu_cek_bukti: petugas
    menunggu_cek_bukti --> selesai: sistem (lolos)
    menunggu_cek_bukti --> perlu_tinjau_bukti: sistem (AI ragu)
    menunggu_cek_bukti --> dikerjakan: sistem (cek gagal)
    perlu_tinjau_bukti --> selesai: admin
    perlu_tinjau_bukti --> foto_ulang: admin
    selesai --> selesai_terverifikasi: sistem (penilaian pelapor utama / masa tanggapan habis)
```

Tabel transisi di kode: `src/domain/status.ts`. Transisi yang tidak ada di tabel ditolak dengan `TransisiTidakSahError`.

Catatan wajib (`catatanWajib` di file yang sama, ditegakkan `ubahStatusAduan` dengan `CatatanWajibError`): operator yang mengembalikan disposisi (alasan wajib) dan admin yang memutuskan bukti yang diragukan AI, yaitu transisi keluar dari `perlu_tinjau_bukti`. Tidak ada lagi transisi baru ke `dibuka_kembali` (spec §16); baris lama berstatus itu masih bisa diselesaikan petugas.

## Skor prioritas

Skor 0–100 dihitung dari empat faktor:

| Faktor | Nilai 0–1 | Bobot bawaan |
|---|---|---|
| Keparahan k (1–5) | (k − 1) / 4 | 40 |
| Dekat lokasi penting (sekolah, rumah sakit, jalan utama) | 1 atau 0 | 20 |
| Jumlah pelapor n | min((n − 1) / 4, 1) | 20 |
| Umur aduan (hari) | min(hari / 14, 1) | 20 |

`skor = round(100 × Σ(bobot × faktor) / Σ bobot)`. Tingkat: Kritis ≥ 80, Tinggi ≥ 60, Sedang ≥ 40, Rendah < 40. Bobot bisa diubah admin di tabel `pengaturan`.

## Pengganti garansi: titik rawan

Fitur garansi 6 bulan dihapus. Sebagai gantinya, sistem mencatat:

- **Laporan ulang**: laporan baru dalam radius 20 m dari aduan berkategori sama yang sudah selesai dalam 180 hari terakhir. Laporan ini ditautkan ke aduan lama dan masuk ke kinerja OPD.
- **Titik rawan**: klaster minimal 3 aduan dalam jarak 50 m (PostGIS `ST_ClusterDBSCAN`), plus peringkat kecamatan × kategori. Hasilnya dihitung ulang terjadwal dan ditampilkan sebagai heatmap.

## Lapisan kode

```
src/
├── app/             Halaman dan server action (Next.js). Tidak boleh query database langsung.
├── domain/          Aturan bisnis murni: status, skor prioritas, format kode. Tanpa I/O.
├── server/
│   ├── auth.ts      Sesi pengguna dan guard role
│   ├── dal/         Satu-satunya tempat query database. Fungsi yang membaca data per role menerima sesi dan membatasi hasilnya sendiri. Pengecualian: `cariAduanDalamRadius` (tidak dibatasi role, untuk cek duplikat), `listAduanPublik`/`listAduanPublikTanpaCache` (data publik), `bacaProfil` (internal auth).
│   └── ai/          Panggilan Gemini (direncanakan)
├── db/              Skema Drizzle dan koneksi
└── lib/supabase/    Client Supabase untuk Auth, Storage, Realtime
```

Contoh cakupan data di DAL: operator hanya melihat aduan milik OPD-nya, petugas hanya melihat aduan yang ditugaskan kepadanya, dan warga hanya melihat aduan dari laporannya sendiri.

## Keamanan

- RLS aktif di semua tabel `public`. Tanpa policy, artinya semua akses lewat API Supabase dengan publishable key ditolak. Pengecualian: `notifikasi` bisa dibaca pemiliknya untuk Realtime. Direncanakan (sub-rencana 07): publication Realtime untuk `notifikasi` belum disiapkan.
- Kunci Gemini dan secret key Supabase hanya ada di server.
- Foto publik ditampilkan dari versi yang wajah dan pelat nomornya sudah diburamkan.
- Setiap perubahan status tercatat di `riwayat_status`. Catatan ini hanya bisa ditambah, tidak bisa diubah, dan dipakai juga sebagai log aktivitas.
