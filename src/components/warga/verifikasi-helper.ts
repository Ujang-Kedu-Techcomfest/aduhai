import { hitungSkorPrioritas } from "@/domain/prioritas";
import type {
  DetailVerifikasiPerbaikan,
  ItemVerifikasiPerbaikan,
  TanggapanSaya,
} from "@/server/dal/tanggapan";
import { CONTOH_SEMUA_ADUAN } from "./data-contoh-aduan";
import {
  ekstrakKecamatan,
  petakanJenisKerusakan,
  petakanOpdDariKategori,
} from "./detail-aduan-helper";

export interface ItemVerifikasiUi {
  aduanId: string;
  kode: string;
  kategori: string;
  jenisKerusakan: string;
  alamat: string;
  opdNama: string;
  opdSingkatan: string;
  status: "selesai" | "selesai_terverifikasi";
  keparahan: 1 | 2 | 3 | 4 | 5;
  skorPrioritas: number;
  jumlahPelapor: number;
  skorAi: number;
  jarakM: number;
  sisaHari: number;
  bolehMenilai: boolean;
  fotoSebelumUrl: string;
  fotoSesudahUrl: string;
  deskripsiSebelum: string;
  deskripsiSesudah: string;
  keaslianFoto: string;
  deteksiAi: string;
  tanggapanSaya: TanggapanSaya | null;
  laporanUlang: { id: string; kode: string; status: string } | null;
  isContoh: boolean;
}

