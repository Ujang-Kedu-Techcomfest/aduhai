"use client";

import * as React from "react";
import { ArrowRight, Plus, Search, Send, Trash2 } from "lucide-react";
import { STATUS_ADUAN } from "@/domain/status";
import {
  AvatarInisial,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataList,
  EmptyState,
  FilterTabs,
  FormField,
  Input,
  LencanaOpd,
  ModalKonfirmasi,
  Pagination,
  PrioritasBadge,
  Select,
  Skeleton,
  Spinner,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
  useToast,
  type ArahSort,
} from "@/components/ui";

const CONTOH_BARIS = [
  {
    kode: "ADH-2026-0118",
    kategori: "Jalan & Jembatan",
    lokasi: "Jl. Brigjen Sudiarto, Pedurungan",
    opd: "DPU",
    skor: 91,
    status: "dikerjakan" as const,
  },
  {
    kode: "ADH-2026-0121",
    kategori: "Lampu Penerangan",
    lokasi: "Jl. Majapahit Km 5, Gayamsari",
    opd: "HUB",
    skor: 72,
    status: "menunggu_verifikasi" as const,
  },
  {
    kode: "ADH-2026-0109",
    kategori: "Drainase & Saluran",
    lokasi: "Jl. Kaligawe Raya, Genuk",
    opd: "DPU",
    skor: 54,
    status: "perlu_tinjau_bukti" as const,
  },
  {
    kode: "ADH-2026-0093",
    kategori: "Pohon & Taman",
    lokasi: "Jl. Pemuda No. 14, Semarang Tengah",
    opd: "DLH",
    skor: 32,
    status: "selesai" as const,
  },
];

