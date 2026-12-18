# Gambaran Produk

## Masalah

Laporan kerusakan fasilitas umum bisa ditutup oleh pihak yang mengerjakannya, tanpa bukti bahwa perbaikannya benar-benar terjadi. Warga tidak tahu laporannya sampai di mana, dan satu kerusakan yang dilaporkan banyak orang menumpuk menjadi banyak tiket terpisah.

Latar belakang lengkap dengan data dan rujukan jurnal ada di [README](../README.md#latar-belakang).

## Solusi

ADUHAI membuat penutupan aduan tidak bisa dilakukan sepihak:

1. **Lapor dengan foto.** AI membantu mengisi kategori, jenis kerusakan, tingkat keparahan, dan deskripsi.
2. **Satu kerusakan, satu aduan.** Laporan di titik yang sama (radius 20 m) digabung. Makin banyak pelapor, makin tinggi prioritasnya.
3. **Perbaikan wajib dibuktikan.** Petugas memotret langsung dari kamera HP di lokasi. Sistem memeriksa jarak dan waktu, AI membandingkan foto sebelum dan sesudah.
4. **Dinas tidak bisa menutup sendiri.** Status Selesai hanya keluar dari sistem (bukti lolos) atau admin (setelah meninjau).
5. **Warga punya suara terakhir.** Pelapor menilai hasilnya. Bila belum beres, laporan ulang dibuat dan tercatat di kinerja dinas.
6. **Terbuka untuk publik.** Peta aduan, statistik, dan kinerja dinas bisa dilihat tanpa login.

## Kaitan dengan SDG 16

| Target SDG 16 | Penerapan di ADUHAI |
|---|---|
| 16.6 Lembaga yang efektif, akuntabel, dan transparan | Riwayat status yang tidak bisa diubah, bukti foto wajib, papan kinerja dinas terbuka |
| 16.7 Pengambilan keputusan yang responsif dan partisipatif | Dukungan warga menaikkan prioritas, pelapor menilai hasil perbaikan |
| 16.10 Akses publik terhadap informasi | Peta, detail aduan, dan statistik bisa dibuka siapa saja |

## Pengguna

| Role | Perangkat utama | Tugas |
|---|---|---|
| **Publik** (tanpa login) | HP dan desktop | Melihat peta, detail aduan, statistik, dan kinerja dinas |
| **Warga** | HP dan desktop | Melapor, mendukung laporan yang sudah ada, memantau, menilai hasil |
| **Admin Kota** | Desktop | Memverifikasi laporan, menggabung duplikat, meneruskan ke dinas, meninjau bukti yang meragukan |
| **Operator OPD** | Desktop | Menerima tugas, menugaskan petugas, mengajukan perpanjangan, mengelola tim |
| **Petugas Lapangan** | HP | Mengerjakan tugas, mengirim foto bukti, melaporkan kendala |

OPD (Organisasi Perangkat Daerah) adalah dinas pelaksana. Contoh datanya: Dinas Pekerjaan Umum, Perhubungan, Lingkungan Hidup, Perumahan dan Kawasan Permukiman, serta Penataan Ruang.

## Alur utama

```mermaid
flowchart TD
    W[Warga memotret kerusakan] --> AI1[AI membantu mengisi laporan]
    AI1 --> DUP{Ada aduan serupa<br/>dalam 20 m?}
    DUP -->|Ya, sama| DUK[Dukung aduan itu]
    DUP -->|Tidak| BARU[Aduan baru]
    BARU --> ADM{Admin memverifikasi}
    ADM -->|Ditolak, dengan alasan| TOLAK[Ditolak]
    ADM -->|Disposisi| OPD[Operator OPD menugaskan petugas]
    OPD -->|Salah dinas, dikembalikan| ADM
    OPD --> KERJA[Petugas mengerjakan]
    KERJA --> BUKTI[Foto bukti dari kamera di lokasi]
    BUKTI --> CEK{Cek sistem dan AI}
    CEK -->|Gagal| KERJA
    CEK -->|AI ragu| TINJAU{Admin meninjau}
    TINJAU -->|Foto ulang| BUKTI
    TINJAU -->|Disahkan| SEL[Selesai]
    CEK -->|Lolos| SEL
    SEL --> NILAI{Pelapor menilai<br/>dalam 14 hari}
    NILAI -->|Sudah beres, atau masa habis| SV[Selesai Terverifikasi]
    NILAI -->|Belum beres| ULANG[Laporan ulang]
    ULANG --> ADM
```

Rincian status dan siapa yang boleh mengubahnya ada di [arsitektur.md](arsitektur.md#status-aduan).

## Fitur per role

### Publik
- Beranda dengan ringkasan data, pencarian aduan, dan aduan terbaru
- Peta dan daftar aduan dengan filter status, kategori, dan kecamatan
- Detail aduan beserta tahap penanganannya
- Statistik: waktu respons, persentase selesai terverifikasi, titik rawan, dan peringkat dinas

### Warga
- Daftar dengan email dan kode OTP, atau dengan akun Google
- Lapor dalam tiga langkah: foto, isi laporan, analisis dan kirim. Bila AI tidak tersedia, laporan tetap bisa diisi manual
- Dukung laporan orang lain ("Saya juga mengalami")
- Laporanku: status, timeline, dan foto sebelum-sesudah
- Menilai hasil perbaikan dengan bintang, atau melapor ulang bila belum beres
- Notifikasi langsung di aplikasi

### Admin Kota
- Dashboard per periode dan daftar pekerjaan yang menunggu tindakan
- Laporan Masuk: antrean berurut skor prioritas, koreksi hasil AI, gabung duplikat, tolak, disposisi
- Daftar Aduan dalam bentuk tabel dan peta
- Verifikasi Bukti: mengesahkan atau meminta foto ulang, dengan catatan wajib
- Kinerja OPD, Log Aktivitas, unduh CSV
- Kelola OPD, akun dinas, dan warga, termasuk penghapusan data pribadi atas permintaan
- Pengaturan bobot prioritas, batas waktu, kategori, dan lokasi penting

### Operator OPD
- Tugas Masuk: menerima dan menugaskan, atau mengembalikan bila salah dinas
- Tugas Aktif, Perlu Tindak Lanjut, dan Peta Tugas
- Pengajuan perpanjangan batas waktu ke admin
- Tim Petugas: akun petugas dinasnya sendiri
- Kinerja OPD dan Riwayat Pekerjaan

### Petugas Lapangan
- Daftar tugas berurut prioritas, peta, dan navigasi ke lokasi
- Foto bukti dari kamera HP, dengan pemeriksaan jarak dan akurasi GPS
- Hasil pemeriksaan: lolos, perlu ditinjau admin, atau foto ulang
- Laporan kendala ke operator

## Aturan bisnis

| Aturan | Nilai bawaan |
|---|---|
| Radius laporan dianggap satu titik | 20 m |
| Jarak maksimal foto bukti dari lokasi | 30 m |
| Masa penilaian warga setelah selesai | 14 hari |
| Laporan baru dihitung sebagai laporan ulang | Kategori dan titik sama, 180 hari sejak selesai |
| Titik rawan | Minimal 3 aduan berjarak 50 m |
| Batas laporan per warga | 10 per jam |
| Analisis AI per warga | 20 per hari |

- **Tidak ada tombol hapus aduan.** Setiap perubahan status tercatat dan tidak bisa diubah, termasuk oleh admin.
- **Kinerja dinas dihitung otomatis** dari riwayat aduan dan tidak bisa disunting manual.
- **Batas waktu** mulai saat disposisi dan kembali dihitung ulang bila disposisi dikembalikan.

## Batas kemampuan AI

AI menilai apakah perbaikan terlihat pada foto, bukan menjamin keaslian foto. Keaslian dijaga oleh pemeriksaan sistem: foto dari kamera langsung, jarak GPS, dan waktu server. Keputusan yang meragukan selalu diteruskan ke admin, dan warga tetap bisa menyatakan hasilnya belum beres.
