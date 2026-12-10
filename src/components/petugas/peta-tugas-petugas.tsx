"use client";

import { pasangGayaPetaLembut } from "@/lib/peta-style";
import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import { GERAK_POPUP_PETA } from "@/components/gerak/gerak-popup-peta";
import { buatElemenKantor } from "@/components/peta/marker-kantor";
import { pasangKantorOpd, useKantorOpd } from "@/components/peta/kantor-opd";
import Link from "next/link";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Map as PetaMapLibre } from "maplibre-gl";
import { Building2, Camera, Play, ExternalLink, LocateFixed, MapPin, Navigation, Search, X } from "lucide-react";
import {
  GAYA_LOKASI,
  TombolLokasiPenting,
  lokasiTerdekat,
  pasangLokasiPenting,
  useLokasiPenting,
} from "@/components/admin/lokasi-penting-peta";
import { useTingkatPrioritas } from "@/components/ambang-prioritas";
import { Thumbnail } from "@/components/admin/thumbnail";
import { formatJenisKerusakan } from "@/components/opd/halaman-opd";
import type { TingkatPrioritas } from "@/domain/prioritas";
import { EmptyState, Select } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { TugasPetugas } from "@/server/dal/petugas";
import type { InfoTampilanPetugas } from "@/server/dal/petugas-tampilan";
import {
  BadgeStatusPetugas,
  LoncengHp,
  PilPrioritasPetugas,
  formatJarakSingkat,
  hitungJarakMeter,
  urlNavigasiGoogleMaps,
} from "./halaman-petugas";

/** Cadangan bila titik kantor OPD belum diisi admin (pusat kota). */
const PUSAT_KOTA: { lat: number; lng: number } = { lat: -6.9847, lng: 110.4098 };

const LABEL_PRIORITAS: Record<TingkatPrioritas, string> = {
  kritis: "Kritis",
  tinggi: "Tinggi",
  sedang: "Sedang",
  rendah: "Rendah",
};

function warnaPrioritas(skor: number, tingkatDari: (skor: number) => TingkatPrioritas): string {
  const t = tingkatDari(skor);
  if (t === "kritis") return "#B91C1C";
  if (t === "tinggi") return "#9A3412";
  if (t === "sedang") return "#1D4ED8";
  return "#475569";
}

/** Susun rute nearest-neighbor maksimal 6 titik mulai dari Kantor OPD (atau posisi GPS petugas). */
function susunRuteTerdekat(
  daftar: TugasPetugas[],
  titikAwal: { lat: number; lng: number },
): TugasPetugas[] {
  const kandidat = daftar.slice(0, 6);
  const sisa = [...kandidat];
  const urutan: TugasPetugas[] = [];
  let kini = titikAwal;
  while (sisa.length > 0) {
    let idxMin = 0;
    let dMin = Infinity;
    for (let i = 0; i < sisa.length; i++) {
      const d = hitungJarakMeter(kini, sisa[i].titik);
      if (d < dMin) {
        dMin = d;
        idxMin = i;
      }
    }
    const [berikut] = sisa.splice(idxMin, 1);
    urutan.push(berikut);
    kini = berikut.titik;
  }
  return urutan;
}

