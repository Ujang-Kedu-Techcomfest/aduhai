import { bacaAi } from "@/components/admin/baca-ai";
import type { LangkahTimelineAduan, PeranTimeline } from "@/components/ui/timeline-aduan";
import type { DetailAduan } from "@/server/dal/admin-aduan";
import type { PendukungMilik, SumberPendukung } from "./item-pendukung";

/*
 * Pembaca data detail aduan untuk peran internal (admin, OPD, petugas) supaya isi kartu bersama dihitung sekali saja.
 * Modul biasa: aman untuk Server & Client Component.
 */

/** Data dari DAL petugas tidak memuat `kendala` versi admin/OPD, jadi field itu tidak dipakai di sini. */
export type DetailInternal = Omit<DetailAduan, "kendala">;

/** Jarak (meter) dua titik, rumus haversine. */
function jarakMeter(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const r = (x: number) => (x * Math.PI) / 180;
  const h =
    Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

export const laporanUtama = (d: DetailInternal) => d.laporan.find((l) => l.peran === "utama") ?? d.laporan[0];
const laporanPendukung = (d: DetailInternal) => d.laporan.filter((l) => l.peran === "pendukung");

export const alamatLengkap = (d: DetailInternal) =>
  [d.alamat, d.kecamatanNama && `Kec. ${d.kecamatanNama}`].filter(Boolean).join(", ") || null;

/** Isi laporan utama untuk kartu foto dan "Rincian laporan". */
export function bacaUtama(d: DetailInternal) {
  const l = laporanUtama(d);
  const ai = bacaAi(l?.hasilAi);
  return {
    jenis: ai.jenis,
    deskripsi: l?.deskripsi ?? ai.deskripsi,
    dariAi: !ai.dariPelapor,
    fotoRelevan: ai.relevan === true,
    // Laporan ulang boleh tanpa foto baru: foto aduan asal menjadi foto "sebelum".
    fotoUrl: l?.fotoUrl ?? d.fotoAsal?.url ?? null,
    fotoDariAsal: !l?.fotoUrl && d.fotoAsal ? d.fotoAsal.kode : null,
    dibuatPada: l?.dibuatPada ?? d.dibuatPada,
  };
}

/** Bentuk yang sama dengan data publik, supaya kartu dan halaman laporan pendukung satu komponen untuk semua peran. */
export function sumberPendukungInternal(d: DetailInternal): SumberPendukung {
  const utama = bacaUtama(d);
  return {
    kode: d.kode,
    status: d.status,
    kategoriNama: d.kategori.nama,
    jenisKerusakan: utama.jenis,
    alamat: d.alamat,
    titik: d.titik,
    opd: d.opd,
    skorPrioritas: d.skorPrioritas,
    jumlahPelapor: d.laporan.length,
    fotoSebelumUrl: utama.fotoUrl,
    pendukung: laporanPendukung(d).map((l) => {
      const ai = bacaAi(l.hasilAi);
      return {
        fotoUrl: l.fotoUrl,
        kategoriNama: l.kategoriNama,
        alamat: l.alamat,
        titik: l.titik,
        dianalisisAi: !ai.dariPelapor,
        fotoRelevan: ai.relevan === true,
        dibuatPada: l.dibuatPada,
        jarakM: Math.round(jarakMeter(d.titik, l.titik)),
        deskripsi: l.deskripsi ?? ai.deskripsi,
        jenisKerusakan: ai.jenis,
        keparahan: l.keparahan ?? ai.keparahan,
      };
    }),
  };
}

/** Kode laporan boleh dilihat semua peran internal; identitas pelapor tetap disamarkan. */
export const kodePendukungInternal = (d: DetailInternal): PendukungMilik[] =>
  laporanPendukung(d).map((l) => ({ kode: l.kode, milikSaya: false }));

/** Nomor urut dari URL bila laporannya ada; selain itu null. */
export const adaPendukung = (d: DetailInternal, nomor: number | null): nomor is number =>
  nomor !== null && nomor <= laporanPendukung(d).length;

/** Timeline internal: riwayat status ditambah "Mulai Dikerjakan" (tidak tercatat sebagai perubahan status). */
export function timelineInternal(d: DetailInternal, peran: PeranTimeline): LangkahTimelineAduan[] {
  const terima = d.riwayat.map((r) => r.ke === "dikerjakan" && r.dari === "didisposisikan");
  const terimaTerakhir = terima.lastIndexOf(true);
  const langkah: LangkahTimelineAduan[] = d.riwayat.map((r, i) => ({
    ke: r.ke,
    olehRole: r.olehRole,
    catatan: r.catatan,
    dibuatPada: r.dibuatPada,
    label: terima[i] ? "Diterima OPD" : undefined,
    arti: terima[i] ? "diterima" : r.ke === "dikerjakan" && r.dari === "menunggu_cek_bukti" ? "bukti_gagal" : undefined,
    tambahan:
      i === terimaTerakhir && d.petugas ? `Ditugaskan ke ${peran === "petugas" ? "Anda" : d.petugas.nama}` : undefined,
  }));
  if (d.mulaiDikerjakanPada) {
    langkah.push({
      ke: "dikerjakan",
      label: "Mulai Dikerjakan",
      olehRole: "petugas",
      tambahan: `${peran === "petugas" ? "Anda" : (d.petugas?.nama ?? "Petugas")} tiba di lokasi dan memulai perbaikan`,
      dibuatPada: d.mulaiDikerjakanPada,
    });
  }
  return langkah;
}
