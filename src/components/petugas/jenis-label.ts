const LABEL_JENIS_PETUGAS: Record<string, string> = {
  lubang: "Jalan berlubang",
  jalan_berlubang: "Jalan berlubang",
  lubang_jalan: "Jalan berlubang",
  amblas: "Jalan amblas",
  jalan_amblas: "Jalan amblas",
  jalan_retak: "Jalan retak",
  retak: "Jalan retak",
  saluran_tersumbat: "Saluran tersumbat",
  drainase_meluap: "Drainase meluap",
  penutup_hilang: "Penutup gorong-gorong hilang",
  ubin_rusak: "Trotoar rusak",
  trotoar_rusak: "Trotoar rusak",
  trotoar_retak: "Trotoar retak",
  lampu_mati: "Lampu PJU mati",
  pju_mati: "Lampu PJU mati",
  marka_pudar: "Marka jalan pudar",
  rambu_rusak: "Rambu lalu lintas rusak",
  pohon_patah: "Dahan pohon patah",
  halte_rusak: "Halte rusak",
};

/** Pemetaan slug AI menjadi label bahasa Indonesia rapi (aman dipakai di Client & Server Component). */
export function rapikanJenisPetugas(mentah: string | null | undefined): string | null {
  const s = mentah?.trim();
  if (!s || s.toLowerCase() === "lainnya") return null;
  const k = s.toLowerCase();
  if (LABEL_JENIS_PETUGAS[k]) return LABEL_JENIS_PETUGAS[k];
  const teks = s.replace(/_/g, " ");
  return teks.charAt(0).toUpperCase() + teks.slice(1);
}

/** Sapaan waktu WIB (aman dipanggil dari Server Component maupun Client Component). */
export function sapaanWaktuJakarta(sekarang: Date = new Date()): string {
  const jam = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Jakarta",
      hour: "2-digit",
      hourCycle: "h23",
    }).format(sekarang),
  );
  if (jam >= 4 && jam < 11) return "Selamat pagi";
  if (jam >= 11 && jam < 15) return "Selamat siang";
  if (jam >= 15 && jam < 18) return "Selamat sore";
  return "Selamat malam";
}