export function PetaTugasPetugasClient({
  tugasAktif,
  tugasMenunggu,
  infoAduan,
  singkatanOpd,
}: {
  tugasAktif: TugasPetugas[];
  tugasMenunggu: TugasPetugas[];
  infoAduan: Record<string, InfoTampilanPetugas>;
  singkatanOpd: string;
}) {
  const tingkatDari = useTingkatPrioritas();
  const { sendiri: kantorSendiri } = useKantorOpd();
  const kantor = React.useMemo(() => (kantorSendiri ? { lat: kantorSendiri.lat, lng: kantorSendiri.lng } : PUSAT_KOTA), [kantorSendiri]);
  const [cari, setCari] = React.useState("");
  const [filterHp, setFilterHp] = React.useState<"semua" | "kritis" | "dikerjakan" | "dekat">("semua");
  const [filterStatusDesktop, setFilterStatusDesktop] = React.useState<"aktif" | "menunggu_cek" | "semua">("aktif");
  const [filterPrioritasDesktop, setFilterPrioritasDesktop] = React.useState("");
  const [posisiSaya, setPosisiSaya] = React.useState<{ lat: number; lng: number } | null>(null);
  const [sedangCariLokasi, setSedangCariLokasi] = React.useState(false);

  const semuaGabung = React.useMemo(() => [...tugasAktif, ...tugasMenunggu], [tugasAktif, tugasMenunggu]);
  const q = cari.trim().toLowerCase();

  function mintaLokasiSaya() {
    if (typeof navigator === "undefined" || !navigator.geolocation) return;
    setSedangCariLokasi(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPosisiSaya({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setSedangCariLokasi(false);
      },
      () => {
        setSedangCariLokasi(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  // Saringan daftar HP (M14)
  const daftarHp = React.useMemo(() => {
    let sumber = [...tugasAktif];
    if (filterHp === "kritis") {
      sumber = sumber.filter((t) => tingkatDari(t.skorPrioritas) === "kritis");
    } else if (filterHp === "dikerjakan") {
      sumber = sumber.filter((t) => t.status === "dikerjakan");
    }
    if (q) {
      sumber = sumber.filter((t) => {
        const info = infoAduan[t.id];
        return [t.kode, t.kategoriNama, info?.jenisKerusakan, t.alamat, info?.kecamatanNama]
          .some((v) => v?.toLowerCase().includes(q));
      });
    }
    if (filterHp === "dekat" && posisiSaya) {
      sumber.sort((a, b) => hitungJarakMeter(posisiSaya, a.titik) - hitungJarakMeter(posisiSaya, b.titik));
    }
    return sumber;
  }, [tugasAktif, filterHp, tingkatDari, q, infoAduan, posisiSaya]);

  // Saringan daftar Desktop (D05)
  const daftarDesktop = React.useMemo(() => {
    let sumber =
      filterStatusDesktop === "aktif"
        ? tugasAktif
        : filterStatusDesktop === "menunggu_cek"
          ? tugasMenunggu
          : semuaGabung;
    if (filterPrioritasDesktop) {
      sumber = sumber.filter((t) => tingkatDari(t.skorPrioritas) === filterPrioritasDesktop);
    }
    if (q) {
      sumber = sumber.filter((t) => {
        const info = infoAduan[t.id];
        return [t.kode, t.kategoriNama, info?.jenisKerusakan, t.alamat, info?.kecamatanNama]
          .some((v) => v?.toLowerCase().includes(q));
      });
    }
    return sumber;
  }, [tugasAktif, tugasMenunggu, semuaGabung, filterStatusDesktop, filterPrioritasDesktop, tingkatDari, q, infoAduan]);

  const [dipilihId, setDipilihId] = React.useState<string | null>(() => tugasAktif[0]?.id ?? null);

  const dipilihHp = React.useMemo(
    () => daftarHp.find((t) => t.id === dipilihId) ?? daftarHp[0] ?? null,
    [daftarHp, dipilihId],
  );
  const dipilihDesktop = React.useMemo(
    () => daftarDesktop.find((t) => t.id === dipilihId) ?? null,
    [daftarDesktop, dipilihId],
  );

  const titikAwalRute = posisiSaya ?? kantor;
  const ruteDesktop = React.useMemo(
    () => susunRuteTerdekat(daftarDesktop, titikAwalRute),
    [daftarDesktop, titikAwalRute],
  );

  const totalJarakKm = React.useMemo(() => {
    if (ruteDesktop.length === 0) return 0;
    let meter = 0;
    let dari = titikAwalRute;
    for (const r of ruteDesktop) {
      meter += hitungJarakMeter(dari, r.titik);
      dari = r.titik;
    }
    return Math.max(0.5, meter / 1000);
  }, [ruteDesktop, titikAwalRute]);

  const urlRuteMaps = React.useMemo(() => {
    if (ruteDesktop.length === 0) return null;
    const tujuan = ruteDesktop[ruteDesktop.length - 1];
    const singgah = ruteDesktop
      .slice(0, -1)
      .map((r) => `${r.titik.lat},${r.titik.lng}`)
      .join("|");
    return `https://www.google.com/maps/dir/?api=1&origin=${titikAwalRute.lat},${titikAwalRute.lng}&destination=${tujuan.titik.lat},${tujuan.titik.lng}${
      singgah ? `&waypoints=${encodeURIComponent(singgah)}` : ""
    }&travelmode=driving`;
  }, [ruteDesktop, titikAwalRute]);

  const jumlahKritisHp = React.useMemo(
    () => tugasAktif.filter((t) => tingkatDari(t.skorPrioritas) === "kritis").length,
    [tugasAktif, tingkatDari],
  );
  const jumlahDikerjakanHp = React.useMemo(
    () => tugasAktif.filter((t) => t.status === "dikerjakan").length,
    [tugasAktif],
  );

  return (
    <div>
      {/* ═══════════════════ TAMPILAN PETA PENUH DI HP (M14) ═══════════════════ */}
      <div className="relative h-[calc(100dvh-5.5rem)] w-full overflow-hidden lg:hidden">
        <KanvasPetaPetugas
          daftar={daftarHp}
          urutanRute={[]}
          dipilih={dipilihHp}
          posisiSaya={posisiSaya}
          singkatanOpd={singkatanOpd}
          tampilkanKantor={false}
          onPilih={(t) => setDipilihId(t.id)}
          kelasTombolLokasi="absolute left-3 top-[112px]"
        />

        {/* Bar atas mengambang: Cari + Lonceng + Chip filter (M14) */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 space-y-2.5 p-3">
          <div className="pointer-events-auto flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted"
                strokeWidth={2}
                aria-hidden="true"
              />
              <input
                type="search"
                value={cari}
                onChange={(e) => setCari(e.target.value)}
                placeholder="Cari jalan atau nomor tugas"
                aria-label="Cari jalan atau nomor tugas"
                className="h-11 w-full rounded-full bg-card pl-10 pr-4 text-[16px] text-fg shadow-card ring-1 ring-border placeholder:text-fg-muted focus:outline-none focus:ring-2 focus:ring-brand"
              />
            </div>
            <LoncengHp className="bg-card shadow-card" />
          </div>

          <div className="pointer-events-auto flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {(
              [
                { id: "semua" as const, label: `Semua ${tugasAktif.length}` },
                { id: "kritis" as const, label: `Kritis ${jumlahKritisHp}` },
                { id: "dikerjakan" as const, label: `Dikerjakan ${jumlahDikerjakanHp}` },
                { id: "dekat" as const, label: sedangCariLokasi ? "Mencari GPS…" : "Dekat saya" },
              ] as const
            ).map((chip) => {
              const aktif = filterHp === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => {
                    setFilterHp(chip.id);
                    if (chip.id === "dekat" && !posisiSaya) mintaLokasiSaya();
                  }}
                  className={cn(
                    "inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold shadow-xs transition-colors",
                    aktif ? "bg-brand text-fg-inverse" : "bg-card text-fg ring-1 ring-border hover:bg-subtle",
                  )}
                >
                  {chip.id === "dekat" && <LocateFixed className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />}
                  {chip.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Lembar Tugas mengambang di bawah sesuai Figma M14 */}
        {dipilihHp && (
          <div className="absolute inset-x-3 bottom-4 z-20 mx-auto max-w-md rounded-[20px] border border-border bg-card p-3.5 shadow-[0_12px_32px_-8px_rgb(15_44_89/0.25)]">
            <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-border" aria-hidden="true" />
            {(() => {
              const info = infoAduan[dipilihHp.id];
              const judul = formatJenisKerusakan(info?.jenisKerusakan, dipilihHp.kategoriNama);
              const jarakDariSaya = posisiSaya
                ? `${formatJarakSingkat(hitungJarakMeter(posisiSaya, dipilihHp.titik))} dari Anda`
                : null;
              const subteks = [dipilihHp.alamat || dipilihHp.kode, jarakDariSaya].filter(Boolean).join(", ");

              return (
                <>
                  <Link
                    href={`/petugas/aduan/${dipilihHp.id}?dari=peta`}
                    className="flex items-start gap-3"
                  >
                    <Thumbnail url={info?.fotoUrl ?? null} ukuran="besar" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[16px] font-bold text-fg">{judul}</p>
                      <p className="mt-0.5 truncate text-[12.5px] text-fg-muted">{subteks}</p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <PilPrioritasPetugas skor={dipilihHp.skorPrioritas} />
                        <BadgeStatusPetugas status={dipilihHp.status} label={dipilihHp.label} />
                        <TeksSisaPeta sisaHari={dipilihHp.sisaHari} />
                      </div>
                      <BarisTerdekat titik={dipilihHp.titik} />
                    </div>
                  </Link>

                  <div className="mt-3 grid grid-cols-2 gap-2.5">
                    <a
                      href={urlNavigasiGoogleMaps(dipilihHp.titik.lat, dipilihHp.titik.lng)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-11 items-center justify-center gap-1.5 rounded-[10px] border border-border bg-card px-3 text-[13.5px] font-semibold text-brand transition-colors hover:bg-subtle"
                    >
                      <Navigation className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                      Navigasi
                    </a>
                    <Link
                      href={
                        dipilihHp.label === "baru_diterima"
                          ? `/petugas/aduan/${dipilihHp.id}?dari=peta`
                          : `/petugas/bukti/${dipilihHp.id}`
                      }
                      className="inline-flex h-11 items-center justify-center gap-1.5 rounded-[10px] bg-brand whitespace-nowrap px-2.5 text-[13.5px] font-semibold text-fg-inverse transition-colors hover:bg-brand/92"
                    >
                      {dipilihHp.label === "baru_diterima" ? (
                        <>
                          <Play className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                          Mulai kerjakan
                        </>
                      ) : (
                        <>
                          <Camera className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                          Foto bukti
                        </>
                      )}
                    </Link>
                  </div>
                </>
              );
            })()}
          </div>
        )}
      </div>

      {/* ═══════════════════ TAMPILAN DESKTOP 2 KOLOM (D05 Peta Tugas) ═══════════════════ */}
      <div className="hidden space-y-5 lg:block">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-fg">Peta Tugas</h1>
          <p className="mt-1 text-[14px] text-fg-muted">
            Lokasi tugas aktif Anda untuk merencanakan rute kerja.
          </p>
        </div>

        {/* Toolbar Desktop */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-72">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted"
                strokeWidth={2}
                aria-hidden="true"
              />
              <input
                type="search"
                value={cari}
                onChange={(e) => setCari(e.target.value)}
                placeholder="Cari alamat…"
                aria-label="Cari alamat"
                className="h-10 w-full rounded-control border border-border bg-card pl-10 pr-3.5 text-[14px] text-fg placeholder:text-fg-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
            </div>

            <div className="w-48">
              <Select
                aria-label="Filter status tugas"
                value={filterStatusDesktop}
                onChange={(e) => setFilterStatusDesktop(e.target.value as "aktif" | "menunggu_cek" | "semua")}
              >
                <option value="aktif">Status: Aktif</option>
                <option value="menunggu_cek">Status: Menunggu cek</option>
                <option value="semua">Status: Semua</option>
              </Select>
            </div>

            <div className="w-48">
              <Select
                aria-label="Filter tingkat prioritas"
                value={filterPrioritasDesktop}
                onChange={(e) => setFilterPrioritasDesktop(e.target.value)}
              >
                <option value="">Prioritas: Semua</option>
                <option value="kritis">Prioritas: Kritis</option>
                <option value="tinggi">Prioritas: Tinggi</option>
                <option value="sedang">Prioritas: Sedang</option>
                <option value="rendah">Prioritas: Rendah</option>
              </Select>
            </div>
          </div>

          <span className="text-[13px] font-semibold text-fg-muted-strong tabular-nums">
            {daftarDesktop.length} tugas aktif
          </span>
        </div>

        <div className="flex items-start gap-5">
          {/* Kolom kiri: daftar bernomor + usulan rute hari ini */}
          <div className="w-[340px] shrink-0 space-y-4">
            <div className="overflow-hidden rounded-card border border-border bg-card shadow-card">
              {daftarDesktop.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    ikon={<MapPin className="h-6 w-6" strokeWidth={1.8} />}
                    judul="Tidak ada titik tugas"
                    deskripsi="Ubah filter status atau tingkat prioritas untuk melihat titik lainnya."
                  />
                </div>
              ) : (
                <ul className="max-h-[420px] divide-y divide-border overflow-y-auto">
                  {daftarDesktop.map((t) => {
                    const info = infoAduan[t.id];
                    const judul = formatJenisKerusakan(info?.jenisKerusakan, t.kategoriNama);
                    const idxRute = ruteDesktop.findIndex((r) => r.id === t.id);
                    const jrkKm = hitungJarakMeter(titikAwalRute, t.titik) / 1000;
                    const dipilihIni = dipilihDesktop?.id === t.id;
                    const warna = warnaPrioritas(t.skorPrioritas, tingkatDari);

                    return (
                      <li key={t.id}>
                        <button
                          type="button"
                          onClick={() => setDipilihId(t.id)}
                          className={cn(
                            "flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors",
                            dipilihIni ? "bg-selection-bg" : "hover:bg-subtle/70",
                          )}
                        >
                          <span
                            style={{ backgroundColor: warna }}
                            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11.5px] font-bold text-white tabular-nums"
                          >
                            {idxRute >= 0 ? idxRute + 1 : "•"}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13.5px] font-semibold text-fg">{judul}</span>
                            <span className="block truncate text-[12px] text-fg-muted">
                              {t.skorPrioritas} · {LABEL_PRIORITAS[tingkatDari(t.skorPrioritas)]} ·{" "}
                              {jrkKm.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Kartu Usulan rute hari ini sesuai D05 */}
            {ruteDesktop.length > 0 && (
              <div className="rounded-card border border-border bg-card p-4 shadow-card">
                <p className="text-[14px] font-bold text-fg">Usulan rute hari ini</p>
                <p className="mt-1 text-[12.5px] text-fg-muted">
                  {ruteDesktop.length} titik ·{" "}
                  {totalJarakKm.toLocaleString("id-ID", { maximumFractionDigits: 1 })} km · ±{" "}
                  {Math.max(1, Math.round(ruteDesktop.length * 0.65))} jam
                </p>
                {urlRuteMaps && (
                  <a
                    href={urlRuteMaps}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-control bg-brand px-4 text-[13.5px] font-semibold text-fg-inverse transition-colors hover:bg-brand/92"
                  >
                    Buka Rute di Google Maps
                    <ExternalLink className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Kolom kanan: Kanvas Peta Desktop */}
          <div className="relative h-[580px] min-w-0 flex-1 overflow-hidden rounded-card border border-border bg-card shadow-card">
            <KanvasPetaPetugas
              daftar={daftarDesktop}
              urutanRute={ruteDesktop}
              dipilih={dipilihDesktop}
              posisiSaya={posisiSaya}
              singkatanOpd={singkatanOpd}
              tampilkanKantor
              onPilih={(t) => setDipilihId(t.id)}
            />

            <AnimatePresence>{dipilihDesktop && (
              <motion.div key={dipilihDesktop.id} {...GERAK_POPUP_PETA} className="absolute bottom-4 left-4 z-20 w-[320px] overflow-hidden rounded-card border border-border bg-card shadow-card">
                <div className="relative h-[120px] w-full bg-subtle">
                  {infoAduan[dipilihDesktop.id]?.fotoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={infoAduan[dipilihDesktop.id]!.fotoUrl!}
                      alt={`Foto aduan ${dipilihDesktop.kode}`}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-fg-muted">
                      <Camera className="h-7 w-7" strokeWidth={1.75} aria-hidden="true" />
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setDipilihId(null)}
                    aria-label="Tutup ringkasan titik"
                    className="absolute right-2 top-2 grid h-7 w-7 cursor-pointer place-items-center rounded-full bg-card/90 text-fg-muted-strong shadow-sm hover:bg-card hover:text-fg"
                  >
                    <X className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                  </button>
                  <span className="absolute bottom-2 left-2 rounded-badge bg-card/90 px-2 py-0.5 text-[11.5px] font-semibold tabular-nums text-fg shadow-sm">
                    {dipilihDesktop.kode}
                  </span>
                </div>
                <div className="p-3.5">
                  <p className="text-[14.5px] font-bold leading-snug text-fg">
                    {formatJenisKerusakan(infoAduan[dipilihDesktop.id]?.jenisKerusakan, dipilihDesktop.kategoriNama)}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <PilPrioritasPetugas skor={dipilihDesktop.skorPrioritas} />
                    <BadgeStatusPetugas status={dipilihDesktop.status} label={dipilihDesktop.label} />
                    <TeksSisaPeta sisaHari={dipilihDesktop.sisaHari} />
                  </div>
                  <p className="mt-2 flex items-start gap-1.5 text-[12.5px] text-fg-muted-strong">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-fg-muted" strokeWidth={2} aria-hidden="true" />
                    {[dipilihDesktop.alamat, infoAduan[dipilihDesktop.id]?.kecamatanNama ? `Kec. ${infoAduan[dipilihDesktop.id]!.kecamatanNama}` : null]
                      .filter(Boolean)
                      .join(", ") || "Lokasi terpin"}
                  </p>
                  <BarisTerdekat titik={dipilihDesktop.titik} />
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <a
                      href={urlNavigasiGoogleMaps(dipilihDesktop.titik.lat, dipilihDesktop.titik.lng)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-control border border-border bg-card text-[12.5px] font-semibold text-fg hover:border-border-control hover:bg-subtle"
                    >
                      <Navigation className="h-3.5 w-3.5 text-brand" strokeWidth={2} aria-hidden="true" />
                      Navigasi
                    </a>
                    <Link
                      href={`/petugas/aduan/${dipilihDesktop.id}?dari=peta`}
                      className="inline-flex h-9 items-center justify-center rounded-control bg-brand text-[12.5px] font-semibold text-fg-inverse hover:bg-brand/92"
                    >
                      Lihat Detail
                    </Link>
                  </div>
                </div>
              </motion.div>
            )}</AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}

function KanvasPetaPetugas({
  daftar,
  urutanRute,
  dipilih,
  posisiSaya,
  singkatanOpd,
  tampilkanKantor,
  onPilih,
  kelasTombolLokasi = "absolute left-2.5 top-2.5",
}: {
  kelasTombolLokasi?: string;
  daftar: TugasPetugas[];
  urutanRute: TugasPetugas[];
  dipilih: TugasPetugas | null;
  posisiSaya: { lat: number; lng: number } | null;
  singkatanOpd: string;
  tampilkanKantor: boolean;
  onPilih: (t: TugasPetugas) => void;
}) {
  const tingkatDari = useTingkatPrioritas();
  const { daftar: semuaKantor, sendiri: kantorSendiri } = useKantorOpd();
  const kantor = React.useMemo(() => (kantorSendiri ? { lat: kantorSendiri.lat, lng: kantorSendiri.lng } : PUSAT_KOTA), [kantorSendiri]);
  const wadah = React.useRef<HTMLDivElement>(null);
  const petaRef = React.useRef<PetaMapLibre | null>(null);
  const markersRef = React.useRef<{ remove: () => void }[]>([]);
  const onPilihRef = React.useRef(onPilih);
  const [siap, setSiap] = React.useState(false);
  const lokasi = useLokasiPenting();
  const aturLokasi = React.useRef<(tampil: boolean) => void>(() => {});
  const [tampilLokasi, setTampilLokasi] = React.useState(true);
  const tampilRef = React.useRef(tampilLokasi);
  React.useEffect(() => {
    tampilRef.current = tampilLokasi;
    aturLokasi.current(tampilLokasi);
  }, [tampilLokasi]);

  React.useEffect(() => {
    onPilihRef.current = onPilih;
  });

  React.useEffect(() => {
    let batal = false;
    import("maplibre-gl")
      .then((maplibregl) => {
        if (batal || !wadah.current) return;
        maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
        const pusat: [number, number] = daftar[0]
          ? [daftar[0].titik.lng, daftar[0].titik.lat]
          : [kantor.lng, kantor.lat];
        const p = new maplibregl.Map({
          container: wadah.current,
          center: pusat,
          zoom: 12.6,
          attributionControl: false,
        });
        pasangGayaPetaLembut(p);
        petaRef.current = p;
        p.on("load", () => {
          if (batal) return;
          aturLokasi.current = pasangLokasiPenting(p, maplibregl, lokasi);
          aturLokasi.current(tampilRef.current);
          setSiap(true);
        });
      })
      .catch(() => {});
    return () => {
      batal = true;
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      petaRef.current?.remove();
      petaRef.current = null;
    };
    // Inisialisasi peta sekali saat mount; pembaruan marker dilakukan di efek terpisah.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    const p = petaRef.current;
    if (!p || !siap) return;
    let aktif = true;

    import("maplibre-gl")
      .then((maplibregl) => {
        if (!aktif || !petaRef.current) return;
        markersRef.current.forEach((m) => m.remove());
        markersRef.current = [];

        // Garis rute putus-putus di Desktop
        const idSumber = "rute-petugas";
        const idGaris = "rute-petugas-garis";
        if (p.getLayer(idGaris)) p.removeLayer(idGaris);
        if (p.getSource(idSumber)) p.removeSource(idSumber);

        if (urutanRute.length > 0) {
          const koordinat: [number, number][] = [
            [kantor.lng, kantor.lat],
            ...urutanRute.map((r): [number, number] => [r.titik.lng, r.titik.lat]),
          ];
          p.addSource(idSumber, {
            type: "geojson",
            data: {
              type: "Feature",
              properties: {},
              geometry: { type: "LineString", coordinates: koordinat },
            },
          });
          p.addLayer({
            id: idGaris,
            type: "line",
            source: idSumber,
            paint: {
              "line-color": "#0F2C59",
              "line-width": 2.5,
              "line-dasharray": [2, 2],
              "line-opacity": 0.65,
            },
          });
        }

        // Kantor sendiri (navy) + kantor OPD lain (abu kecil). HP: hanya kantor sendiri agar peta tidak penuh.
        if (kantorSendiri) {
          const lepas = pasangKantorOpd(p, maplibregl, semuaKantor, { sendiriId: kantorSendiri.id, tampilkanLain: tampilkanKantor });
          markersRef.current.push({ remove: lepas });
        } else if (tampilkanKantor) {
          const elKantor = buatElemenKantor(`Kantor ${singkatanOpd}`, "utama", "Titik kantor belum diatur admin");
          markersRef.current.push(new maplibregl.Marker({ element: elKantor }).setLngLat([kantor.lng, kantor.lat]).addTo(p));
          markersRef.current.push({ remove: pasangKantorOpd(p, maplibregl, semuaKantor, { sendiriId: "__tidak_ada__" }) });
        }

        if (posisiSaya) {
          const elSaya = document.createElement("div");
          elSaya.style.cssText =
            "width:18px;height:18px;border-radius:9999px;background:#0F2C59;border:3px solid #fff;box-shadow:0 0 0 8px rgba(15,44,89,0.22);";
          elSaya.title = "Posisi Anda saat ini";
          const mSaya = new maplibregl.Marker({ element: elSaya })
            .setLngLat([posisiSaya.lng, posisiSaya.lat])
            .addTo(p);
          markersRef.current.push(mSaya);
        }

        daftar.forEach((t, idxDaftar) => {
          const idxRute = urutanRute.findIndex((r) => r.id === t.id);
          const warna = warnaPrioritas(t.skorPrioritas, tingkatDari);
          const aktifIni = dipilih?.id === t.id;
          const el = document.createElement("button");
          el.type = "button";
          const ukuran = aktifIni ? 30 : 24;
          el.style.cssText = `width:${ukuran}px;height:${ukuran}px;border-radius:9999px;background:${warna};color:#fff;font-size:11px;font-weight:700;border:2.5px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.28);cursor:pointer;display:flex;align-items:center;justify-content:center;`;
          // Desktop: nomor urut rute. HP (tanpa rute): nomor sesuai urutan daftar/prioritas.
          el.textContent =
            idxRute >= 0 ? String(idxRute + 1) : urutanRute.length === 0 ? String(idxDaftar + 1) : "";
          el.setAttribute("aria-label", `Tugas ${t.kode}`);
          el.addEventListener("click", (ev) => {
            ev.stopPropagation();
            onPilihRef.current(t);
          });
          const m = new maplibregl.Marker({ element: el }).setLngLat([t.titik.lng, t.titik.lat]).addTo(p);
          markersRef.current.push(m);
        });
      })
      .catch(() => {});

    return () => {
      aktif = false;
    };
  }, [daftar, urutanRute, dipilih?.id, posisiSaya, siap, singkatanOpd, tampilkanKantor, tingkatDari, kantor, kantorSendiri, semuaKantor]);

  React.useEffect(() => {
    const p = petaRef.current;
    if (!p || !siap || !dipilih) return;
    p.easeTo({ center: [dipilih.titik.lng, dipilih.titik.lat], duration: 380 });
  }, [dipilih, siap]);

  return (
    <>
      <div ref={wadah} className="h-full w-full" />
      <TombolLokasiPenting
        jumlah={lokasi.length}
        tampil={tampilLokasi}
        onUbah={setTampilLokasi}
        className={cn("z-10", kelasTombolLokasi)}
      />
    </>
  );
}

/** Sisa waktu ringkas: merah bila lewat, kuning bila ≤ 2 hari. */
function TeksSisaPeta({ sisaHari }: { sisaHari: number | null }) {
  if (sisaHari === null) return null;
  const teks = sisaHari < 0 ? `Lewat ${-sisaHari} hari` : sisaHari === 0 ? "Jatuh tempo hari ini" : `Sisa ${sisaHari} hari`;
  return (
    <span
      className={cn(
        "text-[12px] font-semibold",
        sisaHari < 0 ? "text-status-bahaya-fg" : sisaHari <= 2 ? "text-status-menunggu-fg" : "text-fg-muted",
      )}
    >
      {teks}
    </span>
  );
}

/** Satu baris "fasilitas terdekat" (≤ 500 m) untuk ringkasan titik di peta. */
function BarisTerdekat({ titik }: { titik: { lat: number; lng: number } }) {
  const lokasi = useLokasiPenting();
  const t = lokasiTerdekat(titik, lokasi, 500);
  if (!t) return null;
  return (
    <p className="mt-1.5 flex items-center gap-1.5 truncate text-[12.5px] text-fg-muted-strong">
      <Building2 className="h-3.5 w-3.5 shrink-0" style={{ color: GAYA_LOKASI[t.l.jenis]?.warna }} strokeWidth={2} aria-hidden="true" />
      <span className="truncate">
        {t.dalamRadius ? "Dalam radius" : "Dekat"} {t.l.nama} · {Math.round(t.jarak)} m
      </span>
    </p>
  );
}
