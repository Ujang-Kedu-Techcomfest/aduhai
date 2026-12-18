export function petakanOpdDariKategori(kategoriNama: string): {
  nama: string;
  singkatan: string;
} {
  const k = kategoriNama.toLowerCase();
  if (k.includes("lampu") || k.includes("rambu") || k.includes("halte")) {
    return { nama: "Dinas Perhubungan Kota Semarang", singkatan: "Dishub" };
  }
  if (k.includes("pohon")) {
    return { nama: "Dinas Lingkungan Hidup Kota Semarang", singkatan: "DLH" };
  }
  if (k.includes("bermain")) {
    return {
      nama: "Dinas Perumahan dan Kawasan Permukiman",
      singkatan: "Disperkim",
    };
  }
  return { nama: "Dinas Pekerjaan Umum Kota Semarang", singkatan: "DPU" };
}

export function petakanJenisKerusakan(kategoriNama: string, deskripsi: string): string {
  const d = deskripsi.toLowerCase();
  const k = kategoriNama.toLowerCase();

  if (k.includes("jalan")) {
    if (d.includes("amblas")) return "Aspal Amblas / Retak";
    if (d.includes("jembatan")) return "Kerusakan Struktur Jembatan";
    return "Jalan Berlubang";
  }
  if (k.includes("drainase")) {
    if (d.includes("grating") || d.includes("penutup"))
      return "Penutup Gorong-gorong Rusak";
    return "Saluran Tersumbat";
  }
  if (k.includes("trotoar")) {
    if (d.includes("bollard")) return "Bollard Trotoar Patah";
    return "Ubin / Paving Trotoar Rusak";
  }
  if (k.includes("lampu")) {
    if (d.includes("miring")) return "Tiang Lampu PJU Miring";
    return "Lampu PJU Padam";
  }
  if (k.includes("rambu")) {
    if (d.includes("marka")) return "Marka Jalan Pudar";
    return "Rambu Lalu Lintas Rusak";
  }
  if (k.includes("pohon")) {
    if (d.includes("akar")) return "Akar Pohon Merusak Utilitas";
    if (d.includes("pemangkasan") || d.includes("dahan"))
      return "Dahan Pohon Rawan Patah";
    return "Pohon Tumbang";
  }
  if (k.includes("halte")) return "Kerusakan Fasilitas Halte";
  if (k.includes("bermain")) return "Kerusakan Sarana Bermain";
  return "Kerusakan Fasilitas Umum";
}

export function ekstrakKecamatan(alamat: string): string {
  const bagian = alamat.split(",");
  if (bagian.length > 1) {
    // Alamat dari geocoder bisa sudah berawalan "Kec."; buang agar tidak tampil "Kec. Kec. …".
    return bagian[bagian.length - 1].trim().replace(/^kec(amatan)?\.?\s+/i, "");
  }
  return "Semarang Tengah";
}

export function koordinatUntukId(idStr: string, kecamatan: string): {
  lat: number;
  lng: number;
} {
  const seed = idStr
    .split("")
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const k = kecamatan.toLowerCase();
  let baseLat = -6.9932;
  let baseLng = 110.4203;
  if (k.includes("tembalang") || k.includes("banyumanik")) {
    baseLat = -7.0518;
    baseLng = 110.4391;
  } else if (k.includes("pedurungan") || k.includes("timur")) {
    baseLat = -7.0011;
    baseLng = 110.4716;
  } else if (k.includes("selatan")) {
    baseLat = -6.9868;
    baseLng = 110.4214;
  }
  const offsetLat = ((seed % 19) - 9) * 0.0006;
  const offsetLng = ((seed % 23) - 11) * 0.0007;
  return {
    lat: Number((baseLat + offsetLat).toFixed(4)),
    lng: Number((baseLng + offsetLng).toFixed(4)),
  };
}

const BULAN_ID: Record<string, string> = {
  jan: "01",
  feb: "02",
  mar: "03",
  apr: "04",
  mei: "05",
  jun: "06",
  jul: "07",
  agu: "08",
  agt: "08",
  sep: "09",
  okt: "10",
  nov: "11",
  des: "12",
};

/** Konversi format contoh "17 Okt 2026, 12.55" menjadi objek Date yang konsisten. */
export function parseTanggalContoh(tanggal: string): Date {
  const m = tanggal.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4}),\s*(\d{2})\.(\d{2})$/);
  if (!m) return new Date("2026-10-17T12:55:00+07:00");
  const hari = m[1].padStart(2, "0");
  const bulan = BULAN_ID[m[2].toLowerCase().slice(0, 3)] ?? "10";
  return new Date(`${m[3]}-${bulan}-${hari}T${m[4]}:${m[5]}:00+07:00`);
}

export function formatWaktuIndonesia(d: Date): string {
  const tgl = d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const jam = d
    .toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    })
    .replace(":", ".");
  return `${tgl}, ${jam} WIB`;
}
