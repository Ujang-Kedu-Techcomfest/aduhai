import "server-only";
import { asc, desc, eq, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { aduan, kecamatan, lokasiPenting } from "@/db/schema";
import { BATAS_PETA } from "@/domain/publik";
import type { LokasiPeta } from "@/server/dal/admin-kelola";
import { listAduanPublik, listPetaPublik } from "@/server/dal/publik";
import { gabungLokasiPentingWarga } from "@/components/warga/lapor-helper";
import type { ItemPetaPublik } from "./peta-publik-client";
import type { WilayahKecamatanPublik } from "./peta-publik-map";

/** Data halaman peta aduan (dipakai bersama `/peta` tamu dan `/warga/peta`): titik, batas kecamatan, lokasi penting. */
export async function muatPetaPublik(): Promise<{
  items: ItemPetaPublik[];
  wilayah: WilayahKecamatanPublik[];
  lokasiPeta: LokasiPeta[];
  gagalMuat: boolean;
}> {
  let items: ItemPetaPublik[] = [];
  let wilayah: WilayahKecamatanPublik[] = [];
  let lokasiPeta: LokasiPeta[] = gabungLokasiPentingWarga([]);
  let gagalMuat = false;

  try {
    const [titikPeta, daftarTerbaru, barisWilayah, barisLokasi, barisMeta] =
      await Promise.all([
        listPetaPublik(),
        listAduanPublik(BATAS_PETA),
        db
          .select({
            id: kecamatan.id,
            nama: kecamatan.nama,
            geojson: sql<string | null>`ST_AsGeoJSON(ST_SimplifyPreserveTopology(${kecamatan.batas}, 0.0004), 5)`,
          })
          .from(kecamatan)
          .orderBy(asc(kecamatan.nama))
          .catch(() => []),
        db
          .select({
            nama: lokasiPenting.nama,
            jenis: lokasiPenting.jenis,
            radiusM: lokasiPenting.radiusM,
            lat: sql<number>`ST_Y(${lokasiPenting.lokasi})`,
            lng: sql<number>`ST_X(${lokasiPenting.lokasi})`,
          })
          .from(lokasiPenting)
          .orderBy(asc(lokasiPenting.nama))
          .catch(() => []),
        db
          .select({
            kode: aduan.kode,
            kecamatanId: aduan.kecamatanId,
            kecamatanNama: kecamatan.nama,
            skorPrioritas: aduan.skorPrioritas,
            dibuatPada: aduan.dibuatPada,
          })
          .from(aduan)
          .leftJoin(kecamatan, eq(kecamatan.id, aduan.kecamatanId))
          .where(ne(aduan.status, "ditolak"))
          .orderBy(desc(aduan.dibuatPada), desc(aduan.id))
          .limit(BATAS_PETA)
          .catch(() => []),
      ]);

    wilayah = barisWilayah.map((w) => ({
      id: w.id,
      nama: w.nama,
      geojson: w.geojson,
    }));

    lokasiPeta = gabungLokasiPentingWarga(
      barisLokasi.map((b) => ({
        nama: b.nama,
        jenis: b.jenis,
        radiusM: b.radiusM,
        lat: Number(b.lat),
        lng: Number(b.lng),
      })),
    );

    const metaPublikPerKode = new Map(
      daftarTerbaru.map((d) => [
        d.kode,
        { fotoUrl: d.fotoUrl, deskripsi: d.deskripsi },
      ]),
    );
    const metaAduanPerKode = new Map(
      barisMeta.map((m) => [
        m.kode,
        {
          kecamatanId: m.kecamatanId,
          kecamatanNama: m.kecamatanNama,
          skorPrioritas: m.skorPrioritas,
          dibuatPada: m.dibuatPada ? m.dibuatPada.toISOString() : null,
        },
      ]),
    );

    items = titikPeta.map((t) => {
      const meta = metaPublikPerKode.get(t.kode);
      const info = metaAduanPerKode.get(t.kode);
      return {
        ...t,
        fotoUrl: meta?.fotoUrl ?? null,
        deskripsi: meta?.deskripsi ?? null,
        kecamatanId: info?.kecamatanId ?? null,
        kecamatanNama: info?.kecamatanNama ?? null,
        skorPrioritas: info?.skorPrioritas ?? null,
        dibuatPada: info?.dibuatPada ?? null,
      };
    });
  } catch (e) {
    console.error("[peta-publik] gagal memuat data peta publik", e);
    gagalMuat = true;
  }

  return { items, wilayah, lokasiPeta, gagalMuat };
}
