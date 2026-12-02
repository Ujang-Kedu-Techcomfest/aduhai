# Dokumentasi ADUHAI

ADUHAI (Aduan & Hasil Analisis Infrastruktur) adalah aplikasi web untuk melaporkan kerusakan fasilitas umum dan mengawasi perbaikannya sampai tuntas. Folder ini berada di dalam repo aplikasi. Kode ada di `src/`, migrasi di `supabase/migrations/`.

| Dokumen | Isi |
|---|---|
| [tech-stack.md](tech-stack.md) | Teknologi yang dipakai dan alasannya |
| [arsitektur.md](arsitektur.md) | Role, alur aduan, status, dan pembagian lapisan kode |
| [database.md](database.md) | ERD dan penjelasan tiap tabel |
| [api.md](api.md) | Kontrak server action, fungsi akses data, dan route handler untuk tim frontend |
| [aturan-coding.md](aturan-coding.md) | Aturan penulisan kode, test, dan commit |
| [status-admin.md](status-admin.md) | Status role admin: yang sudah selesai dan yang masih tersisa |
| [performa.md](performa.md) | Aturan performa dan cara mengukurnya |
| [panduan-setup.md](panduan-setup.md) | Menjalankan project di laptop dan deploy |


## Status dokumen

Setiap fungsi atau tabel di dokumen ini diberi status:

- **Tersedia**: sudah ada di kode dan lolos test.
- **Direncanakan**: sudah diputuskan di desain, belum dibuat. Kontraknya masih bisa berubah.

## Cara menulis dokumen ini

- Tulis yang bisa dicek: nama fungsi, nama tabel, angka, perintah. Hindari kalimat yang tidak bisa dibuktikan, seperti "aplikasi ini cepat dan aman".
- Satu fakta cukup ditulis di satu tempat. Dokumen lain menautkan ke sana.
- Kalau kode berubah, dokumen ikut diperbarui di commit yang sama.
