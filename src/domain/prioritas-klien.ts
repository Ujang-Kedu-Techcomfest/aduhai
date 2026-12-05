import { AMBANG_BAWAAN, tingkatPrioritas, type AmbangTingkat, type TingkatPrioritas } from "@/domain/prioritas";

// Khusus komponen klien. State ini hanya ditulis di browser (`typeof window`): render server tidak pernah
// mengubahnya, sehingga tidak ada nilai pengaturan global bersama antarpermintaan di server.
let ambangBrowser: AmbangTingkat = AMBANG_BAWAAN;

/** Disinkronkan `SinkronAmbang` (layout akar) dari Pengaturan; tidak berbuat apa pun di server. */
export function aturAmbangAktif(a: AmbangTingkat) {
  if (typeof window === "undefined") return;
  if (a.kritis > a.tinggi && a.tinggi > a.sedang && a.sedang > 0) ambangBrowser = a;
}

export function ambangPrioritasAktif(): AmbangTingkat {
  return ambangBrowser;
}

/** Varian klien: memakai ambang browser. Jangan dipakai di kode server (di sana teruskan ambang dari `bacaPengaturan`). */
export function tingkatPrioritasKlien(skor: number): TingkatPrioritas {
  return tingkatPrioritas(skor, ambangBrowser);
}
