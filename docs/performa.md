# Performa

Target: halaman publik mulai tampil di bawah 1 detik dari Indonesia pada versi yang sudah di-deploy.

## Aturan

1. **Server dan database di lokasi yang sama.** Vercel function di `sin1` (`vercel.json`), Supabase di Singapura. Jika berbeda benua, setiap query menambah ±200–300 ms.
2. **Query satu halaman dijalankan paralel.** Gunakan `Promise.all` untuk query yang tidak saling bergantung. Jangan menulis `await` berurutan untuk data yang bisa diambil bersamaan.
3. **Halaman publik di-cache.** Fungsi DAL publik memakai `"use cache"` + `cacheTag`. Saat status aduan berubah, panggil `revalidateTag` dengan tag yang sama, supaya halaman tetap segar tanpa dirender ulang di setiap request.
4. **Bagian yang lambat tidak menahan seluruh halaman.** Bungkus dengan `<Suspense>` dan tampilkan skeleton.
5. **Library berat dimuat hanya di halaman yang memakainya.** Peta (MapLibre), kamera, dan chart diimpor secara dinamis.
6. **Foto dikompres di browser sebelum diunggah.** Sisi terpanjang maksimal 1600 px, kualitas ±0,8, plus thumbnail untuk daftar.
7. **Statistik berat dihitung terjadwal.** Kinerja OPD dan titik rawan disimpan di tabel ringkasan yang diperbarui `pg_cron`, bukan dihitung ulang setiap request.
8. **AI tidak menahan halaman.** Analisis Gemini berjalan setelah data disimpan. Hasilnya masuk lewat Realtime.

## Index database

- GiST pada setiap kolom `lokasi`.
- btree pada `aduan(status)`, `aduan(opd_id)`, `aduan(petugas_id)`, `laporan(pelapor_id)`.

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
