# Arsitektur

## Gambaran sistem

```mermaid
flowchart LR
    B[Browser<br/>semua role] -->|halaman dan server action| N[Next.js di Vercel<br/>region Singapura]
    N -->|Drizzle| P[(Postgres + PostGIS<br/>Supabase Singapura)]
    N --> A[Supabase Auth]
    N --> S[Supabase Storage<br/>bucket privat]
    N -->|foto| G[Gemini API]
    P -->|pg_cron tiap 10 menit| N
    P -->|Realtime: notifikasi milik sendiri| B
    B --> M[OpenFreeMap<br/>ubin peta]
```

Frontend dan backend berada dalam satu aplikasi Next.js. Halaman memanggil fungsi server secara langsung, sehingga tidak ada REST API terpisah untuk kebutuhan internal. Role dan alur produk dijelaskan di [gambaran-produk.md](gambaran-produk.md).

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
    menunggu_cek_bukti --> selesai: sistem (lolos)
    menunggu_cek_bukti --> perlu_tinjau_bukti: sistem (AI ragu)
    menunggu_cek_bukti --> dikerjakan: sistem (cek gagal)
    perlu_tinjau_bukti --> selesai: admin
    perlu_tinjau_bukti --> foto_ulang: admin
    selesai --> selesai_terverifikasi: sistem (dinilai beres / masa tanggapan habis)
```

- Tabel transisi ada di `src/domain/status.ts`. Transisi di luar tabel ditolak dengan `TransisiTidakSahError`.
- Operator dan petugas tidak punya transisi ke `selesai`. Hanya sistem (bukti lolos) dan admin (setelah meninjau) yang bisa.
- Catatan wajib diisi saat operator mengembalikan disposisi dan saat admin memutuskan bukti yang diragukan AI.
- Penilaian "belum beres" tidak membuka kembali aduan lama. Sistem membuat aduan baru yang ditautkan ke aduan asal, sehingga riwayat keduanya tetap utuh.
- Enum `dibuka_kembali` masih ada di database untuk data lama, tetapi tidak ada transisi baru ke status itu.

## Pemeriksaan bukti

| Pemeriksaan | Dilakukan oleh | Aturan |
|---|---|---|
| Jarak foto ke titik aduan | Sistem | Maksimal 30 m |
| Akurasi GPS | Sistem | Maksimal 50 m |
| Diambil dari kamera HP | Sistem | Tanpa unggah dari galeri |
| Waktu | Sistem | Memakai jam server, bukan jam HP |
| Perbaikan terlihat | AI | Membandingkan foto sebelum dan sesudah, dengan ambang keyakinan 0,75 |

Nilai di atas adalah bawaan dan bisa diatur admin. Bila AI tidak tersedia, bukti disimpan dan diperiksa ulang oleh cron. Setelah tiga kali gagal, bukti diteruskan ke admin.

## Skor prioritas

Skor 0–100 dihitung dari empat faktor (`src/domain/prioritas.ts`):

| Faktor | Nilai 0–1 | Bobot bawaan |
|---|---|---|
| Keparahan k (1–5) | (k − 1) / 4 | 40 |
| Lokasi penting terdekat (sekolah, rumah sakit, jalan utama) | skor tambahan lokasi / 30, maksimal 1 | 20 |
| Jumlah pelapor n | min((n − 1) / 4, 1) | 20 |
| Umur aduan (hari) | min(hari / 14, 1) | 20 |

`skor = round(100 × Σ(bobot × faktor) / Σ bobot)`

Tingkat bawaan: Kritis ≥ 80, Tinggi ≥ 60, Sedang ≥ 40, Rendah < 40. Faktor lokasi hanya dihitung bila aduan berada di dalam radius pengaruh lokasi itu; bila ada beberapa, dipakai skor terbesar. Admin bisa mengubah bobot dan ambang tingkat di Pengaturan. Rincian poin tiap faktor ditampilkan di detail aduan.

## Laporan ulang dan titik rawan

- **Laporan ulang:** laporan baru dalam radius 20 m dari aduan sekategori yang selesai dalam 180 hari terakhir, atau hasil penilaian "belum beres". Laporan ini ditautkan ke aduan asal dan dihitung dalam kinerja OPD.
- **Titik rawan:** klaster minimal 3 aduan dalam jarak 50 m, dihitung dengan PostGIS `ST_ClusterDBSCAN`, ditambah peringkat kecamatan × kategori.

## Lapisan kode

```
src/
├── app/             Halaman, server action, dan route handler (Next.js)
├── components/      Komponen antarmuka per role dan komponen bersama
├── domain/          Aturan bisnis murni: status, skor, format. Tanpa I/O
├── server/
│   ├── auth.ts      Sesi pengguna dan penjaga role
│   ├── dal/         Akses data. Membatasi hasil sesuai role dari sesi
│   ├── ai/          Panggilan Gemini dan model cadangan
│   ├── lapor/       Proses kirim laporan
│   └── bukti/       Pemeriksaan dan pengiriman bukti
├── db/              Skema Drizzle dan koneksi
├── lib/             Utilitas dan client Supabase
└── proxy.ts         Penyegaran sesi dan redirect awal
```

Cakupan data ditegakkan di `src/server/dal/`: operator hanya melihat aduan OPD-nya, petugas hanya melihat aduan yang ditugaskan kepadanya, dan warga hanya melihat aduan dari laporannya sendiri. Aturan penulisannya ada di [aturan-coding.md](aturan-coding.md).

## Proses terjadwal

`pg_cron` memanggil `GET /api/cron/proses-ai` tiap 10 menit untuk menutup masa tanggapan yang habis, memproses ulang laporan dan bukti yang tertunda AI, serta mengirim pengingat batas waktu. Caranya ada di [panduan-setup.md](panduan-setup.md#cron-terjadwal-dari-database-pg_cron--pg_net).

## Keamanan

RLS aktif di semua tabel, kunci rahasia hanya ada di server, dan bucket foto bersifat privat. Penjelasan lengkap ada di [keamanan.md](keamanan.md).
