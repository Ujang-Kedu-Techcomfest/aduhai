<div align="center">

<img src="docs/gambar/logo.png" alt="Logo ADUHAI" width="140" />

# ADUHAI

### Aduan & Hasil Analisis Infrastruktur

Lapor kerusakan fasilitas umum, pantau sampai perbaikannya terbukti tuntas.

[![Live Demo](https://img.shields.io/badge/Live_Demo-Buka_Aplikasi-0f2c59?style=for-the-badge)](https://aduhai-tawny.vercel.app)
[![Video Demo](https://img.shields.io/badge/Video_Demo-Tonton-1d4ed8?style=for-the-badge)](https://drive.google.com/file/d/1m-qA9MVZ-futSaQ6BX4y9nOx4gaVOx5g/view)
[![Lisensi MIT](https://img.shields.io/badge/Lisensi-MIT-e8590c?style=for-the-badge)](LICENSE)

**Web Application, TechComFest 2027**<br/>
Sub-tema Smart Governance & Public Service (SDG 16)

</div>

---

## Daftar Isi

- [Tim Developer](#tim-developer)
- [Tentang Proyek](#tentang-proyek)
- [Fitur Unggulan](#fitur-unggulan)
- [Demo dan Screenshot](#demo-dan-screenshot)
- [Teknologi](#teknologi)
- [Arsitektur Sistem](#arsitektur-sistem)
- [Instalasi dan Setup](#instalasi-dan-setup)
- [Penggunaan](#penggunaan)
- [Testing](#testing)
- [Dokumentasi](#dokumentasi)
- [Daftar Pustaka](#daftar-pustaka)
- [Lisensi](#lisensi)

---

## Tim Developer

| Nama | Peran | GitHub |
|---|---|---|
| **Muhammad Rafa Enrico** | Full Stack Developer | [@RafaEnricoo](https://github.com/RafaEnricoo) |
| **Rajaba Hamim Maududi** | Full Stack Developer | [@Hamim688](https://github.com/Hamim688) |
| **Diah Dwi Astuti** | Full Stack Developer | [@Diahdwi](https://github.com/Diahdwi) |

---

## Tentang Proyek

### Latar belakang

Jalan, drainase, dan penerangan jalan dipakai warga setiap hari, sehingga kerusakannya langsung terasa. Menurut data Badan Pusat Statistik yang dikutip Databoks, sekitar 33% jalan kabupaten/kota di Indonesia, atau 142.548 km dari 432.294 km, berada dalam kondisi rusak berat pada 2024 [[1]](#daftar-pustaka). Padahal, Undang-Undang Nomor 22 Tahun 2009 Pasal 24 mewajibkan penyelenggara jalan segera memperbaiki jalan rusak yang dapat mengakibatkan kecelakaan [[2]](#daftar-pustaka). Di Kota Semarang, pemerintah kota menerima 781 aduan jalan rusak hanya dalam periode Januari hingga 21 Juli 2026 [[3]](#daftar-pustaka).

Kanal untuk mengadu sebenarnya sudah tersedia dan makin banyak dipakai. Pengaduan melalui SP4N-LAPOR! naik dari sekitar 33 ribu pada 2021 menjadi sekitar 73 ribu pada 2025, dengan tingkat penyelesaian yang disebut mencapai 97%. Infrastruktur jalan termasuk persoalan yang banyak dilaporkan [[4]](#daftar-pustaka). Namun, angka penyelesaian yang tinggi belum tentu berarti kerusakannya sudah diperbaiki. Iskandar mengkaji lima belas artikel jurnal dan menyimpulkan bahwa tingkat balasan yang tinggi tidak membuktikan masalahnya telah hilang. Salah satu studi yang dikajinya, di Kota Padang, melaporkan 98,1% aduan selesai dalam 17 hari kerja, tetapi penutupan di sistem tidak selalu sesuai dengan penyelesaian di lapangan. Kajian itu menyarankan agar tindakan dibuktikan dan kasus yang masih dipersoalkan warga dibuka kembali [[5]](#daftar-pustaka).

Masalah serupa pernah ditemukan di Semarang. Evaluasi terhadap kanal Lapor Hendi mengutip uji 21 pengaduan oleh Pattiro pada 2017: hanya 9,5% yang ditanggapi dengan tindak lanjut, sedangkan 38% ditanggapi tanpa tindak lanjut. Salah satu rekomendasi penelitian tersebut adalah perlunya bukti bahwa pengaduan telah diselesaikan, misalnya berupa gambar [[6]](#daftar-pustaka). Temuan ini berasal dari beberapa tahun lalu dan tidak menggambarkan layanan Semarang saat ini, tetapi menunjukkan kebutuhan yang menjadi dasar rancangan ADUHAI.

Bukti visual dan tanggapan yang nyata juga berpengaruh pada partisipasi warga. Di Boston, pengguna aplikasi layanan kota yang menerima foto pengerjaan laporannya mengirim 60% lebih banyak laporan selama 13 bulan berikutnya dibanding pengguna yang tidak menerimanya [[7]](#daftar-pustaka). Pada platform Fix My Street, pengalaman pertama yang berhasil berkaitan dengan kenaikan 57% peluang warga melapor lagi [[8]](#daftar-pustaka). Sebaliknya, pengawasan warga saja tidak cukup. Eksperimen pada lebih dari 600 proyek jalan desa di Indonesia menunjukkan bahwa kepastian audit menurunkan selisih pengeluaran sekitar 8 poin persentase, sedangkan penambahan partisipasi warga berdampak kecil secara keseluruhan [[9]](#daftar-pustaka).

Dari uraian tersebut terlihat satu celah: warga sudah bisa melapor, tetapi status "selesai" belum selalu disertai bukti yang dapat diperiksa dan penilaian dari pelapor. ADUHAI dirancang untuk mengisi celah itu dengan menggabungkan bukti foto di lokasi, pemeriksaan oleh sistem dan admin, serta penilaian warga.

### Rumusan masalah

1. Bagaimana memastikan aduan yang berstatus selesai benar-benar disertai bukti perbaikan di lokasi?
2. Bagaimana mencegah satu kerusakan yang dilaporkan banyak warga menumpuk menjadi banyak aduan terpisah, sekaligus menjadikannya dasar prioritas?
3. Bagaimana memberi warga peran dalam menilai hasil perbaikan dan mengawasi kinerja dinas?

### Tujuan

1. Membangun alur penanganan aduan yang tidak bisa ditutup sepihak oleh dinas pelaksana.
2. Menggabungkan laporan pada titik yang sama dan mengurutkannya dengan skor prioritas yang terbuka.
3. Menyediakan penilaian hasil oleh pelapor serta peta, statistik, dan kinerja dinas yang bisa dilihat publik.

### Solusi

| Temuan | Jawaban ADUHAI |
|---|---|
| Aduan ditutup tanpa kepastian perbaikan [[5]](#daftar-pustaka) | Status selesai hanya keluar dari sistem setelah bukti lolos, atau dari admin setelah meninjau bukti |
| Perlu bukti penyelesaian berupa gambar [[6]](#daftar-pustaka) | Petugas memotret langsung di lokasi, maksimal 30 m dari titik aduan. AI membandingkan foto sebelum dan sesudah |
| Melihat pengerjaan mendorong warga terlibat [[7]](#daftar-pustaka) [[8]](#daftar-pustaka) | Pelapor melihat tahap dan foto hasilnya, lalu menerima notifikasi |
| Pengawasan warga perlu didampingi pemeriksaan resmi [[9]](#daftar-pustaka) | Pemeriksaan sistem dan admin berjalan bersama penilaian warga |
| Kasus yang dipersoalkan perlu dibuka kembali [[5]](#daftar-pustaka) | Penilaian "belum beres" membuat laporan ulang yang tercatat di kinerja dinas |

**Dinas tidak punya tombol "Selesai".** Alurnya seperti ini:

```mermaid
flowchart LR
    A[Warga melapor<br/>dengan foto] --> B[Admin memverifikasi<br/>dan meneruskan]
    B --> C[Dinas menugaskan<br/>petugas]
    C --> D[Petugas mengirim<br/>foto bukti di lokasi]
    D --> E{Cek sistem<br/>dan AI}
    E -->|Lolos| F[Selesai]
    E -->|AI ragu| G[Admin meninjau]
    E -->|Gagal| C
    G -->|Disahkan| F
    G -->|Foto ulang| D
    F --> H{Warga menilai}
    H -->|Beres| I[Selesai Terverifikasi]
    H -->|Belum beres| B
```

### Kaitan dengan SDG 16

| Target | Penerapan di ADUHAI |
|---|---|
| **16.6** Lembaga yang efektif, akuntabel, dan transparan | Riwayat status tidak bisa diubah, bukti foto wajib, kinerja dinas terbuka |
| **16.7** Keputusan yang responsif dan partisipatif | Dukungan warga menaikkan prioritas, pelapor menilai hasil perbaikan |
| **16.10** Akses publik terhadap informasi | Peta, detail aduan, dan statistik bisa dibuka tanpa login |

### Pengguna

| Role | Tugas |
|---|---|
| **Publik** (tanpa login) | Melihat peta, detail aduan, statistik, dan kinerja dinas |
| **Warga** | Melapor, mendukung laporan yang sudah ada, memantau, menilai hasil |
| **Admin Kota** | Memverifikasi laporan, menggabung duplikat, meneruskan ke dinas, meninjau bukti |
| **Operator OPD** (dinas) | Menerima tugas, menugaskan petugas, mengajukan perpanjangan waktu |
| **Petugas Lapangan** | Mengerjakan tugas dan mengirim foto bukti lewat HP |

Data contoh memakai wilayah Kota Semarang.

---

## Fitur Unggulan

| Fitur | Penjelasan |
|---|---|
| **Lapor dengan foto, dibantu AI** | Gemini membantu mengisi kategori, jenis kerusakan, tingkat keparahan, dan deskripsi. Bila AI tidak tersedia, laporan tetap bisa diisi manual. |
| **Satu kerusakan, satu aduan** | Laporan serupa dalam radius 20 m digabung. Makin banyak pelapor, makin tinggi prioritasnya. |
| **Bukti perbaikan berlapis** | Foto langsung dari kamera HP, maksimal 30 m dari titik aduan, memakai waktu server. AI lalu membandingkan foto sebelum dan sesudah. |
| **Skor prioritas terbuka** | Skor 0–100 dari keparahan, lokasi penting terdekat, jumlah pelapor, dan umur aduan. Rinciannya bisa dilihat. |
| **Warga punya suara terakhir** | Pelapor menilai hasil dalam 14 hari. Bila belum beres, laporan ulang dibuat dan tercatat di kinerja dinas. |
| **Papan publik** | Peta aduan, statistik, titik rawan, dan peringkat dinas terbuka untuk siapa saja. |

Fitur lain: notifikasi langsung di aplikasi, login Google untuk warga, pengingat batas waktu otomatis, log aktivitas, unduh CSV, dan aplikasi bisa dipasang di HP (PWA).

> AI menilai apakah perbaikan terlihat pada foto, bukan menjamin keaslian foto. Hasil yang meragukan selalu diteruskan ke admin.

---

## Demo dan Screenshot

| | Tautan |
|---|---|
| **Aplikasi** | [aduhai-tawny.vercel.app](https://aduhai-tawny.vercel.app) |
| **Video demo** | [Tonton di Google Drive](https://drive.google.com/file/d/1m-qA9MVZ-futSaQ6BX4y9nOx4gaVOx5g/view) |

Papan publik bisa langsung dibuka tanpa akun. Screenshot di bawah memakai data contoh.

#### 1. Beranda publik

<div align="center">
  <img src="docs/gambar/1-beranda.webp" alt="Beranda publik ADUHAI dengan peta titik aduan" width="800" />
  <p><em>Ringkasan layanan dan titik aduan di Kota Semarang, terbuka tanpa login.</em></p>
</div>

#### 2. Peta aduan

<div align="center">
  <img src="docs/gambar/2-peta.webp" alt="Peta sebaran aduan dan daftar aduan" width="800" />
  <p><em>Sebaran aduan dengan filter daerah, kategori, status, dan waktu.</em></p>
</div>

#### 3. Laporan masuk (Admin)

<div align="center">
  <img src="docs/gambar/3-laporan-masuk.webp" alt="Antrean laporan masuk di halaman admin" width="800" />
  <p><em>Antrean berurut skor prioritas, lengkap dengan foto, titik pelapor pendukung, dan hasil analisis AI.</em></p>
</div>

#### 4. Verifikasi bukti (Admin)

<div align="center">
  <img src="docs/gambar/4-verifikasi-bukti.webp" alt="Perbandingan foto sebelum dan sesudah perbaikan" width="800" />
  <p><em>Bukti yang diragukan AI ditinjau admin dengan membandingkan foto sebelum dan sesudah.</em></p>
</div>

#### 5. Portal dinas (Operator OPD)

<div align="center">
  <img src="docs/gambar/5-portal-opd.webp" alt="Beranda portal dinas" width="800" />
  <p><em>Tugas yang harus didahulukan dan yang melewati batas waktu.</em></p>
</div>

#### 6. Statistik terbuka

<div align="center">
  <img src="docs/gambar/6-statistik.webp" alt="Halaman statistik penanganan aduan" width="800" />
  <p><em>Tingkat penyelesaian, waktu respons, dan laporan ulang yang bisa dilihat publik.</em></p>
</div>

#### 7. Tampilan HP untuk warga dan petugas

<div align="center">
  <img src="docs/gambar/7-hp-lapor.webp" alt="Form lapor warga di HP" width="250" />
  <img src="docs/gambar/8-hp-petugas.webp" alt="Beranda petugas lapangan di HP" width="250" />
  <img src="docs/gambar/9-hp-peta-tugas.webp" alt="Peta tugas petugas di HP" width="250" />
  <p><em>Dari kiri: form lapor warga, beranda petugas, dan peta tugas petugas.</em></p>
</div>

---

## Teknologi

| Bagian | Pilihan | Alasan |
|---|---|---|
| Framework | **Next.js 16**, **React 19**, TypeScript 5 | Frontend dan backend dalam satu aplikasi dan satu deploy |
| Tampilan | **Tailwind CSS 4**, Motion, Lucide | Gaya konsisten dan ringan |
| Database | **PostgreSQL + PostGIS** (Supabase) | Hitungan jarak, duplikat, dan titik rawan langsung di database |
| ORM | **Drizzle ORM** | Query bertipe yang bisa digabung dengan fungsi PostGIS |
| Auth, file, realtime | **Supabase** | Login, penyimpanan foto privat, notifikasi langsung |
| AI | **Google Gemini** | Analisis foto laporan dan perbandingan bukti, dengan model cadangan |
| Peta | **MapLibre GL + OpenFreeMap** | Terbuka dan tidak butuh kunci API |
| Validasi | **Zod 4** | Memeriksa input pengguna dan keluaran AI |
| Penjadwalan | **pg_cron + pg_net** | Proses berkala dari database |
| Testing | **Vitest 5** | Unit test dan integration test |
| Hosting | **Vercel** dan **Supabase**, region Singapura | Dekat dengan pengguna di Indonesia |

Penjelasan lengkap ada di [tech-stack.md](docs/tech-stack.md).

---

## Arsitektur Sistem

```mermaid
flowchart LR
    B[Browser<br/>semua role] -->|halaman dan server action| N[Next.js di Vercel]
    N -->|Drizzle| P[(Postgres + PostGIS<br/>Supabase)]
    N --> A[Supabase Auth]
    N --> S[Supabase Storage<br/>bucket privat]
    N -->|foto| G[Gemini API]
    P -->|pg_cron tiap 10 menit| N
    P -->|notifikasi realtime| B
    B --> M[OpenFreeMap<br/>ubin peta]
```

Pokok keamanannya: hak akses tiap role dicek di server, Row Level Security aktif di semua tabel, foto disimpan di bucket privat, dan riwayat status tidak bisa diubah. Rinciannya ada di [keamanan.md](docs/keamanan.md).

### Struktur folder

```
aduhai/
├── docs/                 Dokumentasi lengkap
├── public/               Aset statis dan ikon PWA
├── scripts/              Pengisian data contoh (seed)
├── supabase/migrations/  Migrasi database
├── tests/integration/    Integration test
└── src/
    ├── app/              Halaman, server action, route handler
    ├── components/       Komponen antarmuka per role
    ├── domain/           Aturan bisnis murni: status, skor, format
    ├── server/           Auth, akses data (dal), AI, proses lapor dan bukti
    ├── db/               Skema Drizzle dan koneksi
    └── lib/              Utilitas dan client Supabase
```

---

## Instalasi dan Setup

### Kebutuhan

- **Node.js** 22.12 atau lebih baru
- **Docker** (untuk Supabase lokal)
- **Git**
- **API key Gemini** dari [Google AI Studio](https://aistudio.google.com/apikey) (opsional, tanpa ini laporan diisi manual)

### 1. Clone repository

```bash
git clone https://github.com/Ujang-Kedu-Techcomfest/aduhai.git
cd aduhai
```

### 2. Pasang dependensi

```bash
npm install
```

### 3. Nyalakan Supabase lokal

```bash
npm run db:start          # pertama kali agak lama karena mengunduh image Docker
npx supabase status       # catat API URL, Publishable key, dan Secret key
```

### 4. Isi environment variable

```bash
cp .env.example .env.local
```

Isi `.env.local` dengan nilai dari `supabase status`:

| Variabel | Wajib di lokal | Isi |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Ya | API URL, biasanya `http://127.0.0.1:54321` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Ya | Publishable key |
| `SUPABASE_SECRET_KEY` | Ya | Secret key, hanya untuk server dan seed |
| `DATABASE_URL` | Ya | `postgresql://postgres:postgres@127.0.0.1:54322/postgres` |
| `GEMINI_API_KEY` | Tidak | API key Gemini |
| `GEMINI_MODEL`, `GEMINI_MODEL_CADANGAN` | Tidak | Model utama dan cadangan, sudah ada nilai bawaan |
| `CRON_SECRET` | Tidak | Rahasia endpoint cron, wajib di produksi |
| `NEXT_PUBLIC_SITE_URL` | Tidak | `http://localhost:3000` |
| `DEMO_PASSWORD` | Tidak | Password akun contoh. Kosong berarti memakai bawaan lokal |

Jangan commit `.env.local`.

### 5. Siapkan database

```bash
npm run db:reset          # migrasi + data contoh Kota Semarang
```

Perintah ini menghapus isi database **lokal** lalu mengisinya dari awal. Untuk mengisi data contoh tanpa menghapus, pakai `npm run seed`.

### 6. Jalankan

```bash
npm run dev
```

Buka <http://localhost:3000>. Supabase Studio lokal ada di <http://127.0.0.1:54323>.

### Akun contoh (lokal)

Akun berikut dibuat oleh seed untuk pengembangan di laptop. Passwordnya diambil dari `DEMO_PASSWORD`, atau bawaan lokal di `scripts/akun-demo.ts`.

| Role | Email |
|---|---|
| Warga | `warga@demo.aduhai.id` |
| Admin | `admin@demo.aduhai.id` |
| Operator OPD (Dinas Pekerjaan Umum) | `operator.dpu@demo.aduhai.id` |
| Petugas (Dinas Pekerjaan Umum) | `petugas.dpu@demo.aduhai.id` |

Password untuk aplikasi yang sudah online tidak dicantumkan di repository publik.

Cara deploy, login Google, cron, dan statistik pengunjung ada di [panduan-setup.md](docs/panduan-setup.md).

---

## Penggunaan

### Perintah

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Server pengembangan |
| `npm run build` | Build produksi. Database harus menyala karena beranda membaca data saat build |
| `npm run start` | Menjalankan hasil build |
| `npm run lint` | Pemeriksaan ESLint |
| `npm run typecheck` | Pemeriksaan tipe TypeScript |
| `npm run seed` | Mengisi data contoh tanpa menghapus data |

### Panduan singkat per role

- **Warga:** daftar dengan email atau Google, tekan **Buat laporan**, ambil foto, periksa isian dari AI, lalu kirim. Pantau di **Laporanku** dan beri penilaian setelah selesai.
- **Admin:** periksa **Laporan Masuk**, teruskan ke dinas yang sesuai, lalu tinjau bukti yang diragukan AI di **Verifikasi Bukti**.
- **Operator OPD:** buka **Tugas Masuk**, terima dan tugaskan ke petugas, atau kembalikan bila salah dinas.
- **Petugas:** buka tugas di HP, navigasi ke lokasi, mulai kerjakan, lalu kirim foto bukti dari kamera.

---

## Testing

```bash
npm test                  # unit test
npm run test:int          # integration test, Supabase lokal harus menyala
npm run typecheck
npm run lint
```

---

## Dokumentasi

| Dokumen | Isi |
|---|---|
| [Gambaran produk](docs/gambaran-produk.md) | Masalah, solusi, fitur per role, aturan bisnis |
| [Desain](docs/desain.md) | Warna, tipografi, responsif, aksesibilitas |
| [Arsitektur](docs/arsitektur.md) | Status aduan, skor prioritas, lapisan kode |
| [Tech stack](docs/tech-stack.md) | Teknologi dan alasannya |
| [Database](docs/database.md) | ERD dan penjelasan tabel |
| [Keamanan](docs/keamanan.md) | Ancaman, pengamanan, hasil uji |
| [Performa](docs/performa.md) | Aturan performa dan hasil pengukuran |
| [Panduan setup](docs/panduan-setup.md) | Setup lengkap dan deploy |
| [Aturan coding](docs/aturan-coding.md) | Aturan kode, test, dan commit |

---

## Daftar Pustaka

1. Databoks Katadata. *Sebaran Jalan Kabupaten/Kota RI yang Rusak Berat pada 2024* (data Badan Pusat Statistik). [Tautan](https://databoks.katadata.co.id/utilitas/statistik/692fea0141d54/sebaran-jalan-kabupatenkota-ri-yang-rusak-berat-pada-2024)
2. Republik Indonesia. (2009). *Undang-Undang Nomor 22 Tahun 2009 tentang Lalu Lintas dan Angkutan Jalan*, Pasal 24. [Tautan](https://id.wikisource.org/wiki/Halaman:UU_Nomor_22_Tahun_2009-LLAJ.djvu/19)
3. Puspitoningrum, A. (2026, 28 Juli). *781 Aduan Jalan Rusak Masuk Pemkot Semarang, 134 Belum Kelar Ditangani*. IDN Times Jateng. [Tautan](https://jateng.idntimes.com/news/jawa-tengah/781-aduan-jalan-rusak-masuk-pemkot-semarang-134-belum-kelar-ditangani-00-1kqqx-f6z10y)
4. CNN Indonesia. (2026, 29 September). *Wamendagri Dorong SP4N-LAPOR! Jadi Instrumen Perbaikan Layanan Publik*. [Tautan](https://www.cnnindonesia.com/nasional/20260929204850-25-1409711/wamendagri-dorong-sp4n-lapor-jadi-instrumen-perbaikan-layanan-publik)
5. Iskandar, D. (2026). Report received, problem remaining: Responsiveness in local government complaint systems. *Journal of Public Policy and Local Government, 3*(3), 179–189. https://doi.org/10.70188/3xb7rq76
6. Dzakiyati, F., Nugroho, R. W., & Warsono, H. (2018). Lapor Hendi: Jembatan pengaduan yang setengah hati. *Gema Publica, 3*(1), 64–75. https://doi.org/10.14710/gp.3.1.2018.64-75
7. Buell, R. W., Porter, E., & Norton, M. I. (2021). Surfacing the submerged state: Operational transparency increases trust in and engagement with government. *Manufacturing & Service Operations Management, 23*(4), 781–802. https://doi.org/10.1287/msom.2020.0877
8. Sjoberg, F. M., Mellon, J., & Peixoto, T. (2017). The effect of bureaucratic responsiveness on citizen participation. *Public Administration Review, 77*(3), 340–351. https://doi.org/10.1111/puar.12697
9. Olken, B. A. (2007). Monitoring corruption: Evidence from a field experiment in Indonesia. *Journal of Political Economy, 115*(2), 200–249. https://doi.org/10.1086/517935

---

## Lisensi

Kode proyek ini memakai [Lisensi MIT](LICENSE).

Lisensi MIT tidak mencakup materi pihak ketiga:

- Foto contoh di `scripts/data/foto/` berasal dari Wikimedia Commons, dengan lisensi masing-masing di [KREDIT.md](scripts/data/foto/KREDIT.md). Foto itu juga terlihat di beberapa screenshot.
- Data peta dan batas kecamatan © kontributor [OpenStreetMap](https://www.openstreetmap.org/copyright) (ODbL).

---

<div align="center">

**Tim Ujang Kedu untuk TechComFest 2027**

</div>
