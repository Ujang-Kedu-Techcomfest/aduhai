# Aturan Coding

## Struktur

- Query database hanya boleh ada di `src/server/dal/` dan `scripts/`. Komponen dan server action memanggil fungsi DAL.
- Setiap fungsi DAL yang membaca data milik role tertentu menerima `SesiPengguna` sebagai parameter pertama dan membatasi hasilnya sendiri.
- Layout bukan batas hak akses (segmen page dirender terlepas dari layout). Setiap page dan server action yang menyentuh data per role memanggil `requireRole`/`getSesi` sendiri dan meneruskan `SesiPengguna` ke DAL. Cek di `proxy.ts` hanya optimistis (ada sesi atau tidak).
- Aturan bisnis yang tidak butuh database (status, skor, format) ditaruh di `src/domain/`, tanpa import dari `db`, `server`, atau `next`.
- File yang hanya boleh jalan di server diberi `import "server-only"` di baris pertama.
- Perubahan status aduan hanya lewat `ubahStatusAduan`. Jangan `update aduan set status = ...` di tempat lain, karena riwayatnya tidak akan tercatat.

## Penamaan

- Bahasa Indonesia untuk istilah domain (`aduan`, `laporan`, `bukti`, `ubahStatusAduan`). Bahasa Inggris boleh untuk istilah teknis umum (`limit`, `id`, `ok`).
- TypeScript camelCase, database snake_case. Drizzle yang memetakan keduanya.
- Error khusus diberi akhiran `Error`: `TransisiTidakSahError`, `AksesDitolakError`.

## Validasi dan error

- Semua input server action divalidasi dengan zod sebelum dipakai.
- Kesalahan yang perlu dilihat pengguna dikembalikan sebagai `{ ok: false, pesan }`. Exception dipakai untuk kondisi yang tidak seharusnya terjadi.
- Jangan menelan error dengan `catch {}` kosong. Pengecualiannya hanya `setAll` cookie di Server Component, dan alasannya ditulis di komentar.

## Test

- Unit test di samping file (`status.ts` → `status.test.ts`). Jalankan `npm test`.
- Integration test di `tests/integration/`, memakai Supabase lokal. Jalankan `npm run test:int`.
- Test ditulis sebelum kode (gagal dulu, baru diimplementasi).
- Setiap aturan hak akses dan transisi status punya test. Kalau test gagal, perbaiki kodenya, bukan melonggarkan test.

## Commit

- Format: `tipe(bagian): ringkasan`, contoh `feat(dal): akses aduan ber-role`. Tipe: `feat`, `fix`, `chore`, `docs`, `test`, `refactor`, `perf`.
- Satu commit = satu perubahan yang utuh dan lolos test.
- Perubahan kontrak fungsi atau tabel diikuti pembaruan `docs/` di commit yang sama.
- Jangan commit `.env.local` atau kunci apa pun.

## Sebelum push

```bash
npm run typecheck && npm run lint && npm test && npm run test:int && npm run build
```
