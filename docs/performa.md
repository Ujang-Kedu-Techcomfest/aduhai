# Performa

Target: halaman publik mulai tampil di bawah 1 detik dari Indonesia pada versi yang sudah di-deploy.

## Aturan

1. **Server dan database di lokasi yang sama.** Vercel function di `sin1` (`vercel.json`), Supabase di Singapura. Jika berbeda benua, setiap query menambah ±200–300 ms.
2. **Query satu halaman dijalankan paralel.** Gunakan `Promise.all` untuk query yang tidak saling bergantung. Jangan menulis `await` berurutan untuk data yang bisa diambil bersamaan.
3. **Halaman publik di-cache.** Fungsi DAL publik memakai `"use cache"` + `cacheTag`. Saat status aduan berubah, panggil `revalidateTag` dengan tag yang sama, supaya halaman tetap segar tanpa dirender ulang di setiap request.
4. **Bagian yang lambat tidak menahan seluruh halaman.** Bungkus dengan `<Suspense>` dan tampilkan skeleton.
5. **Library berat dimuat hanya di halaman yang memakainya.** Peta (MapLibre), kamera, dan chart diimpor secara dinamis.
6. **Foto dikompres di browser sebelum diunggah.** Sisi terpanjang maksimal 1600 px, kualitas ±0,8, plus thumbnail untuk daftar.
7. **Statistik dihitung langsung, lalu di-cache.** Kinerja OPD, titik rawan, statistik publik, dan dashboard admin tidak memakai tabel ringkasan maupun `pg_cron` (spec §17): satu query teragregasi per fungsi dengan indeks yang tepat, lalu `"use cache"` + tag `aduan-publik` + `cacheLife("minutes")`. Setiap aksi atau cron yang mengubah data tampil memanggil `revalidateTag("aduan-publik", "max")`. Query berat dengan `ST_DWithin(geography)` harus diberi prefilter `&&` + `ST_Expand` pada kolom geometry agar memakai indeks GiST (tanpa itu: pindai seluruh tabel per baris).
8. **AI tidak menahan halaman.** Analisis Gemini berjalan setelah data disimpan. Hasilnya masuk lewat Realtime.

## Index database

- GiST pada setiap kolom `lokasi`.
- btree pada `aduan(status)`, `aduan(opd_id)`, `aduan(petugas_id)`, `laporan(pelapor_id)`, `aduan(dibuat_pada)`, `riwayat_status(ke, dibuat_pada)`, `riwayat_status(aduan_id)`.
- Belum ada indeks `aduan(target_selesai)`: `lewatBatas` memindai `aduan` (sekitar 10 ms pada 20.000 aduan); tambahkan indeks parsial bila tabel jauh lebih besar.

Sebelum menambah query baru yang memfilter atau mengurutkan kolom lain, cek dulu dengan `explain analyze` di Supabase Studio.

## Cara mengukur

TTFB (waktu sampai byte pertama), diukur 5 kali, lalu diambil median:

```bash
for i in 1 2 3 4 5; do curl -w "%{time_starttransfer}\n" -o /dev/null -s https://<url-deploy>/; done
```

Untuk LCP, gunakan Lighthouse di Chrome DevTools dengan profil mobile.

## Hasil pengukuran

| Tanggal | Halaman | TTFB median | LCP | Catatan |
|---|---|---|---|---|
| - | - | - | - | Belum di-deploy: project Supabase cloud (Singapura) dan Vercel belum disiapkan, jadi TTFB belum diukur |

## Pengukuran query lokal (sub-rencana 06)

`explain (analyze, buffers)` pada 20.000 aduan sintetis (dengan riwayat, bukti, laporan, tanggapan; dibuat di dalam transaksi yang di-rollback, jadi data lokal tidak berubah). Waktu = satu panggilan fungsi tanpa cache pada database lokal (tanpa jarak jaringan):

| Fungsi | Query | Waktu |
|---|---|---|
| `getStatistikPublik` | 1 | 239 ms |
| `listTitikRawan` | 1 | 38 ms |
| `listPeringkatWilayah` | 1 | 14 ms |
| `bacaPeringkatOpd(12)` (peringkat penuh) | 1 | 393 ms |
| `getTransparansiPublik(3)` | 1 | 188 ms |
| `getDashboardAdmin` 30 hari / semua waktu | 6 paralel | 272 / 524 ms |
| `listAduanPublik(6)`, `cariAduanPublik`, `listPetaPublik` | 1-2 | 5 / 8 / 11 ms |
| `bacaAduanCsv` 10.000 baris | 1 | 64 ms |
| `bacaRiwayatPekerjaan` operator 10.000 baris | 2 | 46 ms |

Temuan: deteksi laporan ganda (`kondisiDuplikat`, dipakai antrean laporan masuk dan dashboard) memakan 13,6 detik karena `ST_DWithin` pada cast geography tidak memakai indeks GiST; dengan prefilter `&&` + `ST_Expand` turun menjadi 79 ms. Statistik publik, peringkat, dan transparansi (180-400 ms) dipanggil lewat cache, jadi biayanya dibayar sekali per revalidasi. Tabel `aduan` dipindai penuh pada query ini; pada ratusan ribu aduan, pertimbangkan indeks tambahan atau memperpendek jendela. Keluaran rencana kueri lengkap dicatat di laporan Task 9.

Catatan lanjutan: `kinerjaOpdBulanIni` (beranda operator) kini membatasi perhitungan kinerja ke satu OPD di SQL (parameter `opdId` pada `bacaKinerjaMentah`), jadi tidak lagi menghitung semua OPD; hasilnya identik dengan perhitungan penuh (diuji).
