"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import {
  petakanVerifikasiKeUi,
  type ItemVerifikasiUi,
} from "@/components/warga/verifikasi-helper";
import { jalankanAksi } from "@/server/aksi";
import { requireRole } from "@/server/auth";
import { getVerifikasiPerbaikan } from "@/server/dal/tanggapan";
import { hapusFotoLaporan, simpanFotoLaporan } from "@/server/foto";
import { type HasilTanggapan, prosesTanggapan } from "@/server/tanggapan/kirim";

const teks = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");

/** Muat foto sebelum–sesudah, jarak GPS, dan keyakinan AI untuk aduan terpilih di halaman Verifikasi. */
export async function muatDetailVerifikasiAksi(
  aduanId: string,
): Promise<ItemVerifikasiUi | null> {
  const sesi = await requireRole("warga");
  const detail = await getVerifikasiPerbaikan(sesi, aduanId);
  if (!detail) return null;
  return petakanVerifikasiKeUi(detail, detail);
}

/**
 * Kirim penilaian perbaikan. Field: `aduanId`, `nilai` (`beres` | `belum_beres`), `bintang?`, `komentar?`
 * (beres), `alasan`, `foto?` (belum beres). Setiap penilaian sukses memanggil `revalidateTag` (bintang, jumlah laporan, dan status tampil publik).
 */
export async function kirimTanggapanAksi(formData: FormData): Promise<HasilTanggapan> {
  const sesi = await requireRole("warga");
  const foto = formData.get("foto");
  const h = await jalankanAksi(() =>
    prosesTanggapan(
      sesi,
      {
        aduanId: teks(formData.get("aduanId")),
        nilai: teks(formData.get("nilai")),
        bintang: formData.get("bintang"),
        komentar: formData.get("komentar"),
        alasan: formData.get("alasan"),
        foto: foto instanceof File ? foto : null,
      },
      {
        simpanFoto: (f) => simpanFotoLaporan(f),
        hapusFoto: hapusFotoLaporan,
        dataPublikBerubah: () => revalidateTag("aduan-publik", "max"),
      },
    ),
  );
  if (h.ok && h.data.ok) {
    revalidatePath("/warga/laporanku");
    revalidatePath("/warga/verifikasi");
    revalidatePath("/warga");
    revalidatePath("/warga/semua-laporan");
  }
  return h.ok ? h.data : h;
}
