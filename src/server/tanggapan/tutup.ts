import "server-only";
import { listAduanPenutupan, tutupAduanBilaMasaHabis } from "@/server/dal/tanggapan";

export type HasilTutup = {
  /** Aduan yang dicoba ditutup run ini (ditutup + dilewati karena syarat berubah + gagal). */
  diproses: number;
  ditutup: number;
  gagal: number;
};

export type DepsTutup = {
  /** Hanya untuk test: batasi ke id ini supaya aduan lain (mis. seed) tidak ikut ditutup. */
  aduanIds?: string[];
  /** Hanya untuk test: pengganti `tutupAduanBilaMasaHabis`. */
  tutupSatu?: (aduanId: string) => Promise<boolean>;
  /** Hanya untuk test: pengganti `listAduanPenutupan`. */
  listKandidat?: typeof listAduanPenutupan;
};

const nama = (e: unknown) => (e instanceof Error ? e.name : typeof e);

/**
 * Tutup aduan `selesai` yang masa tanggapannya habis tanpa "belum beres" menjadi `selesai_terverifikasi`.
 * Terlama dulu. Tiap aduan memakai transaksinya sendiri dan syaratnya dicek ulang di bawah kunci aduan, jadi
 * penilaian yang bersamaan menang atas penutupan dan tidak ada dua keputusan.
 *
 * Isolasi dan anti-kelaparan: item yang melempar dicatat (`gagal`, hanya nama error di log) lalu dilewati
 * dan DIKECUALIKAN dari pengambilan berikutnya di run yang sama, lalu run mengambil kandidat berikutnya.
 * Karena kegagalan tidak memakai jatah `limit` (jatah hanya untuk yang berhasil ditutup), item rusak yang
 * terlama di urutan tidak menutup jalan bagi sisa antrean, meski ia tetap kandidat di run berikutnya. Run
 * Bila pengambilan kandidat gagal setelah ada yang dicoba, hasil sebagian dikembalikan (gagal +1); gagal di
 * pengambilan pertama dilempar. Run berhenti bila `ditutup >= limit`, `gagal >= limit`, atau tak ada kandidat baru, jadi selalu terbatas.
 */
export async function tutupMasaTanggapan(limit: number, deps: DepsTutup = {}): Promise<HasilTutup> {
  const tutupSatu = deps.tutupSatu ?? tutupAduanBilaMasaHabis;
  const r: HasilTutup = { diproses: 0, ditutup: 0, gagal: 0 };
  const dicoba: string[] = [];
  while (r.ditutup < limit && r.gagal < limit) {
    let ids: string[];
    try {
      ids = await (deps.listKandidat ?? listAduanPenutupan)(limit - r.ditutup, { hanya: deps.aduanIds, kecuali: dicoba });
    } catch (e) {
      // Pemanggilan pertama gagal: tidak ada yang dikerjakan, lempar. Selanjutnya: kembalikan hasil sebagian
      // supaya penutupan yang sudah commit tetap terlapor (dan cache direvalidasi).
      if (dicoba.length === 0) throw e;
      console.error(`[tutup-tanggapan] pengambilan kandidat gagal: ${nama(e)}`);
      r.gagal += 1;
      break;
    }
    if (ids.length === 0) break;
    for (const id of ids) {
      dicoba.push(id);
      r.diproses += 1;
      try {
        if (await tutupSatu(id)) r.ditutup += 1;
      } catch (e) {
        console.error(`[tutup-tanggapan] aduan ${id} gagal ditutup: ${nama(e)}`);
        r.gagal += 1;
      }
    }
  }
  return r;
}