function buatSvgBeforeAfter(
  kategori: string,
  mode: "before" | "after",
): string {
  const k = kategori.toLowerCase();
  let gambar = "";

  if (k.includes("lampu")) {
    gambar =
      mode === "before"
        ? `
          <rect width="640" height="360" fill="#1E293B"/>
          <rect x="308" y="40" width="14" height="260" fill="#64748B"/>
          <path d="M315 48 Q372 40 398 70" fill="none" stroke="#64748B" stroke-width="10" stroke-linecap="round"/>
          <ellipse cx="400" cy="76" rx="26" ry="12" fill="#0F172A"/>
          <circle cx="400" cy="82" r="9" fill="#475569"/>
        `
        : `
          <rect width="640" height="360" fill="#1E293B"/>
          <polygon points="400,82 245,360 555,360" fill="#FEF08A" opacity="0.28"/>
          <rect x="308" y="40" width="14" height="260" fill="#94A3B8"/>
          <path d="M315 48 Q372 40 398 70" fill="none" stroke="#94A3B8" stroke-width="10" stroke-linecap="round"/>
          <ellipse cx="400" cy="76" rx="26" ry="12" fill="#334155"/>
          <circle cx="400" cy="82" r="12" fill="#FDE047"/>
        `;
  } else if (k.includes("drainase")) {
    gambar =
      mode === "before"
        ? `
          <rect width="640" height="360" fill="#475569"/>
          <rect x="130" y="135" width="380" height="140" rx="10" fill="#1E293B"/>
          <path d="M145 215 Q240 190 320 218 Q410 245 495 210 L495 262 L145 262 Z" fill="#92400E" opacity="0.85"/>
          <rect x="180" y="150" width="14" height="112" fill="#64748B"/>
          <rect x="280" y="150" width="14" height="112" fill="#64748B"/>
          <rect x="400" y="150" width="14" height="112" fill="#64748B"/>
        `
        : `
          <rect width="640" height="360" fill="#64748B"/>
          <rect x="130" y="135" width="380" height="140" rx="10" fill="#334155"/>
          <rect x="148" y="150" width="344" height="112" rx="6" fill="#0F172A"/>
          <rect x="185" y="150" width="16" height="112" fill="#94A3B8"/>
          <rect x="255" y="150" width="16" height="112" fill="#94A3B8"/>
          <rect x="325" y="150" width="16" height="112" fill="#94A3B8"/>
          <rect x="395" y="150" width="16" height="112" fill="#94A3B8"/>
        `;
  } else {
    gambar =
      mode === "before"
        ? `
          <rect width="640" height="360" fill="#9CA3AF"/>
          <rect y="120" width="640" height="240" fill="#6B7280"/>
          <ellipse cx="320" cy="220" rx="135" ry="62" fill="#3B3A38"/>
          <ellipse cx="322" cy="224" rx="110" ry="46" fill="#262523"/>
          <path d="M130 195 L186 212 M446 226 L530 248" stroke="#1C1917" stroke-width="3" stroke-linecap="round"/>
          <circle cx="290" cy="224" r="8" fill="#78716C"/>
          <circle cx="348" cy="232" r="10" fill="#78716C"/>
        `
        : `
          <rect width="640" height="360" fill="#9CA3AF"/>
          <rect y="120" width="640" height="240" fill="#6B7280"/>
          <ellipse cx="320" cy="220" rx="142" ry="64" fill="#374151"/>
          <ellipse cx="320" cy="220" rx="130" ry="54" fill="#1F2937"/>
          <path d="M210 215 Q320 202 430 218" stroke="#4B5563" stroke-width="4" fill="none" opacity="0.6"/>
        `;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" width="640" height="360">${gambar}</svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function hitungSisaHari(batas: Date | null): number {
  if (!batas) return 12;
  const selisihMs = batas.getTime() - Date.now();
  return Math.max(0, Math.ceil(selisihMs / (1000 * 60 * 60 * 24)));
}

function deskripsiDeteksiDariKategori(kategori: string): string {
  const k = kategori.toLowerCase();
  if (k.includes("lampu")) return "Menyala Normal";
  if (k.includes("drainase")) return "Saluran Lancar";
  if (k.includes("halte")) return "Perbaikan Selesai";
  return "Tertutup Penuh";
}

function captionSebelum(kategori: string, keparahan: number): string {
  const k = kategori.toLowerCase();
  if (k.includes("lampu")) return `Lampu PJU padam di ruas jalan (keparahan ${keparahan}/5)`;
  if (k.includes("drainase")) return `Saluran tersumbat dan penutup rusak (keparahan ${keparahan}/5)`;
  if (k.includes("halte")) return `Atap halte bocor dan kursi rusak (keparahan ${keparahan}/5)`;
  return `Lubang aspal lebar dan dalam (keparahan ${keparahan}/5)`;
}

function captionSesudah(kategori: string, jarakM: number): string {
  const k = kategori.toLowerCase();
  if (k.includes("lampu")) return `Unit lampu baru terpasang dan menyala. Jarak foto ${jarakM} m`;
  if (k.includes("drainase")) return `Gorong-gorong dibersihkan dan grill terpasang. Jarak foto ${jarakM} m`;
  if (k.includes("halte")) return `Atap serta kursi halte selesai diperbaiki. Jarak foto ${jarakM} m`;
  return `Tambalan aspal baru di titik lokasi. Jarak foto ${jarakM} m`;
}

export function petakanVerifikasiKeUi(
  item: ItemVerifikasiPerbaikan,
  detail?: DetailVerifikasiPerbaikan | null,
): ItemVerifikasiUi {
  const opd = petakanOpdDariKategori(item.kategoriNama);
  const keparahan = Math.min(5, Math.max(1, Math.round(item.keparahan))) as
    | 1
    | 2
    | 3
    | 4
    | 5;
  const jarakM = detail?.jarakM != null ? Math.max(1, Math.round(detail.jarakM)) : 3;
  const skorAi = detail?.skorAi ?? 94;

  return {
    aduanId: item.aduanId,
    kode: item.kode,
    kategori: item.kategoriNama,
    jenisKerusakan: petakanJenisKerusakan(item.kategoriNama, item.kategoriNama),
    alamat: item.alamat ?? "Kota Semarang",
    opdNama: item.opdNama ?? opd.nama,
    opdSingkatan: opd.singkatan,
    status: item.status,
    keparahan,
    skorPrioritas: Math.round(item.skor),
    jumlahPelapor: item.jumlahPelapor,
    skorAi,
    jarakM,
    sisaHari: hitungSisaHari(item.batasTanggapan),
    bolehMenilai: item.bolehMenilai,
    fotoSebelumUrl:
      detail?.fotoSebelumUrl ?? buatSvgBeforeAfter(item.kategoriNama, "before"),
    fotoSesudahUrl:
      detail?.fotoSesudahUrl ?? buatSvgBeforeAfter(item.kategoriNama, "after"),
    deskripsiSebelum: captionSebelum(item.kategoriNama, keparahan),
    deskripsiSesudah: captionSesudah(item.kategoriNama, jarakM),
    keaslianFoto: `Kamera Asli (${jarakM}m)`,
    deteksiAi: deskripsiDeteksiDariKategori(item.kategoriNama),
    tanggapanSaya: item.tanggapanSaya,
    laporanUlang: item.laporanUlang,
    isContoh: false,
  };
}

/** Fallback data contoh untuk pratinjau UI saat database belum terkoneksi. */
export function buatContohVerifikasi(): ItemVerifikasiUi[] {
  const sumber = CONTOH_SEMUA_ADUAN.filter(
    (c) => c.status === "selesai" || c.status === "selesai_terverifikasi",
  );

  const hasil: ItemVerifikasiUi[] = [
    {
      aduanId: "contoh-verif-1",
      kode: "ADH-009210",
      kategori: "Jalan & Jembatan",
      jenisKerusakan: "Jalan Berlubang",
      alamat: "Jl. Wonodri, Kec. Semarang Selatan",
      opdNama: "Dinas Pekerjaan Umum Kota Semarang",
      opdSingkatan: "Dinas PU",
      status: "selesai",
      keparahan: 4,
      skorPrioritas: 92,
      jumlahPelapor: 7,
      skorAi: 94,
      jarakM: 3,
      sisaHari: 12,
      bolehMenilai: true,
      fotoSebelumUrl: buatSvgBeforeAfter("Jalan & Jembatan", "before"),
      fotoSesudahUrl: buatSvgBeforeAfter("Jalan & Jembatan", "after"),
      deskripsiSebelum: "Lubang aspal lebar dan dalam (keparahan 4/5)",
      deskripsiSesudah: "Tambalan aspal baru di titik lokasi. Jarak foto 3 m",
      keaslianFoto: "Kamera Asli (3m)",
      deteksiAi: "Tertutup Penuh",
      tanggapanSaya: null,
      laporanUlang: null,
      isContoh: true,
    },
  ];

  for (const [idx, c] of sumber.entries()) {
    const opd = petakanOpdDariKategori(c.kategori);
    const keparahan = (idx === 0 ? 4 : 3) as 1 | 2 | 3 | 4 | 5;
    const jumlahPelapor = (idx % 4) + 4;
    const status = c.status as "selesai" | "selesai_terverifikasi";
    const kecamatan = ekstrakKecamatan(c.lokasi);
    const skor = hitungSkorPrioritas({
      keparahan,
      dekatLokasiPenting: idx % 2 === 0,
      jumlahPelapor,
      umurHari: 5 + idx,
    });
    const jarakM = 3 + idx;

    hasil.push({
      aduanId: `contoh-verif-${c.id}`,
      kode: c.kode,
      kategori: c.kategori,
      jenisKerusakan: petakanJenisKerusakan(c.kategori, c.deskripsi),
      alamat: c.lokasi || `Kec. ${kecamatan}, Kota Semarang`,
      opdNama: opd.nama,
      opdSingkatan: opd.singkatan,
      status,
      keparahan,
      skorPrioritas: skor,
      jumlahPelapor,
      skorAi: 91 + (idx % 6),
      jarakM,
      sisaHari: status === "selesai" ? 10 + idx : 0,
      bolehMenilai: status === "selesai",
      fotoSebelumUrl: buatSvgBeforeAfter(c.kategori, "before"),
      fotoSesudahUrl: buatSvgBeforeAfter(c.kategori, "after"),
      deskripsiSebelum: captionSebelum(c.kategori, keparahan),
      deskripsiSesudah: captionSesudah(c.kategori, jarakM),
      keaslianFoto: `Kamera Asli (${jarakM}m)`,
      deteksiAi: deskripsiDeteksiDariKategori(c.kategori),
      tanggapanSaya:
        status === "selesai_terverifikasi"
          ? {
              nilai: "beres",
              bintang: 5,
              komentar: "Perbaikan sudah rapi dan akses jalan kembali aman.",
              dibuatPada: new Date("2026-11-20T09:15:00+07:00"),
            }
          : null,
      laporanUlang: null,
      isContoh: true,
    });
  }

  return hasil;
}
