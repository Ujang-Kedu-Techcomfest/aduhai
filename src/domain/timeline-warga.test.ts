import { describe, expect, it } from "vitest";
import { catatanTimelineWarga } from "@/domain/timeline-warga";

const L = (ke: string, catatan: string | null, olehRole: string | null, dari: string | null = "menunggu_verifikasi") =>
  ({ dari, ke, catatan, olehRole }) as never;

describe("catatanTimelineWarga (allowlist catatan untuk pelapor)", () => {
  it("alasan penolakan admin tampil", () => {
    expect(catatanTimelineWarga(L("ditolak", "Foto tidak jelas", "admin"))).toBe("Foto tidak jelas");
  });
  it("penggabungan: hanya 'Digabung ke <kode>', catatan internal admin dibuang", () => {
    expect(catatanTimelineWarga(L("ditolak", "Digabung ke ADH-000012: sama dengan laporan tetangga", "admin"))).toBe("Digabung ke ADH-000012");
    expect(catatanTimelineWarga(L("ditolak", "Digabung ke ADH-000012", "admin"))).toBe("Digabung ke ADH-000012");
  });
  it("penolakan bukan oleh admin tidak tampil", () => {
    expect(catatanTimelineWarga(L("ditolak", "apa saja", "operator"))).toBeNull();
    expect(catatanTimelineWarga(L("ditolak", "apa saja", null))).toBeNull();
  });
  it("kembalikan operator, foto ulang admin, catatan petugas, disposisi: disembunyikan", () => {
    expect(catatanTimelineWarga(L("menunggu_verifikasi", "Bukan kewenangan kami", "operator", "didisposisikan"))).toBeNull();
    expect(catatanTimelineWarga(L("foto_ulang", "Foto buram", "admin", "perlu_tinjau_bukti"))).toBeNull();
    expect(catatanTimelineWarga(L("menunggu_cek_bukti", "Material habis, hubungi 0812", "petugas", "dikerjakan"))).toBeNull();
    expect(catatanTimelineWarga(L("didisposisikan", "Catatan internal", "admin"))).toBeNull();
    expect(catatanTimelineWarga(L("dikerjakan", "Tugaskan Pak Budi", "operator", "didisposisikan"))).toBeNull();
  });
  it("tanpa catatan: null", () => {
    expect(catatanTimelineWarga(L("ditolak", "  ", "admin"))).toBeNull();
    expect(catatanTimelineWarga(L("ditolak", null, "admin"))).toBeNull();
  });
});
