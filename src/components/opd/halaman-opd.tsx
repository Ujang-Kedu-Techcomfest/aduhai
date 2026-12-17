"use client";

import * as React from "react";
import { useReducedMotion } from "motion/react";
import { Check } from "lucide-react";
import { useTingkatPrioritas } from "@/components/ambang-prioritas";
import type { StatusAduan } from "@/domain/status";
import { cn } from "@/lib/cn";
import { AvatarInisial, Badge, Button, ResponsiveDialog, StatusBadge } from "@/components/ui";
import type { PetugasUntukPenugasan } from "@/server/dal/opd-tugas";
import { IKON_BELUM_DIMULAI, IKON_LAPORAN_ULANG, IKON_STATUS } from "@/components/ui/ikon-status";

export {
  HalamanAdmin as HalamanOpd,
  KELAS_BARIS,
  KELAS_HALAMAN_ADMIN as KELAS_HALAMAN_OPD,
  KELAS_KARTU,
  KELAS_KEPALA_TABEL,
  KELAS_TABEL,
  KELAS_TD,
  KELAS_TH,
  KELAS_TOMBOL_SEKUNDER,
  KELAS_TOMBOL_UTAMA,
  KELAS_WADAH_TABEL,
  KepalaHalaman,
  KepalaKolom,
  KepalaUrut,
  gayaBarisMasuk,
  useUrutan,
  type ArahUrut,
  type Urutan,
} from "@/components/admin/halaman-admin";

const RELATIF = new Intl.RelativeTimeFormat("id-ID", { numeric: "auto" });

