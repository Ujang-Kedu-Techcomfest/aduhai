/**
 * Gambar pengganti untuk laporan tanpa foto. DAL mengembalikan `fotoUrl: null`
 * (tanpa foto, atau signed URL gagal); frontend menampilkan `fotoUrl ?? FOTO_PLACEHOLDER`.
 */
export const FOTO_PLACEHOLDER = "/placeholder-foto.svg";