export function ShowcaseUi() {
  const [tabAktif, setTabAktif] = React.useState("semua");
  const [halaman, setHalaman] = React.useState(1);
  const [arahSort, setArahSort] = React.useState<ArahSort>("desc");
  const [modalTerbuka, setModalTerbuka] = React.useState(false);
  const { tampilkanToast } = useToast();

  const barisUrut = React.useMemo(() => {
    const salinan = [...CONTOH_BARIS];
    if (arahSort === "asc") return salinan.sort((a, b) => a.skor - b.skor);
    if (arahSort === "desc") return salinan.sort((a, b) => b.skor - a.skor);
    return salinan;
  }, [arahSort]);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-muted">
            Fondasi UI · Sementara
          </p>
          <h1 className="text-[28px] font-bold tracking-tight text-fg">
            Sistem Desain ADUHAI
          </h1>
          <p className="text-[14px] text-fg-muted">
            Token warna, tipografi Inter, dan komponen dasar sesuai DESIGN.md.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="sekunder">
            <Search className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            Dokumentasi
          </Button>
          <Button variant="utama">
            <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            Aksi Utama
          </Button>
        </div>
      </header>

      {/* Kartu Sambutan */}
      <Card variant="welcome" className="p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-14 h-64 w-64 rounded-full border-[26px] border-white/[0.06]"
        />
        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div className="flex flex-col gap-1">
            <h2 className="text-[26px] font-bold leading-tight tracking-tight">
              Selamat pagi, Nadia
            </h2>
            <p className="text-[13px] text-white/70">
              Jumat, 20 November 2026 · Kota Semarang
            </p>
            <p className="mt-2 text-[14px] text-white/90">
              Ada 12 laporan menunggu verifikasi dan 1 bukti yang perlu ditinjau hari ini.
            </p>
          </div>
          <div className="flex flex-col items-end gap-3">
            <div className="flex flex-wrap items-center justify-end gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[12px] font-medium text-white">
                <strong className="font-semibold tabular-nums">12</strong> Laporan baru
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[12px] font-medium text-white">
                <strong className="font-semibold tabular-nums">1</strong> Bukti perlu ditinjau
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[12px] font-medium text-white">
                <strong className="font-semibold tabular-nums">5</strong> Lewat batas waktu
              </span>
            </div>
            <Button
              variant="sekunder"
              className="border-transparent bg-card font-semibold text-brand hover:bg-brand-soft"
            >
              Mulai Verifikasi
              <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            </Button>
          </div>
        </div>
      </Card>

      {/* Tombol & Pola Umpan Balik */}
      <Card>
        <CardHeader>
          <CardTitle>Button, Modal Konfirmasi &amp; Toast</CardTitle>
          <CardDescription>
            Varian utama, sekunder, bahaya, ghost, serta modal konfirmasi
            (catatan wajib) dan toast bawah-tengah.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Button variant="utama">
            <Send className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            Utama
          </Button>
          <Button variant="sekunder">Sekunder</Button>
          <Button variant="bahaya" onClick={() => setModalTerbuka(true)}>
            <Trash2 className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            Uji Modal Konfirmasi
          </Button>
          <Button
            variant="sekunder"
            onClick={() =>
              tampilkanToast({
                jenis: "sukses",
                pesan: "Aduan ADH-2026-0118 didisposisikan ke DPU.",
                urungkan: () => {},
              })
            }
          >
            Toast Sukses
          </Button>
          <Button
            variant="ghost"
            onClick={() =>
              tampilkanToast({
                jenis: "gagal",
                pesan: "Gagal menyimpan perubahan. Periksa koneksi Anda.",
              })
            }
          >
            Toast Gagal
          </Button>
          <Button variant="utama" size="sm">
            Kecil (sm)
          </Button>
          <Button variant="utama" loading>
            Memproses
          </Button>
          <Button variant="sekunder" disabled>
            Nonaktif
          </Button>
        </CardContent>
      </Card>

      <ModalKonfirmasi
        terbuka={modalTerbuka}
        onTutup={() => setModalTerbuka(false)}
        judul="Tolak Laporan Masuk?"
        konsekuensi="Laporan ADU-2026-0391 akan berstatus Ditolak dan tidak dapat didisposisikan ke OPD."
        labelKonfirmasi="Tolak Laporan"
        onKonfirmasi={() => {
          setModalTerbuka(false);
          tampilkanToast({
            jenis: "sukses",
            pesan: "Laporan ditolak dengan catatan audit.",
            urungkan: () => {},
          });
        }}
      />

      {/* Status & Prioritas */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>StatusBadge (10 Status Aduan)</CardTitle>
            <CardDescription>
              Pemetaan dari src/lib/status-tampilan.ts (GAMBARAN.md §3.1).
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {STATUS_ADUAN.map((s) => (
              <StatusBadge key={s} status={s} />
            ))}
            <Badge tone="eskalasi">Laporan Ulang</Badge>
            <Badge tone="attention">3 menunggu</Badge>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>PrioritasBadge & Identitas</CardTitle>
            <CardDescription>
              Skor 0–100 tanpa %, lencana OPD gradasi, dan avatar inisial.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-2">
              <PrioritasBadge skor={91} awalan />
              <PrioritasBadge skor={72} />
              <PrioritasBadge skor={48} />
              <PrioritasBadge skor={25} />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <LencanaOpd singkatan="DPU" />
              <LencanaOpd singkatan="HUB" />
              <LencanaOpd singkatan="DLH" />
              <LencanaOpd singkatan="PKM" />
              <LencanaOpd singkatan="TRU" />
              <LencanaOpd singkatan="BPBD" />
              <AvatarInisial nama="Budi Santoso" />
              <AvatarInisial nama="Admin Kota" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Form Input */}
      <Card>
        <CardHeader>
          <CardTitle>Input, Select, Textarea & Error State</CardTitle>
          <CardDescription>
            Garis border-control (#8A94A6) dengan kontras minimal 3:1.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <FormField label="Alamat lokasi" htmlFor="dev-alamat" required>
            <Input
              id="dev-alamat"
              placeholder="Contoh: Jl. Pandanaran No. 12, Semarang"
            />
          </FormField>
          <FormField
            label="Kategori aduan"
            htmlFor="dev-kategori"
            error="Kategori wajib dipilih sebelum disposisi."
            required
          >
            <Select id="dev-kategori" hasError defaultValue="">
              <option value="" disabled>
                Pilih kategori…
              </option>
              <option value="jalan">Jalan &amp; Jembatan</option>
              <option value="lampu">Lampu Penerangan</option>
            </Select>
          </FormField>
          <FormField
            label="Catatan keputusan"
            htmlFor="dev-catatan"
            hint="Minimal 10 karakter untuk jejak audit."
            className="md:col-span-2"
          >
            <Textarea
              id="dev-catatan"
              placeholder="Tuliskan alasan atau instruksi tindak lanjut…"
            />
          </FormField>
        </CardContent>
      </Card>

      {/* FilterTabs + Table + Pagination */}
      <Card>
        <CardHeader>
          <CardTitle>FilterTabs Netral, Tabel & Pagination</CardTitle>
          <CardDescription>
            Tab filter selalu netral (aktif navy, lainnya putih bergaris).
          </CardDescription>
        </CardHeader>
        <div className="px-5 pb-4">
          <FilterTabs
            aktif={tabAktif}
            onUbah={setTabAktif}
            items={[
              { id: "semua", label: "Semua", jumlah: 128 },
              { id: "menunggu", label: "Menunggu Verifikasi", jumlah: 4 },
              { id: "dikerjakan", label: "Dalam Pengerjaan" },
              { id: "selesai", label: "Selesai" },
            ]}
          />
        </div>
        <DataList
          data={barisUrut}
          kunci={(b) => b.kode}
          renderTabel={() => (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Kode</TableHead>
                  <TableHead>Kategori &amp; Lokasi</TableHead>
                  <TableHead>OPD</TableHead>
                  <TableHead
                    sortable
                    sortDirection={arahSort}
                    onSort={() =>
                      setArahSort((prev) => (prev === "desc" ? "asc" : "desc"))
                    }
                  >
                    Skor Prioritas
                  </TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {barisUrut.map((b, idx) => (
                  <TableRow key={b.kode} terpilih={idx === 0}>
                    <TableCell className="font-mono font-medium text-brand">
                      {b.kode}
                    </TableCell>
                    <TableCell>
                      <p className="font-medium text-fg">{b.kategori}</p>
                      <p className="text-[12px] text-fg-muted">{b.lokasi}</p>
                    </TableCell>
                    <TableCell>
                      <LencanaOpd singkatan={b.opd} ukuran="sm" />
                    </TableCell>
                    <TableCell>
                      <PrioritasBadge skor={b.skor} />
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={b.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          renderKartu={(b) => (
            <div className="mx-4 rounded-card border border-border bg-card p-3.5 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[13px] font-semibold text-brand">
                  {b.kode}
                </span>
                <StatusBadge status={b.status} />
              </div>
              <p className="mt-1.5 text-[14px] font-medium text-fg">
                {b.kategori}
              </p>
              <p className="text-[12px] text-fg-muted">{b.lokasi}</p>
              <div className="mt-2.5 flex items-center justify-between gap-2">
                <PrioritasBadge skor={b.skor} />
                <LencanaOpd singkatan={b.opd} ukuran="sm" />
              </div>
            </div>
          )}
        />
        <Pagination
          halaman={halaman}
          totalHalaman={16}
          mulai={1}
          selesai={8}
          totalItem={128}
          onPindah={setHalaman}
        />
      </Card>

      {/* EmptyState, Spinner & Skeleton */}
      <div className="grid gap-4 md:grid-cols-2">
        <EmptyState
          judul="Belum ada aduan di filter ini"
          deskripsi="Ubah kata kunci pencarian atau pilih tab filter lainnya."
          aksi={<Button variant="sekunder">Reset Filter</Button>}
        />
        <Card>
          <CardHeader>
            <CardTitle>Spinner &amp; Skeleton</CardTitle>
            <CardDescription>State memuat konten asinkron.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <Spinner ukuran="sm" />
              <Spinner ukuran="md" />
              <Spinner ukuran="lg" />
              <span className="text-[13px] text-fg-muted">
                Memeriksa bukti perbaikan…
              </span>
            </div>
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-4/5" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