const PETA_JENIS_KERUSAKAN: Record<string, string> = {
  lubang: "Jalan berlubang",
  jalan_berlubang: "Jalan berlubang",
  lubang_jalan: "Jalan berlubang",
  amblas: "Jalan amblas",
  jalan_amblas: "Jalan amblas",
  jalan_retak: "Jalan retak",
  retak: "Jalan retak",
  saluran_tersumbat: "Saluran air tersumbat",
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

/** Ubah kode slug `jenis_kerusakan` (mis. `"saluran_tersumbat"`) menjadi label Bahasa Indonesia rapi. */
export function formatJenisKerusakan(mentah: string | null | undefined, cadangan: string): string {
  const bersih = mentah?.trim();
  if (!bersih || bersih.toLowerCase() === "lainnya") return cadangan;
  const kunci = bersih.toLowerCase();
  if (PETA_JENIS_KERUSAKAN[kunci]) return PETA_JENIS_KERUSAKAN[kunci];
  if (bersih.includes("_")) {
    const kalimat = bersih.replace(/_/g, " ");
    return kalimat.charAt(0).toUpperCase() + kalimat.slice(1);
  }
  return bersih.charAt(0).toUpperCase() + bersih.slice(1);
}

/** Format waktu relatif Bahasa Indonesia ("2 jam yang lalu", "baru saja"). */
export function waktuRelatif(d: Date | string): string {
  const detik = (new Date(d).getTime() - Date.now()) / 1000;
  const satuan: [Intl.RelativeTimeFormatUnit, number][] = [
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  for (const [u, s] of satuan) {
    if (Math.abs(detik) >= s) return RELATIF.format(Math.round(detik / s), u).replace("kemarin dulu", "2 hari lalu");
  }
  return "baru saja";
}

/** Angka KPI beranimasi naik halus, otomatis dimatikan bila pengguna memilih kurangi gerakan. */
export function AngkaNaik({ nilai }: { nilai: number }) {
  const kurangiGerak = useReducedMotion();
  const [tampil, setTampil] = React.useState(nilai);

  React.useEffect(() => {
    if (kurangiGerak || nilai === 0) return;
    let frame = 0;
    const durasi = 650;
    const mulai = performance.now();
    function tick(now: number) {
      const t = Math.min((now - mulai) / durasi, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      setTampil(Math.round(nilai * eased));
      if (t < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [nilai, kurangiGerak]);

  return <span className="tabular-nums">{kurangiGerak || nilai === 0 ? nilai : tampil}</span>;
}

const GAYA_PRIORITAS = {
  kritis: { label: "Kritis", kelas: "bg-prioritas-kritis-bg text-prioritas-kritis-fg" },
  tinggi: { label: "Tinggi", kelas: "bg-prioritas-tinggi-bg text-prioritas-tinggi-fg" },
  sedang: { label: "Sedang", kelas: "bg-prioritas-sedang-bg text-prioritas-sedang-fg" },
  rendah: { label: "Rendah", kelas: "bg-prioritas-rendah-bg text-prioritas-rendah-fg" },
} as const;

/** Pil prioritas lengkap ("Prioritas Kritis · 91/100" atau ringkas "Kritis · 91/100"). */
/** Bentuk sama dengan Badge status (tinggi 24, bulat penuh, garis tipis) agar sejajar di satu baris. */
export function PilPrioritasOpd({ skor }: { skor: number; lengkap?: boolean }) {
  const g = GAYA_PRIORITAS[useTingkatPrioritas()(skor)];
  return (
    <span
      title={`Prioritas ${g.label}, skor ${skor} dari 100`}
      className={cn(
        "inline-flex h-6 items-center whitespace-nowrap rounded-full px-2.5 text-[12px] font-semibold leading-none tabular-nums ring-1 ring-inset ring-current/15",
        g.kelas,
      )}
    >
      {g.label} · {skor}/100
    </span>
  );
}

/**
 * Badge status tugas di panel Operator OPD (Figma 01 & 03):
 * membedakan "Belum dimulai" (petugas belum mulai), "Laporan ulang", dan "Dikerjakan".
 */
export function BadgeStatusTugasOpd({
  status,
  mulaiDikerjakanPada,
  jenisUlang,
}: {
  status: StatusAduan;
  mulaiDikerjakanPada?: string | null;
  jenisUlang?: "belum_beres" | "otomatis" | null;
}) {
  if (jenisUlang && (status === "dikerjakan" || status === "dibuka_kembali")) {
    return <Badge tone="bahaya" ikon={IKON_LAPORAN_ULANG}>Laporan ulang</Badge>;
  }
  if (status === "dikerjakan" && !mulaiDikerjakanPada) {
    return <Badge tone="info" ikon={IKON_BELUM_DIMULAI}>Belum dimulai</Badge>;
  }
  if (status === "dikerjakan") {
    return <Badge tone="dikerjakan" ikon={IKON_STATUS.dikerjakan}>Dikerjakan</Badge>;
  }
  return <StatusBadge status={status} />;
}

/** Teks sisa waktu pengerjaan ("Sisa 3 hari", "Hari ini", "Lewat 1 hari"). */
export function TeksSisaHari({ sisaHari, status }: { sisaHari: number | null; status: StatusAduan }) {
  if (status === "selesai" || status === "selesai_terverifikasi") {
    return <span className="text-fg-muted">Selesai</span>;
  }
  if (status === "menunggu_cek_bukti" || status === "perlu_tinjau_bukti") {
    return <span className="text-fg-muted">Jam berhenti</span>;
  }
  if (sisaHari === null) return <span className="text-fg-muted">–</span>;
  if (sisaHari < 0) {
    return <span className="font-semibold text-status-bahaya-fg">Lewat {Math.abs(sisaHari)} hari</span>;
  }
  if (sisaHari === 0) {
    return <span className="font-semibold text-attention-fg">Hari ini</span>;
  }
  return <span className={cn(sisaHari <= 2 ? "font-medium text-fg" : "text-fg-muted-strong")}>Sisa {sisaHari} hari</span>;
}

/** Bantuan navigasi baris tabel dengan mengabaikan klik tombol/tautan dalam sel & seleksi teks. */
export function navigasiBarisTabel(e: React.MouseEvent<HTMLTableRowElement>, jalankan: () => void) {
  const target = e.target as HTMLElement | null;
  if (target?.closest("a, button, input, select, textarea, [role='button']")) return;
  const sel = window.getSelection();
  if (sel && sel.toString().trim().length > 0) return;
  jalankan();
}

/** Ilustrasi HP kamera untuk kartu "Bukti dari petugas" / "Foto bukti oleh petugas" (Figma 01 & 04). */
export function IlustrasiHpBukti() {
  return (
    <span
      aria-hidden="true"
      className="flex h-16 w-16 shrink-0 items-center justify-center rounded-card bg-brand-soft text-brand"
    >
      <svg width="36" height="44" viewBox="0 0 36 44" fill="none">
        <rect x="6" y="2" width="24" height="40" rx="5" className="fill-card stroke-brand" strokeWidth="2" />
        <line x1="14" y1="6" x2="22" y2="6" className="stroke-brand" strokeWidth="1.75" strokeLinecap="round" />
        <path d="M12 15V12H15M24 12H21M24 12V15M12 25V28H15M24 25V28H21" className="stroke-brand" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="18" cy="20" r="2.25" className="fill-brand" />
        <circle cx="18" cy="36" r="2" className="fill-brand/30" />
      </svg>
    </span>
  );
}

/**
 * Modal pemilihan petugas lapangan (Figma `Modal — Terima & Tugaskan` & `Modal — Ganti Petugas`).
 * Menampilkan daftar petugas urut saran wilayah & beban kerja paling ringan.
 */
export function ModalPilihPetugas({
  terbuka,
  onTutup,
  judul,
  deskripsi,
  catatanBawah,
  labelKonfirmasi,
  daftarPetugas,
  petugasSaatIniId,
  sedangMemproses,
  onKonfirmasi,
}: {
  terbuka: boolean;
  onTutup: () => void;
  judul: string;
  deskripsi: string;
  catatanBawah?: string;
  labelKonfirmasi: string;
  daftarPetugas: PetugasUntukPenugasan[];
  petugasSaatIniId?: string | null;
  sedangMemproses?: boolean;
  onKonfirmasi: (petugasId: string) => void;
}) {
  const defaultId = React.useMemo(() => {
    const kandidat = daftarPetugas.find((p) => p.id !== petugasSaatIniId) ?? daftarPetugas[0];
    return kandidat?.id ?? "";
  }, [daftarPetugas, petugasSaatIniId]);

  const [pilihanManual, setPilihanManual] = React.useState<string | null>(null);
  const dipilih =
    pilihanManual && daftarPetugas.some((p) => p.id === pilihanManual)
      ? pilihanManual
      : defaultId;

  function tutupBersih() {
    setPilihanManual(null);
    onTutup();
  }

  return (
    <ResponsiveDialog
      terbuka={terbuka}
      onTutup={tutupBersih}
      judul={judul}
      deskripsi={deskripsi}
      ukuran="sm"
      footer={
        <>
          <Button variant="sekunder" onClick={tutupBersih} disabled={sedangMemproses}>
            Batal
          </Button>
          <Button
            loading={sedangMemproses}
            disabled={!dipilih || daftarPetugas.length === 0}
            onClick={() => {
              if (!dipilih) return;
              setPilihanManual(null);
              onKonfirmasi(dipilih);
            }}
          >
            {labelKonfirmasi}
          </Button>
        </>
      }
    >
      {daftarPetugas.length === 0 ? (
        <p className="rounded-control border border-border bg-subtle px-3.5 py-3 text-[13.5px] text-fg-muted-strong">
          Belum ada petugas lapangan aktif di OPD Anda. Tambahkan petugas lebih dulu di menu Tim Petugas.
        </p>
      ) : (
        <div role="radiogroup" aria-label="Pilih petugas lapangan" className="flex flex-col gap-2.5">
          {daftarPetugas.map((p) => {
            const aktif = dipilih === p.id;
            const sekarang = petugasSaatIniId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={aktif}
                onClick={() => setPilihanManual(p.id)}
                className={cn(
                  "flex w-full cursor-pointer items-center gap-3 rounded-card border px-3.5 py-2.5 text-left transition-[background-color,border-color,transform] duration-[var(--duration-cepat)] active:scale-[0.99]",
                  aktif
                    ? "border-[1.5px] border-brand bg-selection-bg"
                    : "border-border bg-card hover:border-border-control hover:bg-subtle/60",
                )}
              >
                <AvatarInisial nama={p.nama} ukuran="sm" className="shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-semibold text-fg">{p.nama}</span>
                  <span className="block truncate text-[12px] text-fg-muted">
                    {p.tugasAktif} tugas aktif
                    {p.kecamatanNama ? ` · ${p.kecamatanNama}` : ""}
                    {sekarang ? " (sekarang)" : p.disarankan ? " · disarankan (wilayah sama)" : ""}
                  </span>
                </span>
                {aktif && (
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand text-fg-inverse">
                    <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
      {catatanBawah && <p className="mt-3 text-[12px] text-fg-muted">{catatanBawah}</p>}
    </ResponsiveDialog>
  );
}
