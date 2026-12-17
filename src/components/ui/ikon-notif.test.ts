import { describe, expect, it } from "vitest";
import { TriangleAlert, Star } from "lucide-react";
import { gayaIkonNotif, penilaianBelumBeres } from "./ikon-notif";

describe("ikon notifikasi penilaian warga", () => {
  it("belum beres memakai ikon peringatan, bukan bintang hijau", () => {
    const judul = "Warga menilai perbaikan belum beres: Jalan & Jembatan (ADH-000047)";
    expect(penilaianBelumBeres("tanggapan", judul)).toBe(true);
    expect(gayaIkonNotif("tanggapan", judul).Ikon).toBe(TriangleAlert);
  });
  it("sudah beres tetap bintang hijau; tanpa judul jatuh ke bintang", () => {
    expect(gayaIkonNotif("tanggapan", "Warga menilai perbaikan sudah beres: Jalan (ADH-1)").Ikon).toBe(Star);
    expect(gayaIkonNotif("tanggapan").Ikon).toBe(Star);
    expect(penilaianBelumBeres("laporan_ulang", "belum beres")).toBe(false);
  });
});
