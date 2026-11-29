export type CekBukti = {
  kode: "perangkat" | "akurasi" | "lokasi" | "waktu";
  lolos: boolean;
  pesan: string;
};

export type InputPeriksaBukti = {
  mobile: boolean;
  akurasiM: number;
  jarakM: number;
  akurasiMaksM: number;
  radiusM: number;
  sekarang: Date;
};

function jamJakarta(d: Date): string {
  const p = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const ambil = (t: string) => p.find((x) => x.type === t)?.value ?? "00";
  return `${ambil("hour")}.${ambil("minute")}`;
}

/** Pemeriksaan sistem murni untuk bukti. Semua cek dievaluasi (tanpa short-circuit); `lolos` = semuanya lolos. */
export function periksaSistemBukti(i: InputPeriksaBukti): { lolos: boolean; cek: CekBukti[] } {
  const akurasi = Math.round(i.akurasiM);
  const jarak = Math.round(i.jarakM);
  const cek: CekBukti[] = [
    {
      kode: "perangkat",
      lolos: i.mobile,
      pesan: i.mobile ? "Perangkat HP" : "Kirim bukti hanya bisa lewat HP.",
    },
    {
      kode: "akurasi",
      lolos: i.akurasiM <= i.akurasiMaksM,
      pesan:
        i.akurasiM <= i.akurasiMaksM
          ? `Akurasi GPS ${akurasi} m`
          : `Akurasi GPS terlalu rendah (${akurasi} m, maksimal ${i.akurasiMaksM} m). Tunggu sinyal GPS lebih baik lalu foto ulang.`,
    },
    {
      kode: "lokasi",
      lolos: i.jarakM <= i.radiusM,
      pesan:
        i.jarakM <= i.radiusM
          ? `${jarak} m dari titik aduan (maks. ${i.radiusM} m)`
          : `Lokasi foto ${jarak} m dari titik aduan (maksimal ${i.radiusM} m). Pastikan Anda berada di lokasi kerusakan, lalu foto ulang.`,
    },
    { kode: "waktu", lolos: true, pesan: `${jamJakarta(i.sekarang)} WIB, dicatat server` },
  ];
  return { lolos: cek.every((c) => c.lolos), cek };
}
