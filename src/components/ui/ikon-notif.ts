import { Camera, CheckCircle2, Clock, Inbox, RotateCcw, Scale, Star } from "lucide-react";

/** Ikon & warna notifikasi menurut jenisnya; dipakai bersama portal Admin, OPD, dan Petugas agar konsisten. */
export function gayaIkonNotif(jenis: string) {
  if (jenis.includes("foto_ulang")) return { Ikon: Camera, kelas: "bg-status-menunggu-bg text-status-menunggu-fg" };
  if (jenis.includes("batas")) return { Ikon: Clock, kelas: "bg-status-menunggu-bg text-status-menunggu-fg" };
  if (jenis.includes("ulang") || jenis.includes("dibuka_kembali")) return { Ikon: RotateCcw, kelas: "bg-status-bahaya-bg text-status-bahaya-fg" };
  if (jenis.includes("selesai")) return { Ikon: CheckCircle2, kelas: "bg-status-sukses-bg text-status-sukses-fg" };
  if (jenis.includes("tanggapan")) return { Ikon: Star, kelas: "bg-status-sukses-bg text-status-sukses-fg" };
  if (jenis.includes("perpanjangan") || jenis.includes("sahkan") || jenis.includes("bukti")) return { Ikon: Scale, kelas: "bg-status-info-bg text-status-info-fg" };
  return { Ikon: Inbox, kelas: "bg-status-info-bg text-status-info-fg" };
}
