/**
 * Membaca posisi perangkat dengan akurat. Titik GPS pertama sering kasar (ditebak dari Wi-Fi/IP, meleset
 * beberapa km), jadi posisi dipantau sampai ada titik dengan akurasi <= `targetAkurasiM`, atau sampai
 * `batasMs` lalu dipakai titik paling akurat yang sempat diterima.
 */

export type PosisiGps = { lat: number; lng: number; akurasiM: number };

export type AlasanGagalGps = "izin_ditolak" | "tidak_terbaca" | "tidak_didukung";

export class GagalGps extends Error {
  constructor(readonly alasan: AlasanGagalGps) {
    super(alasan);
    this.name = "GagalGps";
  }
}

/** Bagian `navigator.geolocation` yang dipakai; bisa diganti tiruan di test. */
export type GeolokasiMinimal = Pick<Geolocation, "watchPosition" | "clearWatch">;

/** Titik dengan akurasi seburuk ini (meter) sebaiknya diperiksa warga di peta. */
export const AKURASI_KASAR_M = 500;

const KODE_IZIN_DITOLAK = 1; // GeolocationPositionError.PERMISSION_DENIED

export function ambilPosisiTerbaik(
  geo: GeolokasiMinimal | undefined,
  opsi: { targetAkurasiM?: number; batasMs?: number } = {},
): Promise<PosisiGps> {
  const target = opsi.targetAkurasiM ?? 100;
  const batasMs = opsi.batasMs ?? 15_000;
  if (!geo) return Promise.reject(new GagalGps("tidak_didukung"));

  return new Promise<PosisiGps>((resolve, reject) => {
    let terbaik: PosisiGps | null = null;
    let selesai = false;
    let idWatch: number | null = null;

    const akhiri = (hasil: PosisiGps | GagalGps) => {
      if (selesai) return;
      selesai = true;
      clearTimeout(timer);
      if (idWatch !== null) geo.clearWatch(idWatch);
      if (hasil instanceof GagalGps) reject(hasil);
      else resolve(hasil);
    };

    const timer = setTimeout(() => akhiri(terbaik ?? new GagalGps("tidak_terbaca")), batasMs);

    idWatch = geo.watchPosition(
      (pos) => {
        const titik = { lat: pos.coords.latitude, lng: pos.coords.longitude, akurasiM: pos.coords.accuracy };
        if (!terbaik || titik.akurasiM < terbaik.akurasiM) terbaik = titik;
        if (titik.akurasiM <= target) akhiri(titik);
      },
      (e) => {
        // Izin ditolak tidak akan berubah; galat lain (sinyal lemah, timeout) bisa disusul titik berikutnya.
        if (e.code === KODE_IZIN_DITOLAK) akhiri(new GagalGps("izin_ditolak"));
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: batasMs },
    );
    // Galat sinkron di watchPosition bisa memanggil callback sebelum idWatch terisi.
    if (selesai && idWatch !== null) geo.clearWatch(idWatch);
  });
}
