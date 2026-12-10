import { JudulSeksi, TautanAksiSeksi } from "./judul-seksi";
import { asc, sql } from "drizzle-orm";
import { db } from "@/db";
import { kecamatan, lokasiPenting } from "@/db/schema";
import { listAduanPublik, listPetaPublik } from "@/server/dal/publik";
import { gabungLokasiPentingWarga } from "@/components/warga/lapor-helper";
import { WARNA_VARIAN } from "@/components/admin/warna-peta";
import { PetaBeranda } from "./peta-beranda";

/** Seksi peta sebaran di beranda: data sama dengan halaman /peta, dipangkas jadi pratinjau interaktif. */
export async function BagianPetaBeranda({
  awalanDetail = "/aduan",
  hrefPetaLengkap = "/peta",
}: {
  awalanDetail?: string;
  hrefPetaLengkap?: string;
}) {
  const [titik, rincianAduan, barisWilayah, barisLokasi] = await Promise.all([
    listPetaPublik().catch(() => []),
    listAduanPublik(300).catch(() => []),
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
      .catch(() => []),
  ]);
  const lokasi = gabungLokasiPentingWarga(barisLokasi.map((b) => ({ ...b, lat: Number(b.lat), lng: Number(b.lng) })));
  // Lengkapi titik dengan deskripsi, tanggal masuk, dan foto untuk popup peta.
  const rincian = new Map(rincianAduan.map((a) => [a.kode, a]));
  const titikLengkap = titik.map((t) => {
    const r = rincian.get(t.kode);
    return {
      ...t,
      deskripsi: r?.deskripsi ?? null,
      dibuatPadaIso: r ? new Date(r.dibuatPada).toISOString() : null,
      fotoUrl: r?.fotoUrl ?? null,
    };
  });
  const aktif = titik.filter((t) => t.status !== "selesai").length;
  const LEGENDA = [
    { warna: WARNA_VARIAN.menunggu, label: "Menunggu verifikasi" },
    { warna: WARNA_VARIAN.info, label: "Didisposisikan" },
    { warna: WARNA_VARIAN.dikerjakan, label: "Dalam pengerjaan" },
    { warna: WARNA_VARIAN.sukses, label: "Selesai" },
    { warna: WARNA_VARIAN.bahaya, label: "Laporan ulang" },
  ];

  return (
    <section aria-labelledby="judul-peta-beranda" className="bg-page pb-14 pt-14 sm:pb-20 sm:pt-20">
      <div className="wadah">
        <JudulSeksi
          id="judul-peta-beranda"
          eyebrow="Peta sebaran"
          judul="Aduan di seluruh Kota Semarang"
          deskripsi={`${titik.length.toLocaleString("id-ID")} titik aduan, ${aktif.toLocaleString("id-ID")} masih ditangani. Klik titik untuk melihat statusnya.`}
          aksi={<TautanAksiSeksi href={hrefPetaLengkap}>Buka peta lengkap</TautanAksiSeksi>}
        />
        <PetaBeranda items={titikLengkap} wilayah={barisWilayah} lokasiPenting={lokasi} awalanDetail={awalanDetail} />
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[12.5px] text-fg-muted-strong">
          {LEGENDA.map((l) => (
            <li key={l.label} className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full ring-2 ring-white" style={{ backgroundColor: l.warna }} />
              {l.label}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
