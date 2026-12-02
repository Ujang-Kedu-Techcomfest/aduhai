# Status Role Admin

Per 3 Desember 2026. Semua halaman admin (19 halaman + 6 tab Pengaturan) sudah dicek di desktop dan HP: tidak ada error konsol, tabel bisa digeser di HP, tidak ada halaman kosong.

## Sudah selesai

- Dasbor, Daftar Aduan, Detail Aduan, Verifikasi Bukti, Kinerja OPD, Log Aktivitas, Unduh data.
- OPD & Petugas (daftar, tambah, detail, edit, nonaktifkan), Petugas Lapangan, Warga (daftar, detail, tangguhkan).
- Pengaturan: Prioritas & Batas Waktu, Kategori, Wilayah (peta batas 16 kecamatan dari OpenStreetMap), Lokasi Penting, Verifikasi & Tanggapan, Notifikasi.
- Notifikasi di aplikasi dan browser: aduan baru, perubahan status, perpanjangan, lewat batas waktu, pengingat, ringkasan harian 07.00 (lewat cron `/api/cron/proses-ai`).
- Halaman 404 dan error (admin dan umum), Bantuan (FAQ), toast di atas-tengah.

## Belum selesai (di luar bagian admin)

| # | Yang tersisa | Jenis | Penanggung jawab |
|---|---|---|---|
| 1 | OTP (Daftarkan Warga, verifikasi nomor HP) | backend | Hamim |
| 2 | Pengiriman notifikasi lewat email dan WhatsApp | backend | Perlu akun layanan pengirim |
| 3 | Pengaturan "Izinkan unggah foto dari galeri" belum dipakai di form lapor warga | frontend warga | Diahdwi |
| 4 | Petugas belum punya kecamatan tugas, jadi peta Wilayah merah semua dan "OPD dengan petugas" 0 | data | Operator OPD mengisi kecamatan petugas |
| 5 | Toast baru belum dicek langsung dengan aksi simpan | cek visual | Siapa saja, cukup simpan di Pengaturan |

## Catatan teknis

- Koneksi Supabase pooler kadang macet (`active / ClientRead`) sehingga halaman lambat. Putuskan koneksi yang macet lewat `pg_terminate_backend`, lalu restart `npm run dev` bila perlu.
- Batas kecamatan ada di `scripts/data/batas-kecamatan.json` (© kontributor OpenStreetMap, ODbL) dan diisi otomatis oleh seed.
