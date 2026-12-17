"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  ClipboardCheck,
  HelpCircle,
  Image as ImageIcon,
  ImagePlus,
  Loader2,
  Map as MapIcon,
  MapPin,
  Pencil,
  RotateCcw,
  ScanSearch,
  Sparkles,
  ThumbsUp,
} from "lucide-react";
import {
  Badge,
  Button,
  Input,
  Select,
  StatusBadge,
  Textarea,
  useToast,
} from "@/components/ui";
import { SalinKode } from "@/components/ui/salin-kode";
import { PitaKepala } from "@/components/publik/header-halaman";
import type { KodeKategori } from "@/domain/kategori";
import type { LokasiPeta } from "@/server/dal/admin-kelola";
import { cn } from "@/lib/cn";
import { PetaPilihLokasi } from "@/components/warga/peta-pilih-lokasi";
import { ModalPilihLokasi } from "@/components/warga/modal-pilih-lokasi";
import {
  siapkanFileFoto,
  tangkapKameraSebagaiFile,
} from "@/components/warga/kompres-foto";
import { ambilPosisiTerbaik } from "@/components/warga/posisi-gps";
import {
  DAFTAR_KATEGORI_LAPORAN,
  type OpsiKategoriLaporan,
  cariKategoriByKode,
  formatTimestampSekarang,
  keparahanDariPreset,
  labelTingkatKeparahan,
  perkirakanAlamatDariKoordinat,
  presetDariKeparahan,
  reverseGeocodeKoordinat,
  type DataAwalLaporUlang,
} from "@/components/warga/lapor-helper";
import type { KandidatCek } from "@/server/lapor/cek-duplikat";
import { kirimTanggapanAksi } from "../verifikasi/actions";
import { analisisFoto, cekDuplikat, kirimLaporan } from "./actions";

type LangkahWizard = 1 | 2 | 3;
type ModeLangkah1 = "ringkas" | "kamera";
type ModePilihanStep3 = "duplikat" | "dukung" | "baru";

interface FotoTerlampir {
  url: string;
  file: File | null;
  nama: string;
  sumber: "kamera" | "galeri";
  waktu: string;
}

const LANGKAH_STEPPER: Array<{
  nomor: LangkahWizard;
  judul: string;
  ringkas: string;
}> = [
  { nomor: 1, judul: "Ambil Foto", ringkas: "Foto bukti & titik GPS" },
  { nomor: 2, judul: "Isi Laporan", ringkas: "Kategori & rincian kondisi" },
  { nomor: 3, judul: "Analisis & Kirim", ringkas: "Cek laporan serupa & kirim" },
];

interface DrafLaporSementara {
  langkah: LangkahWizard;
  foto: FotoTerlampir | null;
  lat: number;
  lng: number;
  alamat: string;
  alamatDieditManual: boolean;
  sumberLokasi: "gps_kamera" | "lokasi_terkini" | "pin_peta";
  kategoriKode: KodeKategori;
  jenisKerusakan: string;
  keparahan: 1 | 2 | 3 | 4 | 5;
  deskripsi: string;
  modeIsiAi: boolean;
  kandidatServer: KandidatCek[];
  indeksKandidat: number;
  pesanCekAi: string | null;
  modeStep3: ModePilihanStep3;
  kirimAnonim: boolean;
}

let drafKembaliLapor: DrafLaporSementara | null = null;

function PratinjauPetaKlik({
  lat,
  lng,
  lokasiPenting = [],
  onBukaModal,
}: {
  lat: number;
  lng: number;
  lokasiPenting?: LokasiPeta[];
  onBukaModal: () => void;
}) {
  return (
    <div className="group relative overflow-hidden rounded-card">
      <PetaPilihLokasi
        lat={lat}
        lng={lng}
        lokasiPenting={lokasiPenting}
        interaktif={false}
        tinggiClass="h-[260px]"
      />
      <button
        type="button"
        onClick={onBukaModal}
        aria-label="Cari alamat atau ubah pin lokasi di jendela peta"
        className="absolute inset-0 cursor-pointer bg-black/0 transition-colors group-hover:bg-black/5"
      />
      <button
        type="button"
        onClick={onBukaModal}
        className="absolute left-3 top-3 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card/95 px-3 py-1.5 text-xs font-semibold text-brand shadow-md transition-[background-color,transform] hover:bg-card active:scale-[0.97]"
      >
        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Ubah titik di peta</span>
      </button>
    </div>
  );
}

export function BuatLaporanClient({
  ulangAwal = null,
  izinGaleri = true,
  lokasiPenting = [],
  daftarKategori = DAFTAR_KATEGORI_LAPORAN,
}: {
  ulangAwal?: DataAwalLaporUlang | null;
  izinGaleri?: boolean;
  lokasiPenting?: LokasiPeta[];
  /** Kategori & jenis kerusakan dari database (Pengaturan admin). */
  daftarKategori?: OpsiKategoriLaporan[];
}) {
  const { tampilkanToast } = useToast();
  const cariKategori = (kode: KodeKategori) =>
    daftarKategori.find((k) => k.kode === kode) ?? cariKategoriByKode(kode);

  const drafAwal = !ulangAwal ? drafKembaliLapor : null;

  // Navigasi 3 langkah (bila datang dari "Belum beres", langsung ke Langkah 3 dengan data lama)
  // Preview dicerminkan bila kamera menghadap pengguna (webcam laptop), seperti aplikasi kamera; foto hasil tetap normal.
  const [cerminkan, setCerminkan] = React.useState(false);
  const [kilat, setKilat] = React.useState(false);
  const [langkah, setLangkah] = React.useState<LangkahWizard>(
    ulangAwal ? 3 : (drafAwal?.langkah ?? 1),
  );
  const [modeLangkah1, setModeLangkah1] = React.useState<ModeLangkah1>("ringkas");

  // Data Langkah 1 (Foto & Lokasi)
  const fotoReferensiAwal = React.useMemo<FotoTerlampir | null>(() => {
    const urlRef = ulangAwal?.fotoSesudahUrl || ulangAwal?.fotoUrl;
    if (!ulangAwal || !urlRef) return null;
    return {
      url: urlRef,
      file: null,
      nama: `Foto Aduan #${ulangAwal.kodeAsal}`,
      sumber: "kamera",
      waktu: `Data laporan #${ulangAwal.kodeAsal}`,
    };
  }, [ulangAwal]);

  const [foto, setFoto] = React.useState<FotoTerlampir | null>(
    ulangAwal ? fotoReferensiAwal : (drafAwal?.foto ?? null),
  );
  const [lat, setLat] = React.useState<number>(
    ulangAwal?.lat ?? drafAwal?.lat ?? -7.0014,
  );
  const [lng, setLng] = React.useState<number>(
    ulangAwal?.lng ?? drafAwal?.lng ?? 110.4281,
  );
  const [alamat, setAlamat] = React.useState<string>(
    ulangAwal?.alamat ??
      drafAwal?.alamat ??
      "Jl. Pandanaran No.45, Pekunden, Kec. Semarang Tengah",
  );
  const [alamatDieditManual, setAlamatDieditManual] = React.useState(
    ulangAwal ? true : (drafAwal?.alamatDieditManual ?? false),
  );
  const [sedangBacaGps, setSedangBacaGps] = React.useState(false);
  const [sumberLokasi, setSumberLokasi] = React.useState<
    "gps_kamera" | "lokasi_terkini" | "pin_peta"
  >(drafAwal?.sumberLokasi ?? "gps_kamera");
  const [modalPetaTerbuka, setModalPetaTerbuka] = React.useState(false);

  // Sub-state Kamera & Input File Lokal
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [kameraSiap, setKameraSiap] = React.useState(false);

  // Data Langkah 2 & 3 (Isi & Identifikasi Kerusakan)
  const [kategoriKode, setKategoriKode] = React.useState<KodeKategori>(
    ulangAwal?.kategoriKode ?? drafAwal?.kategoriKode ?? "jalan_jembatan",
  );
  const [jenisKerusakan, setJenisKerusakan] = React.useState<string>(
    ulangAwal?.jenisKerusakan ?? drafAwal?.jenisKerusakan ?? "Jalan Berlubang",
  );
  const [keparahan, setKeparahan] = React.useState<1 | 2 | 3 | 4 | 5>(
    ulangAwal?.keparahan ?? drafAwal?.keparahan ?? 4,
  );
  const [deskripsi, setDeskripsi] = React.useState<string>(
    drafAwal?.deskripsi ?? "",
  );
  const [modeIsiAi, setModeIsiAi] = React.useState<boolean>(
    drafAwal?.modeIsiAi ?? false,
  );
  const [sedangIsiAi, setSedangIsiAi] = React.useState<boolean>(false);

  // State Langkah 3 (Analisis AI, Duplikat, Anonim, Kirim)
  const [sedangAnalisisStep3, setSedangAnalisisStep3] =
    React.useState<boolean>(false);
  const [sedangKirim, setSedangKirim] = React.useState<boolean>(false);
  const [sedangSeretFoto, setSedangSeretFoto] = React.useState<boolean>(false);
  const [kandidatServer, setKandidatServer] = React.useState<KandidatCek[]>(
    drafAwal?.kandidatServer ?? [],
  );
  const [indeksKandidat, setIndeksKandidat] = React.useState<number>(
    drafAwal?.indeksKandidat ?? 0,
  );
  const [pesanCekAi, setPesanCekAi] = React.useState<string | null>(
    drafAwal?.pesanCekAi ?? null,
  );
  const [pesanGalatKirim, setPesanGalatKirim] = React.useState<string | null>(null);
  const [modeStep3, setModeStep3] = React.useState<ModePilihanStep3>(
    ulangAwal ? "baru" : (drafAwal?.modeStep3 ?? "duplikat"),
  );
  const [kirimAnonim, setKirimAnonim] = React.useState<boolean>(
    drafAwal?.kirimAnonim ?? false,
  );
  const [terkirim, setTerkirim] = React.useState<{
    aduanId?: string | null;
    aduanKode: string | null;
    laporanKode: string | null;
    menungguAi: boolean;
    sebagaiPendukung: boolean;
    anonim: boolean;
    laporanUlang?: {
      kodeAsal: string;
      baru: boolean;
    };
  } | null>(null);

  // Hentikan track kamera di ref tanpa memanggil setState (aman di cleanup effect)
  const hentikanTracksKamera = React.useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  const hentikanStreamKamera = React.useCallback(() => {
    hentikanTracksKamera();
    setKameraSiap(false);
  }, [hentikanTracksKamera]);

  React.useEffect(() => {
    return () => {
      hentikanTracksKamera();
    };
  }, [hentikanTracksKamera]);

  React.useEffect(() => {
    if (!drafKembaliLapor) return;
    const timer = setTimeout(() => {
      drafKembaliLapor = null;
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  // Baca GPS perangkat: tunggu titik yang akurat. Bila gagal, titik lama TIDAK diganti dengan lokasi bawaan.
  const permintaanGpsRef = React.useRef(0);
  const bacaLokasiPerangkat = React.useCallback(
    (sumber: "gps_kamera" | "lokasi_terkini") => {
      setSumberLokasi(sumber);
      const geo = typeof navigator !== "undefined" ? navigator.geolocation : undefined;
      const id = ++permintaanGpsRef.current;

      setSedangBacaGps(true);
      ambilPosisiTerbaik(geo)
        .then(async (pos) => {
          if (id !== permintaanGpsRef.current) return; // sudah ada permintaan GPS yang lebih baru
          const nextLat = Number(pos.lat.toFixed(5));
          const nextLng = Number(pos.lng.toFixed(5));
          setLat(nextLat);
          setLng(nextLng);
          if (!alamatDieditManual) {
            const fallback = perkirakanAlamatDariKoordinat(
              nextLat,
              nextLng,
              lokasiPenting,
            );
            setAlamat(fallback.alamat);
            const hasil = await reverseGeocodeKoordinat(nextLat, nextLng);
            if (hasil?.alamat && id === permintaanGpsRef.current) {
              setAlamat(hasil.alamat);
            }
          }
        })
        .catch(() => {
          // GPS gagal/izin ditolak: titik dibiarkan apa adanya; warga bisa menentukannya di peta.
        })
        .finally(() => {
          if (id === permintaanGpsRef.current) setSedangBacaGps(false);
        });
    },
    [alamatDieditManual, lokasiPenting],
  );

  // Aktifkan stream kamera saat mode kamera dibuka
  React.useEffect(() => {
    if (modeLangkah1 !== "kamera") {
      return;
    }

    let batal = false;
    if (
      typeof navigator !== "undefined" &&
      navigator.mediaDevices?.getUserMedia
    ) {
      navigator.mediaDevices
        .getUserMedia({ video: { facingMode: "environment" }, audio: false })
        .then((stream) => {
          if (batal) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          streamRef.current = stream;
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
          }
          const arah = stream.getVideoTracks()[0]?.getSettings().facingMode;
          setCerminkan(arah !== "environment");
          setKameraSiap(true);
        })
        .catch(() => {
          setKameraSiap(false);
        });
    }

    return () => {
      batal = true;
      hentikanTracksKamera();
    };
  }, [modeLangkah1, hentikanTracksKamera]);

  function bukaModeKamera() {
    setKameraSiap(false);
    setLangkah(1);
    setModeLangkah1("kamera");
    if (!ulangAwal) {
      bacaLokasiPerangkat("gps_kamera");
    }
  }

  function handleSimpanLokasiModal({
    lat: nextLat,
    lng: nextLng,
    alamat: nextAlamat,
  }: {
    lat: number;
    lng: number;
    alamat: string;
  }) {
    setLat(nextLat);
    setLng(nextLng);
    setAlamat(nextAlamat);
    setAlamatDieditManual(true);
    setSumberLokasi("pin_peta");
    setModalPetaTerbuka(false);
  }

  async function handleAmbilFotoKamera() {
    if (!kameraSiap || !videoRef.current || videoRef.current.videoWidth === 0) {
      tampilkanToast({
        jenis: "gagal",
        pesan: izinGaleri
          ? "Kamera belum tersedia di perangkat ini. Gunakan Unggah Galeri untuk melampirkan foto kerusakan."
          : "Kamera belum aktif. Izinkan akses kamera untuk mengambil foto kerusakan.",
      });
      return;
    }

    try {
      const file = await tangkapKameraSebagaiFile(videoRef.current);
      // Kilat singkat sebagai umpan balik "jepret" sebelum berpindah ke ringkasan.
      setKilat(true);
      await new Promise((r) => setTimeout(r, 220));
      setKilat(false);
      const urlHasil = URL.createObjectURL(file);
      const waktu = formatTimestampSekarang();
      setFoto({
        url: urlHasil,
        file,
        nama: file.name,
        sumber: "kamera",
        waktu,
      });
      if (!ulangAwal) {
        bacaLokasiPerangkat("gps_kamera");
      }
      hentikanStreamKamera();
      setModeLangkah1("ringkas");
      if (ulangAwal) {
        setLangkah(3);
      }
      tampilkanToast({
        jenis: "sukses",
        pesan: ulangAwal
          ? "Foto kondisi terbaru berhasil diambil."
          : "Foto kamera berhasil diambil dan lokasi GPS otomatis direkam.",
      });
    } catch {
      tampilkanToast({
        jenis: "gagal",
        pesan: "Gagal menangkap gambar dari kamera. Coba lagi.",
      });
    }
  }

  function bukaGaleriLokal() {
    if (!izinGaleri) {
      tampilkanToast({
        jenis: "gagal",
        pesan: "Pengaturan sistem mewajibkan pengambilan foto langsung dari kamera.",
      });
      return;
    }
    fileInputRef.current?.click();
  }

  async function prosesBerkasFoto(mentah: File) {
    if (!mentah.type.startsWith("image/")) {
      tampilkanToast({
        jenis: "gagal",
        pesan: "Berkas yang dipilih bukan gambar. Gunakan format JPEG, PNG, atau WebP.",
      });
      return;
    }

    try {
      const file = await siapkanFileFoto(mentah);
      const urlHasil = URL.createObjectURL(file);
      hentikanStreamKamera();
      setSedangSeretFoto(false);
      setModeLangkah1("ringkas");
      if (ulangAwal) {
        setLangkah(3);
      }
      setFoto({
        url: urlHasil,
        file,
        nama: mentah.name,
        sumber: "galeri",
        waktu: formatTimestampSekarang(),
      });
      if (!ulangAwal) {
        bacaLokasiPerangkat("lokasi_terkini");
      }
      tampilkanToast({
        jenis: "sukses",
        pesan: ulangAwal
          ? "Foto kondisi terbaru berhasil dilampirkan."
          : "Foto dari penyimpanan perangkat berhasil diunggah. Lokasi terkini otomatis terbaca dan dapat disesuaikan.",
      });
    } catch {
      tampilkanToast({
        jenis: "gagal",
        pesan: "Berkas gambar tidak valid atau gagal diproses. Gunakan format JPEG/PNG/WebP.",
      });
    }
  }

  async function handleUnggahFilePerangkat(
    e: React.ChangeEvent<HTMLInputElement>,
  ) {
    const mentah = e.target.files?.[0];
    e.target.value = "";
    if (!mentah) return;
    await prosesBerkasFoto(mentah);
  }

  function handleDragOverFoto(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    if (!izinGaleri) return;
    e.dataTransfer.dropEffect = "copy";
    if (!sedangSeretFoto) {
      setSedangSeretFoto(true);
    }
  }

  function handleDragLeaveFoto(e: React.DragEvent<HTMLDivElement>) {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setSedangSeretFoto(false);
  }

  async function handleDropFoto(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setSedangSeretFoto(false);
    if (!izinGaleri) {
      tampilkanToast({
        jenis: "gagal",
        pesan: "Pengaturan sistem mewajibkan pengambilan foto langsung dari kamera.",
      });
      return;
    }
    const berkas = e.dataTransfer.files?.[0];
    if (!berkas) return;
    await prosesBerkasFoto(berkas);
  }

  const propsAreaSeretFoto = {
    onDragOver: handleDragOverFoto,
    onDragLeave: handleDragLeaveFoto,
    onDrop: handleDropFoto,
  };

  const overlaySeretFoto = izinGaleri && sedangSeretFoto && (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-1.5 rounded-card border-2 border-dashed border-brand bg-card/90 p-4 text-center backdrop-blur-[2px]">
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand/10 text-brand shadow-xs">
        <ImagePlus className="h-5 w-5" aria-hidden="true" />
      </span>
      <p className="text-xs sm:text-sm font-semibold text-brand">
        Lepaskan foto di sini untuk mengunggah
      </p>
    </div>
  );

  function handleUbahKategori(kodeBaru: string) {
    const kat = cariKategori(kodeBaru as KodeKategori);
    setKategoriKode(kat.kode);
    setJenisKerusakan(kat.jenisKerusakan[0]);
  }

  async function handleIsiOtomatisAi() {
    if (!foto?.file) {
      tampilkanToast({
        jenis: "gagal",
        pesan: "Lampirkan foto kerusakan asli terlebih dahulu agar dapat dianalisis AI.",
      });
      return;
    }

    setSedangIsiAi(true);
    try {
      const fd = new FormData();
      fd.set("foto", foto.file);
      const res = await analisisFoto(fd);
      if (!res.ok) {
        tampilkanToast({ jenis: "gagal", pesan: res.pesan });
        return;
      }
      if (res.ai) {
        setKategoriKode(res.ai.kategoriKode);
        setJenisKerusakan(res.ai.jenisKerusakan);
        setKeparahan(res.ai.keparahan);
        setDeskripsi(res.ai.deskripsi);
        setModeIsiAi(true);
        tampilkanToast({
          jenis: "sukses",
          pesan: "Identifikasi kerusakan berhasil diisi otomatis oleh AI.",
        });
      } else {
        setModeIsiAi(false);
        tampilkanToast({
          jenis: "gagal",
          pesan:
            res.pesanAi ??
            "Analisis AI sedang tidak tersedia. Silakan isi data laporan secara manual.",
        });
      }
    } catch {
      tampilkanToast({
        jenis: "gagal",
        pesan: "Gagal menghubungi layanan analisis AI. Anda dapat mengisi laporan secara manual.",
      });
    } finally {
      setSedangIsiAi(false);
    }
  }

  function handleIsiManual() {
    setModeIsiAi(false);
    tampilkanToast({
      jenis: "sukses",
      pesan: "Mode isi manual aktif — silakan sesuaikan kategori dan deskripsi.",
    });
  }

  const kategoriAktif = cariKategori(kategoriKode);

  function lanjutKeLangkah2() {
    if (!foto?.file) {
      tampilkanToast({
        jenis: "gagal",
        pesan: "Lampirkan foto kerusakan terlebih dahulu sebelum melanjutkan.",
      });
      return;
    }
    setLangkah(2);
  }

  const kandidatDuplikat =
    kandidatServer[indeksKandidat] ?? kandidatServer[0] ?? null;
  const hrefDetailKandidat = kandidatDuplikat
    ? `/warga/aduan/${encodeURIComponent(kandidatDuplikat.kode)}?dari=lapor`
    : null;

  function simpanDrafSebelumLihatDetail() {
    if (ulangAwal) return;
    drafKembaliLapor = {
      langkah,
      foto,
      lat,
      lng,
      alamat,
      alamatDieditManual,
      sumberLokasi,
      kategoriKode,
      jenisKerusakan,
      keparahan,
      deskripsi,
      modeIsiAi,
      kandidatServer,
      indeksKandidat,
      pesanCekAi,
      modeStep3,
      kirimAnonim,
    };
  }

  async function lanjutKeLangkah3() {
    const isi = deskripsi.trim();
    if (isi.length < 10 || isi.length > 500) {
      tampilkanToast({
        jenis: "gagal",
        pesan: "Deskripsi kerusakan wajib diisi 10–500 karakter.",
      });
      return;
    }
    if (!foto?.file) {
      tampilkanToast({
        jenis: "gagal",
        pesan: "Foto kerusakan wajib dilampirkan pada Langkah 1.",
      });
      setLangkah(1);
      return;
    }

    setLangkah(3);
    setSedangAnalisisStep3(true);
    try {
      const fd = new FormData();
      fd.set("foto", foto.file);
      fd.set("lat", String(lat));
      fd.set("lng", String(lng));
      fd.set("kategoriKode", kategoriKode);
      const res = await cekDuplikat(fd);
      if (res.ok) {
        const terurut = [...res.kandidat].sort((a, b) => {
          const samaA = a.ai?.sama ? 1 : 0;
          const samaB = b.ai?.sama ? 1 : 0;
          if (samaA !== samaB) return samaB - samaA;
          const yakA = a.ai?.keyakinan ?? -1;
          const yakB = b.ai?.keyakinan ?? -1;
          if (yakA !== yakB) return yakB - yakA;
          return a.jarakM - b.jarakM;
        });
        setKandidatServer(terurut);
        setIndeksKandidat(0);
        setPesanCekAi(res.pesanAi);
        setPesanGalatKirim(null);
        setModeStep3(terurut.length > 0 ? "duplikat" : "baru");
      } else {
        setKandidatServer([]);
        setIndeksKandidat(0);
        setPesanCekAi(res.pesan);
        setPesanGalatKirim(null);
        setModeStep3("baru");
      }
    } catch {
      setKandidatServer([]);
      setIndeksKandidat(0);
      setPesanCekAi("Pemeriksaan laporan serupa gagal dijalankan. Anda tetap dapat mengirim sebagai laporan baru.");
      setPesanGalatKirim(null);
      setModeStep3("baru");
    } finally {
      setSedangAnalisisStep3(false);
    }
  }

  async function handleKirimLaporanUlang() {
    if (!ulangAwal) return;
    const alasan = deskripsi.trim();
    if (alasan.length < 5 || alasan.length > 500) {
      tampilkanToast({
        jenis: "gagal",
        pesan: "Tuliskan alasan perbaikan belum beres minimal 5–500 karakter.",
      });
      return;
    }

    setSedangKirim(true);
    try {
      const fd = new FormData();
      fd.set("aduanId", ulangAwal.aduanIdAsal);
      fd.set("nilai", "belum_beres");
      fd.set("alasan", alasan);
      if (foto?.file) {
        fd.set("foto", foto.file);
      }

      const res = await kirimTanggapanAksi(fd);
      if (!res.ok) {
        tampilkanToast({ jenis: "gagal", pesan: res.pesan });
        return;
      }

      setTerkirim({
        aduanId: res.laporanUlang?.aduanId ?? null,
        aduanKode: res.laporanUlang?.kode ?? null,
        laporanKode: null,
        menungguAi: false,
        sebagaiPendukung: false,
        anonim: false,
        laporanUlang: {
          kodeAsal: ulangAwal.kodeAsal,
          baru: res.laporanUlang?.baru ?? true,
        },
      });
      tampilkanToast({
        jenis: "sukses",
        pesan: res.laporanUlang
          ? res.laporanUlang.baru
            ? `Tiket laporan ulang #${res.laporanUlang.kode} berhasil dibuka.`
            : `Laporan Anda digabungkan ke tiket laporan ulang aktif #${res.laporanUlang.kode}.`
          : "Laporan ulang berhasil dikirim ke sistem.",
      });
    } catch {
      tampilkanToast({
        jenis: "gagal",
        pesan: "Terjadi gangguan jaringan saat mengirim laporan ulang. Coba lagi.",
      });
    } finally {
      setSedangKirim(false);
    }
  }

  async function handleKirimLaporan() {
    if (ulangAwal) {
      await handleKirimLaporanUlang();
      return;
    }
    if (!foto?.file) {
      tampilkanToast({
        jenis: "gagal",
        pesan: "Silakan ambil atau unggah foto kondisi terbaru terlebih dahulu.",
      });
      setLangkah(1);
      return;
    }
    const isi = deskripsi.trim();
    if (isi.length < 10 || isi.length > 500) {
      tampilkanToast({
        jenis: "gagal",
        pesan: "Deskripsi kerusakan wajib diisi 10–500 karakter.",
      });
      return;
    }

    const sebagaiPendukung = modeStep3 === "dukung" && kandidatDuplikat !== null;
    setPesanGalatKirim(null);
    setSedangKirim(true);
    try {
      const fd = new FormData();
      fd.set("foto", foto.file);
      fd.set("lat", String(lat));
      fd.set("lng", String(lng));
      fd.set("alamat", alamat.trim());
      fd.set("deskripsi", isi);
      fd.set("kategoriKode", kategoriKode);
      fd.set("keparahan", String(keparahan));
      // Jenis kerusakan pilihan warga (dari daftar resmi) selalu ikut, baik hasil Isi Otomatis maupun manual.
      fd.set("jenisKerusakan", jenisKerusakan);
      // AI hanya dipakai bila formulir diisi lewat tombol Isi Otomatis; laporan manual tidak menyentuh AI dan disaring admin.
      if (modeIsiAi) fd.set("dariAi", "true");
      if (sebagaiPendukung && kandidatDuplikat) {
        fd.set("dukungAduanId", kandidatDuplikat.aduanId);
      }

      const res = await kirimLaporan(null, fd);
      if (!res.ok) {
        setPesanGalatKirim(res.pesan);
        tampilkanToast({ jenis: "gagal", pesan: res.pesan });
        return;
      }

      drafKembaliLapor = null;
      setTerkirim({
        aduanKode: res.aduanKode,
        laporanKode: res.laporanKode,
        menungguAi: res.menungguAi,
        sebagaiPendukung,
        anonim: kirimAnonim,
      });
      tampilkanToast({
        jenis: "sukses",
        pesan:
          sebagaiPendukung && res.aduanKode
            ? `Dukungan Anda (${res.laporanKode}) pada aduan #${res.aduanKode} berhasil dikirim.`
            : res.aduanKode
              ? `Aduan #${res.aduanKode} (Laporan ${res.laporanKode}) berhasil masuk ke sistem.`
              : `Laporan ${res.laporanKode} berhasil dikirim dan masuk antrean analisis AI.`,
      });
    } catch {
      const pesan = "Terjadi kesalahan jaringan saat mengirim laporan. Coba lagi.";
      setPesanGalatKirim(pesan);
      tampilkanToast({
        jenis: "gagal",
        pesan,
      });
    } finally {
      setSedangKirim(false);
    }
  }

  const handleResetFormulir = React.useCallback(() => {
    drafKembaliLapor = null;
    setTerkirim(null);
    setLangkah(1);
    setModeLangkah1("ringkas");
    setFoto(null);
    setAlamatDieditManual(false);
    setAlamat("Jl. Pandanaran No.45, Pekunden, Kec. Semarang Tengah");
    setLat(-7.0014);
    setLng(110.4281);
    setKategoriKode("jalan_jembatan");
    setJenisKerusakan("Jalan Berlubang");
    setKeparahan(4);
    setDeskripsi("");
    setModeIsiAi(false);
    setKandidatServer([]);
    setIndeksKandidat(0);
    setPesanCekAi(null);
    setPesanGalatKirim(null);
    setKirimAnonim(false);
    setModeStep3("duplikat");
  }, []);

  const terkirimRef = React.useRef(terkirim);
  React.useEffect(() => {
    terkirimRef.current = terkirim;
  }, [terkirim]);

  const perluResetSaatKembaliRef = React.useRef(false);
  React.useEffect(() => {
    if (perluResetSaatKembaliRef.current && terkirimRef.current) {
      perluResetSaatKembaliRef.current = false;
      queueMicrotask(() => {
        handleResetFormulir();
      });
    }
    return () => {
      if (terkirimRef.current) {
        perluResetSaatKembaliRef.current = true;
        handleResetFormulir();
      }
    };
  }, [handleResetFormulir]);

  const teksSumberLokasi =
    sumberLokasi === "gps_kamera"
      ? "GPS Kamera Aktif"
      : sumberLokasi === "lokasi_terkini"
        ? "Lokasi Terkini Perangkat"
        : "Disesuaikan di Peta";

  const opsiJenisKerusakan = React.useMemo(() => {
    const dasar = kategoriAktif.jenisKerusakan;
    if (jenisKerusakan && !dasar.includes(jenisKerusakan)) {
      return [jenisKerusakan, ...dasar];
    }
    return dasar;
  }, [kategoriAktif.jenisKerusakan, jenisKerusakan]);

  const hrefKembali = ulangAwal
    ? `/warga/laporanku?tab=nilai&kode=${encodeURIComponent(ulangAwal.kodeAsal)}`
    : "/warga/laporanku";

  if (terkirim) {
    if (terkirim.laporanUlang) {
      return (
        <div className="text-fg">
          <PitaKepala>
            <div className="max-w-2xl space-y-2">
              <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-[#BFDBFE]">
                Bukti laporan ulang
              </p>
              <h1 className="text-balance text-[28px] font-bold leading-tight tracking-tight text-white sm:text-[36px]">
                {terkirim.laporanUlang.baru
                  ? "Tiket Laporan Ulang Dibuka"
                  : "Tergabung ke Tiket Laporan Ulang"}
              </h1>
              <p className="text-[15px] leading-relaxed text-white/75 sm:text-[16px]">
                Penilaian hasil perbaikan untuk aduan #{terkirim.laporanUlang.kodeAsal}{" "}
                telah tercatat dan diteruskan untuk ditindaklanjuti kembali.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2.5">
              <Link
                href={`/warga/laporanku?tab=nilai&kode=${encodeURIComponent(terkirim.laporanUlang.kodeAsal)}`}
                className="inline-flex h-10 items-center gap-1.5 rounded-control border border-white/35 bg-white/[0.06] px-4 text-sm font-semibold text-white transition-colors hover:border-white/60 hover:bg-white/15"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Kembali ke Laporanku</span>
              </Link>
            </div>
          </PitaKepala>

          <div className="wadah py-8 sm:py-10">
            <div className="auth-muncul mx-auto max-w-2xl rounded-large border border-border bg-card p-6 shadow-card space-y-6 sm:p-8">
              <div className="flex items-start gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-status-sukses-bg text-status-sukses-fg">
                  <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                </span>
                <div className="min-w-0 space-y-1">
                  <h2 className="text-lg font-bold text-fg sm:text-xl">
                    {terkirim.laporanUlang.baru
                      ? "Tiket Laporan Ulang Berhasil Dibuka"
                      : "Tergabung ke Tiket Laporan Ulang Aktif"}
                  </h2>
                  <p className="text-sm leading-relaxed text-fg-muted-strong">
                    {terkirim.aduanKode
                      ? `Penilaian "Belum beres" untuk #${terkirim.laporanUlang.kodeAsal} telah tercatat dan tiket baru #${terkirim.aduanKode} siap diverifikasi admin.`
                      : `Penilaian "Belum beres" untuk #${terkirim.laporanUlang.kodeAsal} telah berhasil dicatat di sistem.`}
                  </p>
                </div>
              </div>

              <dl className="grid grid-cols-1 gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
                {terkirim.aduanKode && (
                  <div>
                    <dt className="text-xs font-medium text-fg-muted">
                      Kode Aduan Baru
                    </dt>
                    <dd className="mt-1">
                      <SalinKode kode={terkirim.aduanKode} />
                    </dd>
                  </div>
                )}
                <div>
                  <dt className="text-xs font-medium text-fg-muted">
                    Tertaut ke Aduan Asal
                  </dt>
                  <dd className="mt-1 font-semibold text-fg tabular-nums">
                    #{terkirim.laporanUlang.kodeAsal}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-fg-muted">
                    Status Tiket Baru
                  </dt>
                  <dd className="mt-1">
                    <StatusBadge status="menunggu_verifikasi" />
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-fg-muted">
                    Kategori
                  </dt>
                  <dd className="mt-1 font-semibold text-fg">
                    {ulangAwal?.kategoriNama ?? kategoriAktif.nama}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-fg-muted">
                    Tingkat Keparahan
                  </dt>
                  <dd className="mt-1 font-semibold text-fg tabular-nums">
                    {keparahan}/5 ({labelTingkatKeparahan(keparahan)})
                  </dd>
                </div>
              </dl>

              <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
                <Link
                  href={`/warga/laporanku?tab=nilai&kode=${encodeURIComponent(terkirim.laporanUlang.kodeAsal)}`}
                  className="inline-flex h-10 items-center justify-center rounded-control border border-border bg-card px-4 text-sm font-semibold text-fg transition-colors hover:bg-subtle"
                >
                  Kembali ke Laporanku
                </Link>
                <Link
                  href={
                    terkirim.aduanId
                      ? `/warga/aduan/${terkirim.aduanId}`
                      : "/warga/laporanku"
                  }
                  prefetch={false}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-control bg-brand px-5 text-sm font-semibold text-fg-inverse transition-colors hover:bg-brand-hover"
                >
                  <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {terkirim.aduanId ? "Lihat Detail Tiket Baru" : "Lihat di Laporanku"}
                  </span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="text-fg">
        <PitaKepala>
          <div className="max-w-2xl space-y-2">
            <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-[#BFDBFE]">
              Bukti pengiriman
            </p>
            <h1 className="text-balance text-[28px] font-bold leading-tight tracking-tight text-white sm:text-[36px]">
              {terkirim.sebagaiPendukung
                ? "Dukungan Laporan Terkirim"
                : "Laporan Kerusakan Terkirim"}
            </h1>
            <p className="text-[15px] leading-relaxed text-white/75 sm:text-[16px]">
              Terima kasih atas partisipasi Anda. Perkembangan verifikasi hingga
              tindak lanjut petugas dapat dipantau kapan saja di menu Laporanku.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <Link
              href="/warga/laporanku"
              prefetch={false}
              className="inline-flex h-10 items-center gap-1.5 rounded-control border border-white/35 bg-white/[0.06] px-4 text-sm font-semibold text-white transition-colors hover:border-white/60 hover:bg-white/15"
            >
              <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
              <span>Buka Laporanku</span>
            </Link>
          </div>
        </PitaKepala>

        <div className="wadah py-8 sm:py-10">
          <div className="auth-muncul mx-auto max-w-2xl rounded-large border border-border bg-card p-6 shadow-card space-y-6 sm:p-8">
            <div className="flex items-start gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-status-sukses-bg text-status-sukses-fg">
                <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              </span>
              <div className="min-w-0 space-y-1">
                <h2 className="text-lg font-bold text-fg sm:text-xl">
                  {terkirim.sebagaiPendukung
                    ? "Dukungan Laporan Berhasil Dicatat"
                    : "Laporan Kerusakan Berhasil Diterima Sistem"}
                </h2>
                <p className="text-sm leading-relaxed text-fg-muted-strong">
                  {terkirim.sebagaiPendukung && terkirim.aduanKode
                    ? `Laporan Anda (${terkirim.laporanKode}) telah digabungkan sebagai pelapor pendukung pada aduan #${terkirim.aduanKode}.`
                    : terkirim.aduanKode
                      ? `Aduan Anda sudah tercatat dengan kode #${terkirim.aduanKode} dan siap diverifikasi admin.`
                      : `Laporan Anda (${terkirim.laporanKode}) telah diterima sistem dan menunggu analisis AI untuk menerbitkan kode aduan (ADH-...).`}
                </p>
              </div>
            </div>

            <dl className="grid grid-cols-1 gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs font-medium text-fg-muted">
                  Nomor Laporan
                </dt>
                <dd className="mt-1 font-semibold text-fg tabular-nums">
                  {terkirim.laporanKode}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-fg-muted">
                  Kode Aduan
                </dt>
                <dd className="mt-1">
                  {terkirim.aduanKode ? (
                    <SalinKode kode={terkirim.aduanKode} />
                  ) : (
                    <Badge tone="menunggu" ikon={ScanSearch}>
                      Menunggu Analisis AI
                    </Badge>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-fg-muted">
                  Kategori &amp; Jenis
                </dt>
                <dd className="mt-1 font-semibold text-fg">
                  {kategoriAktif.nama} · {jenisKerusakan}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-fg-muted">
                  Tingkat Keparahan
                </dt>
                <dd className="mt-1 font-semibold text-fg tabular-nums">
                  {keparahan}/5 ({labelTingkatKeparahan(keparahan)})
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs font-medium text-fg-muted">
                  Identitas Pelapor
                </dt>
                <dd className="mt-1 font-semibold text-fg">
                  {terkirim.anonim ? "Anonim di peta publik" : "Tercatat atas nama akun Anda"}
                </dd>
              </div>
            </dl>

            {terkirim.menungguAi && (
              <div className="rounded-card bg-page/80 px-4 py-3 text-xs leading-relaxed text-fg-muted-strong">
                Kode aduan resmi (<code className="font-mono font-semibold text-fg">ADH-xxxxxx</code>)
                diterbitkan otomatis setelah pemeriksaan AI selesai memproses foto dan lokasi laporan ini.
              </div>
            )}

            <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
              <Button variant="sekunder" onClick={handleResetFormulir}>
                Buat Laporan Lainnya
              </Button>
              <Link
                href="/warga/laporanku"
                prefetch={false}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-control bg-brand px-5 text-sm font-semibold text-fg-inverse transition-colors hover:bg-brand-hover"
              >
                <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                <span>Lihat di Laporanku</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="text-fg">
      {/* Input file tersembunyi untuk langsung memilih gambar dari penyimpanan perangkat */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleUnggahFilePerangkat}
        className="hidden"
      />

      {/* Pita Kepala Seragam dengan Halaman Warga & Publik */}
      <PitaKepala>
        <div className="max-w-2xl space-y-2">
          <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-[#BFDBFE]">
            {ulangAwal ? "Laporan ulang" : "Pelaporan warga"}
          </p>
          <h1 className="text-balance text-[28px] font-bold leading-tight tracking-tight text-white sm:text-[36px]">
            {ulangAwal
              ? `Buka Tiket Laporan Ulang (#${ulangAwal.kodeAsal})`
              : "Buat Laporan Kerusakan"}
          </h1>
          <p className="text-[15px] leading-relaxed text-white/75 sm:text-[16px]">
            {ulangAwal
              ? "Data kategori, lokasi, dan keparahan diambil otomatis dari aduan asal. Jelaskan bagian yang belum beres untuk membuka tiket aduan baru."
              : "Lampirkan foto kerusakan di lokasi, lengkapi rincian kondisi lapangan, dan periksa kecocokan laporan serupa sebelum mengirim aduan."}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <Link
            href={hrefKembali}
            prefetch={false}
            className="inline-flex h-10 items-center gap-1.5 rounded-control border border-white/35 bg-white/[0.06] px-4 text-sm font-semibold text-white transition-colors hover:border-white/60 hover:bg-white/15"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Kembali ke Laporanku</span>
          </Link>
          <Link
            href="/warga/bantuan"
            className="inline-flex h-10 items-center gap-1.5 rounded-control border border-white/25 px-3.5 text-sm font-semibold text-white/90 transition-colors hover:border-white/55 hover:bg-white/10 hover:text-white"
          >
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
            <span>Panduan</span>
          </Link>
        </div>
      </PitaKepala>

      <div className="wadah space-y-6 py-7 sm:py-9">
        {/* Stepper Ringkas 1 Baris */}
        <section
          aria-label="Tahapan pembuatan laporan"
          className="rounded-large border border-border bg-card px-5 py-4 shadow-card sm:px-7"
        >
          <nav aria-label="Langkah formulir laporan">
            <ol className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              {LANGKAH_STEPPER.map((item, index) => {
                const selesai = langkah > item.nomor;
                const aktif = langkah === item.nomor;
                const bisaKlik = !ulangAwal && item.nomor < langkah;

                return (
                  <React.Fragment key={item.nomor}>
                    <li className="flex items-center">
                      <button
                        type="button"
                        disabled={!bisaKlik}
                        onClick={() => {
                          if (bisaKlik) {
                            setModeLangkah1("ringkas");
                            setLangkah(item.nomor);
                          }
                        }}
                        aria-current={aktif ? "step" : undefined}
                        className={cn(
                          "flex items-center gap-3 text-left transition-opacity",
                          bisaKlik ? "cursor-pointer hover:opacity-85" : "cursor-default",
                        )}
                      >
                        <span
                          className={cn(
                            "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold tabular-nums transition-colors",
                            selesai || aktif
                              ? "bg-brand text-fg-inverse"
                              : "border border-border bg-page text-fg-muted",
                          )}
                        >
                          {item.nomor}
                        </span>
                        <span className="min-w-0">
                          <span
                            className={cn(
                              "block text-sm whitespace-nowrap sm:text-[15px]",
                              aktif || selesai
                                ? "font-bold text-fg"
                                : "font-medium text-fg-muted",
                            )}
                          >
                            {item.judul}
                          </span>
                          <span className="hidden text-xs text-fg-muted sm:block">
                            {item.ringkas}
                          </span>
                        </span>
                      </button>
                    </li>

                    {index < LANGKAH_STEPPER.length - 1 && (
                      <div
                        aria-hidden="true"
                        className={cn(
                          "mx-4 hidden h-[2px] flex-1 rounded-full transition-colors sm:block",
                          langkah > item.nomor ? "bg-brand" : "bg-border",
                        )}
                      />
                    )}
                  </React.Fragment>
                );
              })}
            </ol>
          </nav>
        </section>

        {/* Konten Langkah Aktif (animate-ganti memakai fill-mode backwards, aman untuk dropdown Select) */}
        <div key={`${langkah}-${modeLangkah1}`} className="animate-ganti">
          {/* ==================== LANGKAH 1: AMBIL FOTO & LOKASI ==================== */}
          {langkah === 1 && (
            <>
              {modeLangkah1 === "kamera" && (
                // Layar penuh ala aplikasi kamera: viewfinder memenuhi layar, kontrol di atas & bawah.
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-label="Ambil foto kerusakan"
                  className="fixed inset-0 z-[60] flex flex-col bg-black text-white"
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      hentikanStreamKamera();
                      setModeLangkah1("ringkas");
                      if (ulangAwal) setLangkah(3);
                    }
                  }}
                >
                  {/* Bilah atas: lokasi + status GPS */}
                  <div className="flex items-center justify-between gap-3 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6">
                    <div className="flex min-w-0 items-center gap-1.5 text-[12.5px] font-medium text-white/90">
                      <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{alamat}</span>
                      <span className="hidden shrink-0 tabular-nums text-white/55 sm:inline">
                        · {lat.toFixed(4)}, {lng.toFixed(4)}
                      </span>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-xs font-medium">
                      <span className="relative flex h-2 w-2" aria-hidden="true">
                        {!sedangBacaGps && (
                          <span className="absolute inset-0 animate-ping rounded-full bg-[#22C55E]/70 motion-reduce:hidden" />
                        )}
                        <span className={cn("relative h-2 w-2 rounded-full", sedangBacaGps ? "bg-[#F59E0B]" : "bg-[#22C55E]")} />
                      </span>
                      {sedangBacaGps ? "Membaca GPS…" : "GPS aktif"}
                    </span>
                  </div>

                  {/* Viewfinder: HP memenuhi layar (cover), layar lebar utuh tanpa terpotong (contain) */}
                  <div className="relative min-h-0 flex-1">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className={cn(
                        "absolute inset-0 h-full w-full object-cover sm:object-contain",
                        kameraSiap ? "block" : "hidden",
                        cerminkan && "-scale-x-100",
                      )}
                    />
                    {!kameraSiap && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center">
                        <Loader2 className="h-7 w-7 animate-spin text-white/60" aria-hidden="true" />
                        <p className="text-sm font-semibold">Menyiapkan kamera…</p>
                        <p className="max-w-sm text-xs leading-relaxed text-white/65">
                          {izinGaleri
                            ? "Izinkan akses kamera pada peramban, atau pilih Galeri untuk melampirkan foto (JPEG/PNG/WebP)."
                            : "Izinkan akses kamera pada peramban untuk memotret kerusakan langsung di lokasi."}
                        </p>
                      </div>
                    )}
                    {kameraSiap && (
                      <div className="pointer-events-none absolute inset-[8%] sm:hidden" aria-hidden="true">
                        <span className="absolute left-0 top-0 h-7 w-7 rounded-tl-lg border-l-2 border-t-2 border-white/75" />
                        <span className="absolute right-0 top-0 h-7 w-7 rounded-tr-lg border-r-2 border-t-2 border-white/75" />
                        <span className="absolute bottom-0 left-0 h-7 w-7 rounded-bl-lg border-b-2 border-l-2 border-white/75" />
                        <span className="absolute bottom-0 right-0 h-7 w-7 rounded-br-lg border-b-2 border-r-2 border-white/75" />
                      </div>
                    )}
                    <div
                      aria-hidden="true"
                      className={cn(
                        "pointer-events-none absolute inset-0 bg-white transition-opacity",
                        kilat ? "opacity-80 duration-75" : "opacity-0 duration-300",
                      )}
                    />
                  </div>

                  {/* Bilah bawah: Batal · Rana · Galeri */}
                  <div className="px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 sm:px-6">
                    <p className="mb-4 text-center text-xs text-white/65">
                      Arahkan kamera ke kerusakan dari jarak 1–2 meter, lalu tekan tombol bulat.
                    </p>
                    <div className="mx-auto grid max-w-md grid-cols-[1fr_auto_1fr] items-center gap-4">
                      <button
                        type="button"
                        autoFocus
                        onClick={() => {
                          hentikanStreamKamera();
                          setModeLangkah1("ringkas");
                          if (ulangAwal) setLangkah(3);
                        }}
                        className="justify-self-start cursor-pointer rounded-control px-3 py-2 text-sm font-semibold text-white/90 transition-colors hover:bg-white/10"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={!kameraSiap}
                        onClick={handleAmbilFotoKamera}
                        aria-label="Ambil foto"
                        title="Ambil foto"
                        className="grid h-[74px] w-[74px] cursor-pointer place-items-center rounded-full border-4 border-white transition-transform duration-150 active:scale-90 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <span className="h-[58px] w-[58px] rounded-full bg-white transition-transform duration-150 hover:scale-95" />
                      </button>
                      <div className="justify-self-end">
                        {izinGaleri && (
                          <button
                            type="button"
                            onClick={() => {
                              hentikanStreamKamera();
                              setModeLangkah1("ringkas");
                              bukaGaleriLokal();
                            }}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-control px-3 py-2 text-sm font-semibold text-white/90 transition-colors hover:bg-white/10"
                          >
                            <ImagePlus className="h-4 w-4" aria-hidden="true" />
                            Galeri
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {modeLangkah1 === "ringkas" && (
                <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
                  {/* Kartu Kiri: 1. Foto Kerusakan */}
                  <section
                    className="flex flex-col justify-between gap-5 rounded-large border border-border bg-card p-5 shadow-card sm:p-6 lg:col-span-6"
                    {...propsAreaSeretFoto}
                  >
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h2 className="text-[16px] font-bold text-fg">
                            1. Foto Kerusakan
                          </h2>
                          <p className="mt-0.5 text-xs text-fg-muted">
                            {izinGaleri
                              ? "Ambil langsung di lokasi atau unggah dari galeri"
                              : "Ambil foto langsung menggunakan kamera perangkat"}
                          </p>
                        </div>
                        <span
                          className={cn(
                            "shrink-0 text-xs font-medium",
                            foto ? "text-status-sukses-fg" : "text-fg-muted",
                          )}
                        >
                          {foto
                            ? foto.sumber === "kamera"
                              ? "Kamera · GPS"
                              : "Dari Galeri"
                            : "Belum ada foto"}
                        </span>
                      </div>

                      {foto ? (
                        <div className="space-y-3">
                          <div
                            className={cn(
                              "relative aspect-[16/10] w-full overflow-hidden rounded-card border bg-subtle transition-colors",
                              sedangSeretFoto && izinGaleri
                                ? "border-brand ring-2 ring-brand/25"
                                : "border-border",
                            )}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={foto.url}
                              alt={foto.nama}
                              className="h-full w-full object-cover"
                            />
                            <div className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-control bg-card/95 px-2.5 py-1 text-[11px] font-semibold text-fg shadow-xs tabular-nums">
                              <Camera className="h-3 w-3 text-brand" aria-hidden="true" />
                              <span>{foto.waktu}</span>
                            </div>
                            {overlaySeretFoto}
                          </div>
                          <p className="text-xs leading-relaxed text-fg-muted-strong">
                            {izinGaleri
                              ? "Foto siap digunakan. Anda tetap dapat memotret ulang atau menyeret berkas gambar lain ke area ini."
                              : "Foto dari kamera perangkat siap digunakan untuk pemeriksaan laporan."}
                          </p>
                        </div>
                      ) : (
                        <div
                          className={cn(
                            "relative flex min-h-[280px] flex-col items-center justify-center rounded-card border border-dashed p-6 text-center transition-colors",
                            sedangSeretFoto && izinGaleri
                              ? "border-2 border-brand bg-brand-soft/60"
                              : "border-border-control bg-page/75",
                          )}
                        >
                          {overlaySeretFoto}
                          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-soft text-brand">
                            <ImageIcon className="h-6 w-6" aria-hidden="true" />
                          </span>
                          <h3 className="mt-3.5 text-base font-bold text-fg">
                            Belum ada foto kerusakan
                          </h3>
                          <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-fg-muted-strong sm:text-sm">
                            {izinGaleri
                              ? "Ambil foto langsung di lokasi (GPS otomatis aktif), atau seret & lepas gambar dari perangkat ke area ini."
                              : "Ambil foto langsung di lokasi (GPS otomatis aktif) untuk melaporkan kerusakan."}
                          </p>
                          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                            <button
                              type="button"
                              onClick={bukaModeKamera}
                              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-control bg-brand px-4 text-sm font-semibold text-fg-inverse shadow-xs transition-colors hover:bg-brand-hover"
                            >
                              <Camera className="h-4 w-4" aria-hidden="true" />
                              <span>Ambil Foto</span>
                            </button>
                            {izinGaleri && (
                              <Button
                                variant="sekunder"
                                onClick={bukaGaleriLokal}
                              >
                                <ImagePlus className="h-4 w-4" aria-hidden="true" />
                                <span>Unggah Galeri</span>
                              </Button>
                            )}
                          </div>
                          <p className="mt-4 text-[11.5px] text-fg-muted">
                            Format didukung: JPEG, PNG, atau WebP · Kompresi otomatis
                          </p>
                        </div>
                      )}
                    </div>

                    {foto && (
                      <div
                        className={cn(
                          "grid grid-cols-1 gap-2.5",
                          izinGaleri && "sm:grid-cols-2",
                        )}
                      >
                        <button
                          type="button"
                          onClick={bukaModeKamera}
                          className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-control bg-brand px-4 text-sm font-semibold text-fg-inverse transition-colors hover:bg-brand-hover"
                        >
                          <Camera className="h-4 w-4" aria-hidden="true" />
                          <span>Ambil Ulang Foto</span>
                        </button>
                        {izinGaleri && (
                          <Button
                            variant="sekunder"
                            onClick={bukaGaleriLokal}
                          >
                            <ImagePlus className="h-4 w-4" aria-hidden="true" />
                            <span>Unggah Galeri</span>
                          </Button>
                        )}
                      </div>
                    )}
                  </section>

                  {/* Kartu Kanan: 2. Titik Lokasi Kerusakan */}
                  <section className="flex flex-col justify-between gap-5 rounded-large border border-border bg-card p-5 shadow-card sm:p-6 lg:col-span-6">
                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h2 className="text-[16px] font-bold text-fg">
                            2. Titik Lokasi Kerusakan
                          </h2>
                          <p className="mt-0.5 text-xs text-fg-muted">
                            Pastikan pin berada tepat di lokasi kerusakan
                          </p>
                        </div>
                        {foto ? (
                          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-status-sukses-bg px-2.5 py-1 text-xs font-semibold text-status-sukses-fg">
                            <Check className="h-3.5 w-3.5" strokeWidth={2.6} aria-hidden="true" />
                            {teksSumberLokasi}
                          </span>
                        ) : (
                          <span className="shrink-0 text-xs font-medium text-fg-muted">
                            Menunggu foto
                          </span>
                        )}
                      </div>

                      {foto ? (
                        <div className="space-y-4">
                          <PratinjauPetaKlik
                            lat={lat}
                            lng={lng}
                            lokasiPenting={lokasiPenting}
                            onBukaModal={() => setModalPetaTerbuka(true)}
                          />

                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <label
                                htmlFor="alamat-step1"
                                className="text-xs font-semibold text-fg"
                              >
                                Alamat Lokasi Kerusakan
                              </label>
                              <button
                                type="button"
                                onClick={() => {
                                  setAlamatDieditManual(false);
                                  bacaLokasiPerangkat("lokasi_terkini");
                                }}
                                className="cursor-pointer text-xs font-semibold text-brand hover:underline"
                              >
                                {sedangBacaGps ? "Membaca lokasi..." : "Deteksi lokasi terkini"}
                              </button>
                            </div>
                            <Input
                              id="alamat-step1"
                              value={alamat}
                              onChange={(e) => {
                                setAlamatDieditManual(true);
                                setAlamat(e.target.value);
                              }}
                              placeholder="Contoh: Jl. Pandanaran No.45, Kec. Semarang Tengah"
                            />
                            <p className="text-xs text-fg-muted-strong tabular-nums">
                              Koordinat: {lat.toFixed(4)}, {lng.toFixed(4)} ·{" "}
                              <span className="font-semibold text-brand">
                                {teksSumberLokasi}
                              </span>
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="flex min-h-[280px] flex-col items-center justify-center rounded-card bg-page p-6 text-center">
                          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-soft text-brand">
                            <MapIcon className="h-5 w-5" aria-hidden="true" />
                          </span>
                          <h3 className="mt-3 text-sm font-bold text-fg">
                            Peta aktif setelah foto dilampirkan
                          </h3>
                          <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-fg-muted-strong sm:text-sm">
                            Saat memotret dengan <strong className="text-fg">Kamera</strong>,
                            GPS otomatis merekam titik lokasi. Saat memilih dari{" "}
                            <strong className="text-fg">Galeri</strong>, Anda dapat mencari
                            alamat atau menggeser pin langsung di peta Kota Semarang.
                          </p>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={!foto}
                      onClick={lanjutKeLangkah2}
                      className={cn(
                        "inline-flex h-11 w-full items-center justify-center gap-2 rounded-control text-sm font-semibold transition-colors",
                        foto
                          ? "cursor-pointer bg-brand text-fg-inverse hover:bg-brand-hover"
                          : "cursor-not-allowed border border-border bg-subtle text-fg-muted",
                      )}
                    >
                      <span>Selanjutnya: Isi Rincian Laporan</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </section>
                </div>
              )}
            </>
          )}

          {/* ==================== LANGKAH 2: ISI LAPORAN ==================== */}
          {langkah === 2 && (
            <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
              {/* Kartu Ringkasan Foto & Lokasi Kiri: tinggi disamakan dengan kartu form */}
              <aside className="flex flex-col gap-4 rounded-large border border-border bg-card p-5 shadow-card sm:p-6 lg:col-span-5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[16px] font-bold text-fg">Bukti &amp; Lokasi</h2>
                  <button
                    type="button"
                    onClick={() => setLangkah(1)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-control px-2 py-1 text-xs font-semibold text-brand transition-colors hover:bg-selection-bg"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Ubah
                  </button>
                </div>

                {foto && (
                  <div className="relative aspect-[16/10] w-full overflow-hidden rounded-card border border-border bg-subtle">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={foto.url} alt={foto.nama} className="h-full w-full object-cover" />
                    <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-control bg-card/95 px-2.5 py-1 text-[11px] font-semibold text-fg shadow-xs tabular-nums">
                      <Camera className="h-3 w-3 text-brand" aria-hidden="true" />
                      {foto.waktu}
                    </span>
                  </div>
                )}

                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-fg-muted" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-semibold leading-snug text-fg">{alamat}</p>
                    <p className="mt-0.5 text-xs text-fg-muted tabular-nums">
                      {lat.toFixed(4)}, {lng.toFixed(4)} · {teksSumberLokasi}
                    </p>
                  </div>
                </div>
              </aside>

              {/* Kartu Form Informasi Kerusakan Kanan (tanpa overflow-hidden agar menu Select tidak terpotong) */}
              <section className="space-y-5 rounded-large border border-border bg-card p-5 shadow-card sm:p-6 lg:col-span-7">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-[16px] font-bold text-fg">
                      Informasi Kerusakan
                    </h2>
                    <p className="mt-0.5 text-xs text-fg-muted">
                      Isi manual atau bantu analisis otomatis dari foto
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={sedangIsiAi}
                      onClick={handleIsiOtomatisAi}
                      className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-control bg-brand px-3.5 text-xs font-semibold text-fg-inverse shadow-xs transition-colors hover:bg-brand-hover disabled:opacity-60"
                    >
                      {sedangIsiAi ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {sedangIsiAi ? "Menganalisis..." : "Isi Otomatis (AI)"}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={handleIsiManual}
                      className={cn(
                        "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-control border px-3.5 text-xs font-semibold transition-colors",
                        !modeIsiAi
                          ? "border-brand bg-selection-bg text-brand"
                          : "border-border bg-card text-fg hover:bg-subtle",
                      )}
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Isi Manual</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-5">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-fg">
                        Kategori Infrastruktur
                      </label>
                      <Select
                        value={kategoriKode}
                        onValueChange={handleUbahKategori}
                        options={daftarKategori.map((k) => ({
                          value: k.kode,
                          label: k.nama,
                        }))}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-fg">
                        Jenis Kerusakan
                      </label>
                      <Select
                        value={
                          opsiJenisKerusakan.includes(jenisKerusakan)
                            ? jenisKerusakan
                            : opsiJenisKerusakan[0]
                        }
                        onValueChange={setJenisKerusakan}
                        options={opsiJenisKerusakan.map((j) => ({
                          value: j,
                          label: j,
                        }))}
                      />
                    </div>
                  </div>

                  {/* Perkiraan Tingkat Kerusakan */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-fg">
                        Perkiraan Tingkat Kerusakan
                      </span>
                      <span className="text-xs text-fg-muted-strong tabular-nums">
                        Skala terpilih: <strong className="text-fg">{keparahan}/5</strong>
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2.5">
                      {(
                        [
                          { id: "ringan", label: "Ringan", sub: "Skala 2/5" },
                          { id: "sedang", label: "Sedang", sub: "Skala 3/5" },
                          { id: "berat", label: "Berat", sub: "Skala 4/5" },
                        ] as const
                      ).map((opsi) => {
                        const terpilih = presetDariKeparahan(keparahan) === opsi.id;
                        return (
                          <button
                            key={opsi.id}
                            type="button"
                            onClick={() => setKeparahan(keparahanDariPreset(opsi.id))}
                            aria-pressed={terpilih}
                            className={cn(
                              "flex cursor-pointer items-center gap-2.5 rounded-control border px-3.5 py-2.5 text-left transition-colors",
                              terpilih
                                ? "border-brand bg-selection-bg text-brand"
                                : "border-border bg-card text-fg hover:bg-subtle",
                            )}
                          >
                            <span
                              className={cn(
                                "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
                                terpilih
                                  ? "border-brand bg-brand"
                                  : "border-border-control bg-card",
                              )}
                            >
                              {terpilih && (
                                <span className="h-1.5 w-1.5 rounded-full bg-white" />
                              )}
                            </span>
                            <span className="min-w-0">
                              <span className="block text-sm font-semibold leading-tight">
                                {opsi.label}
                              </span>
                              <span className="block text-[11px] text-fg-muted tabular-nums">
                                {opsi.sub}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="deskripsi-step2"
                        className="text-xs font-semibold text-fg"
                      >
                        Deskripsi Kerusakan
                      </label>
                      <span className="text-[11px] text-fg-muted tabular-nums">
                        {deskripsi.trim().length}/500 · min. 10 karakter
                      </span>
                    </div>
                    <Textarea
                      id="deskripsi-step2"
                      value={deskripsi}
                      maxLength={500}
                      onChange={(e) => setDeskripsi(e.target.value)}
                      placeholder="Jelaskan kondisi kerusakan, perkiraan ukuran, patokan lokasi, atau dampaknya terhadap pengguna jalan..."
                      rows={4}
                    />
                  </div>

                  <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
                    <Button
                      variant="sekunder"
                      className="h-10"
                      onClick={() => setLangkah(1)}
                    >
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      <span>Sebelumnya</span>
                    </Button>
                    <button
                      type="button"
                      onClick={lanjutKeLangkah3}
                      className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-control bg-brand px-5 text-sm font-semibold text-fg-inverse transition-colors hover:bg-brand-hover"
                    >
                      <span>Selanjutnya: Analisis &amp; Kirim</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* ==================== LANGKAH 3: ANALISIS & KIRIM ==================== */}
          {langkah === 3 && (
            <div className="space-y-5">
              {ulangAwal && (
                <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-large border border-status-bahaya-fg/25 bg-status-bahaya-bg/35 px-5 py-3.5 text-xs text-fg sm:text-sm">
                  <span className="inline-flex items-center gap-2">
                    <RotateCcw className="h-4 w-4 shrink-0 text-status-bahaya-fg" aria-hidden="true" />
                    <span>
                      <strong className="text-status-bahaya-fg">
                        Laporan Ulang dari #{ulangAwal.kodeAsal}:
                      </strong>{" "}
                      data kategori, lokasi, dan keparahan disalin otomatis. Mengirim akan membuka tiket baru (status <em>Menunggu Verifikasi</em>) tertaut ke{" "}
                      <strong>#{ulangAwal.kodeAsal}</strong>.
                    </span>
                  </span>
                  {ulangAwal.sisaHari > 0 && (
                    <span className="rounded-full bg-card px-3 py-0.5 text-xs font-semibold text-status-bahaya-fg tabular-nums">
                      Sisa {ulangAwal.sisaHari} hari masa tanggapan
                    </span>
                  )}
                </div>
              )}

              {ulangAwal ? (
                <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                  {/* Kartu Kiri Sticky (Laporan Ulang): Foto Terbaru & Lokasi Aduan Asal */}
                  <aside className="space-y-6 rounded-large border border-border bg-card p-5 shadow-card sm:p-6 lg:sticky lg:top-[88px] lg:col-span-5">
                    <div {...propsAreaSeretFoto} className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-[16px] font-bold text-fg">
                          1. Foto Kondisi Terbaru (Opsional)
                        </h2>
                        <span
                          className={cn(
                            "text-xs font-medium",
                            foto?.file ? "text-status-sukses-fg" : "text-fg-muted",
                          )}
                        >
                          {foto?.file
                            ? "Foto Baru Terlampir"
                            : foto
                              ? `Referensi #${ulangAwal.kodeAsal}`
                              : "Opsional"}
                        </span>
                      </div>

                      {foto ? (
                        <div
                          className={cn(
                            "relative aspect-[16/10] w-full overflow-hidden rounded-card border bg-subtle transition-colors",
                            sedangSeretFoto && izinGaleri
                              ? "border-brand ring-2 ring-brand/25"
                              : "border-border",
                          )}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={foto.url}
                            alt={foto.nama}
                            className="h-full w-full object-cover"
                          />
                          <div className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-control bg-card/95 px-2.5 py-1 text-[11px] font-semibold text-fg shadow-xs tabular-nums">
                            <MapPin className="h-3 w-3 text-brand" aria-hidden="true" />
                            <span>
                              {lat.toFixed(4)}, {lng.toFixed(4)} · {foto.waktu}
                            </span>
                          </div>
                          {overlaySeretFoto}
                        </div>
                      ) : (
                        <div
                          className={cn(
                            "relative flex aspect-[16/10] w-full flex-col items-center justify-center rounded-card border border-dashed p-4 text-center text-xs text-fg-muted-strong transition-colors",
                            sedangSeretFoto && izinGaleri
                              ? "border-2 border-brand bg-brand-soft/60"
                              : "border-border-control bg-page/75",
                          )}
                        >
                          {overlaySeretFoto}
                          <Camera className="mb-2 h-6 w-6 text-brand" aria-hidden="true" />
                          <p>
                            {izinGaleri
                              ? "Seret & lepas foto kondisi terkini ke sini, atau gunakan tombol di bawah (opsional)."
                              : "Belum ada foto kondisi terbaru dilampirkan (opsional)."}
                          </p>
                        </div>
                      )}

                      <p className="text-xs leading-relaxed text-fg-muted-strong">
                        Lampirkan foto kondisi terkini sebagai bukti perbaikan belum tuntas, atau langsung tuliskan alasan di formulir kanan.
                      </p>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={bukaModeKamera}
                          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-control bg-brand px-3.5 text-xs font-semibold text-fg-inverse transition-colors hover:bg-brand-hover"
                        >
                          <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Ambil Foto Terbaru</span>
                        </button>
                        {izinGaleri && (
                          <Button
                            variant="sekunder"
                            className="h-9 text-xs"
                            onClick={bukaGaleriLokal}
                          >
                            <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Unggah Galeri</span>
                          </Button>
                        )}
                        {foto?.file && (
                          <button
                            type="button"
                            onClick={() => setFoto(fotoReferensiAwal)}
                            className="cursor-pointer text-xs font-medium text-status-bahaya-fg hover:underline"
                          >
                            Hapus foto baru
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 2. Titik Lokasi Aduan Asal */}
                    <div className="space-y-3.5 border-t border-border pt-5">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-[16px] font-bold text-fg">
                          2. Lokasi Aduan Asal
                        </h2>
                        <span className="text-xs font-medium text-fg-muted">
                          Terkunci ke #{ulangAwal.kodeAsal}
                        </span>
                      </div>

                      <PetaPilihLokasi
                        lat={lat}
                        lng={lng}
                        lokasiPenting={lokasiPenting}
                        interaktif={false}
                        tinggiClass="h-[220px]"
                      />

                      <div className="space-y-1 text-xs">
                        <div className="font-semibold text-fg">{alamat}</div>
                        <div className="text-fg-muted-strong tabular-nums">
                          Koordinat: {lat.toFixed(5)}, {lng.toFixed(5)} · Titik lokasi disalin otomatis ke tiket laporan ulang.
                        </div>
                      </div>
                    </div>
                  </aside>

                  {/* Kartu Kanan (Laporan Ulang): Data Asal & Alasan Belum Beres */}
                  <section className="space-y-5 rounded-large border border-border bg-card p-5 shadow-card sm:p-6 lg:col-span-7">
                    <h2 className="text-[16px] font-bold text-fg">
                      3. Data Aduan Asal &amp; Alasan Belum Beres
                    </h2>

                    <dl className="grid grid-cols-1 gap-x-6 gap-y-3.5 rounded-control bg-page p-4 text-xs sm:grid-cols-2">
                      <div>
                        <dt className="text-fg-muted">Kategori</dt>
                        <dd className="mt-0.5 font-semibold text-fg">
                          {ulangAwal.kategoriNama}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-fg-muted">Tingkat Keparahan</dt>
                        <dd className="mt-0.5 font-semibold text-fg tabular-nums">
                          {keparahan}/5 ({labelTingkatKeparahan(keparahan)})
                        </dd>
                      </div>
                      {ulangAwal.opdNama && (
                        <div className="sm:col-span-2">
                          <dt className="text-fg-muted">Dinas Penanganan Sebelumnya</dt>
                          <dd className="mt-0.5 font-semibold text-fg">
                            {ulangAwal.opdNama}
                          </dd>
                        </div>
                      )}
                      {ulangAwal.deskripsiLama && (
                        <div className="sm:col-span-2">
                          <dt className="text-fg-muted">Deskripsi Laporan Sebelumnya</dt>
                          <dd className="mt-0.5 leading-relaxed text-fg">
                            {ulangAwal.deskripsiLama}
                          </dd>
                        </div>
                      )}
                    </dl>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="alasan-laporan-ulang"
                          className="text-xs font-semibold text-fg"
                        >
                          Alasan Perbaikan Belum Beres (5–500 karakter)
                        </label>
                        <span className="text-[11px] text-fg-muted tabular-nums">
                          {deskripsi.length}/500
                        </span>
                      </div>
                      <Textarea
                        id="alasan-laporan-ulang"
                        value={deskripsi}
                        maxLength={500}
                        onChange={(e) => setDeskripsi(e.target.value)}
                        placeholder="Jelaskan bagian yang masih rusak, muncul kembali, atau hasil perbaikan yang belum sesuai..."
                        rows={5}
                      />
                    </div>

                    <div className="space-y-3 pt-1">
                      <button
                        type="button"
                        disabled={sedangKirim}
                        onClick={handleKirimLaporan}
                        className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-control bg-status-bahaya-fg text-sm font-semibold text-white shadow-xs transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {sedangKirim && (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        )}
                        <span>
                          {sedangKirim
                            ? "Membuka Tiket Laporan Ulang..."
                            : `Kirim Laporan Ulang (#${ulangAwal.kodeAsal})`}
                        </span>
                      </button>

                      <Link
                        href={`/warga/laporanku?tab=nilai&kode=${encodeURIComponent(ulangAwal.kodeAsal)}`}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:underline"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Kembali ke Laporanku</span>
                      </Link>
                    </div>
                  </section>
                </div>
              ) : sedangAnalisisStep3 ? (
                <div className="flex min-h-[320px] flex-col items-center justify-center rounded-large border border-border bg-card p-8 text-center shadow-card">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-soft text-brand">
                    <Loader2
                      className="h-6 w-6 animate-spin"
                      aria-hidden="true"
                    />
                  </span>
                  <h2 className="mt-4 text-base font-bold text-fg">
                    Memeriksa Foto &amp; Mencocokkan Laporan Serupa...
                  </h2>
                  <p className="mt-1.5 max-w-md text-sm leading-relaxed text-fg-muted-strong">
                    Sistem sedang memvalidasi bukti foto, koordinat GPS, serta mencari aduan aktif di sekitar lokasi Anda.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                  {/* Kartu Kiri Sticky: 1. Foto Kerusakan & 2. Titik Lokasi di Peta */}
                  <aside className="space-y-6 rounded-large border border-border bg-card p-5 shadow-card sm:p-6 lg:sticky lg:top-[88px] lg:col-span-5">
                    {/* 1. Foto Kerusakan */}
                    <div {...propsAreaSeretFoto} className="space-y-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-[16px] font-bold text-fg">
                          1. Foto Kerusakan
                        </h2>
                        <span className="text-xs font-semibold text-status-sukses-fg">
                          {foto?.file ? "Siap Diverifikasi" : "Perlu Foto Baru"}
                        </span>
                      </div>

                      {foto && (
                        <div
                          className={cn(
                            "relative aspect-[16/10] w-full overflow-hidden rounded-card border bg-subtle transition-colors",
                            sedangSeretFoto && izinGaleri
                              ? "border-brand ring-2 ring-brand/25"
                              : "border-border",
                          )}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={foto.url}
                            alt={foto.nama}
                            className="h-full w-full object-cover"
                          />
                          <div className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-control bg-card/95 px-2.5 py-1 text-[11px] font-semibold text-fg shadow-xs tabular-nums">
                            <MapPin className="h-3 w-3 text-brand" aria-hidden="true" />
                            <span>
                              {lat.toFixed(4)}, {lng.toFixed(4)} · {foto.waktu}
                            </span>
                          </div>
                          {overlaySeretFoto}
                        </div>
                      )}

                      <p className="text-xs leading-relaxed text-fg-muted-strong">
                        Lokasi dan waktu pengambilan foto tercatat secara otomatis
                        untuk membantu memastikan keaslian laporan.
                      </p>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={bukaModeKamera}
                          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-control bg-brand px-3.5 text-xs font-semibold text-fg-inverse transition-colors hover:bg-brand-hover"
                        >
                          <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Ambil Ulang Foto</span>
                        </button>
                        {izinGaleri && (
                          <Button
                            variant="sekunder"
                            className="h-9 text-xs"
                            onClick={bukaGaleriLokal}
                          >
                            <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Unggah Galeri</span>
                          </Button>
                        )}
                      </div>
                    </div>

                    {/* 2. Titik Lokasi: ringkas, diubah lewat jendela peta (tanpa form alamat berulang) */}
                    <div className="space-y-3 border-t border-border pt-5">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-[16px] font-bold text-fg">2. Titik Lokasi</h2>
                      </div>
                      <PratinjauPetaKlik
                        lat={lat}
                        lng={lng}
                        lokasiPenting={lokasiPenting}
                        onBukaModal={() => setModalPetaTerbuka(true)}
                      />
                      <div className="flex items-start gap-2.5">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-fg-muted" aria-hidden="true" />
                        <div className="min-w-0">
                          <p className="text-[13.5px] font-semibold leading-snug text-fg">{alamat}</p>
                          <p className="mt-0.5 text-xs text-fg-muted tabular-nums">
                            {lat.toFixed(4)}, {lng.toFixed(4)} · Kec.{" "}
                            {perkirakanAlamatDariKoordinat(lat, lng).kecamatan}, Kota Semarang
                          </p>
                        </div>
                      </div>
                    </div>
                  </aside>

                  {/* Kartu Kanan: Alert Kecocokan + 3. Hasil Identifikasi Kerusakan (tanpa overflow-hidden) */}
                  <section className="space-y-5 rounded-large border border-border bg-card p-5 shadow-card sm:p-6 lg:col-span-7">
                    {/* Alert 1: Kerusakan Serupa Telah Dilaporkan */}
                    {kandidatDuplikat && modeStep3 === "duplikat" && (
                      <div className="space-y-4 rounded-card border border-attention-border/80 bg-attention-bg/55 p-5">
                        <div className="flex items-center gap-2 text-sm font-bold text-attention-fg sm:text-[15px]">
                          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>Kerusakan Serupa Telah Dilaporkan</span>
                        </div>

                        <p className="text-xs leading-relaxed text-fg sm:text-[13px]">
                          Aduan{" "}
                          <Link
                            href={hrefDetailKandidat!}
                            prefetch={false}
                            onClick={simpanDrafSebelumLihatDetail}
                            className="font-bold tabular-nums text-brand underline-offset-2 hover:underline"
                          >
                            #{kandidatDuplikat.kode}
                          </Link>{" "}
                          berada sekitar{" "}
                          <strong className="tabular-nums">
                            {Math.round(kandidatDuplikat.jarakM)} meter
                          </strong>{" "}
                          dari lokasi yang Anda tandai dan telah didukung oleh{" "}
                          <strong className="tabular-nums">
                            {kandidatDuplikat.jumlahPelapor} warga
                          </strong>
                          . Periksa detail aduan di bawah sebelum memilih.
                        </p>

                        <Link
                          href={hrefDetailKandidat!}
                          prefetch={false}
                          onClick={simpanDrafSebelumLihatDetail}
                          className="group flex items-center gap-3 rounded-card border border-attention-border/60 bg-card p-3 transition-colors hover:border-brand hover:bg-brand-soft/30"
                        >
                          {kandidatDuplikat.fotoUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={kandidatDuplikat.fotoUrl}
                              alt={`Foto ${kandidatDuplikat.kode}`}
                              className="h-14 w-20 shrink-0 rounded-control border border-border object-cover"
                            />
                          ) : (
                            <div className="flex h-14 w-20 shrink-0 items-center justify-center rounded-control border border-border bg-subtle text-fg-muted">
                              <Camera className="h-5 w-5" aria-hidden="true" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1 text-xs">
                            <div className="font-bold text-fg group-hover:text-brand">
                              Aduan #{kandidatDuplikat.kode}
                            </div>
                            <div className="truncate text-fg-muted-strong">
                              {kandidatDuplikat.alamat ?? "Kota Semarang"}
                            </div>
                            {kandidatDuplikat.ai && (
                              <div className="mt-0.5 text-[11px] text-fg-muted">
                                AI ({Math.round(kandidatDuplikat.ai.keyakinan * 100)}%):{" "}
                                {kandidatDuplikat.ai.alasan}
                              </div>
                            )}
                          </div>
                          <span className="inline-flex shrink-0 items-center gap-1 self-start text-[11px] font-semibold text-brand group-hover:underline">
                            <span>Lihat detail</span>
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                        </Link>

                        {kandidatServer.length > 1 && (
                          <div className="space-y-1.5">
                            <div className="text-[11px] font-medium text-fg-muted-strong">
                              Kandidat lain di sekitar lokasi:
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {kandidatServer.map((k, idx) => {
                                const aktif = idx === indeksKandidat;
                                return (
                                  <button
                                    key={k.aduanId}
                                    type="button"
                                    onClick={() => setIndeksKandidat(idx)}
                                    className={cn(
                                      "cursor-pointer rounded-control border px-2.5 py-1 text-xs font-semibold tabular-nums transition-colors",
                                      aktif
                                        ? "border-brand bg-card text-brand"
                                        : "border-border bg-card/70 text-fg-muted-strong hover:bg-card hover:text-fg",
                                    )}
                                  >
                                    #{k.kode} · {Math.round(k.jarakM)} m
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        <div className="space-y-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setPesanGalatKirim(null);
                              setModeStep3("dukung");
                            }}
                            className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-control bg-brand px-4 text-xs font-semibold text-fg-inverse transition-colors hover:bg-brand-hover sm:text-sm"
                          >
                            <ThumbsUp className="h-4 w-4" aria-hidden="true" />
                            <span>
                              Ya, Kerusakan yang Sama — Dukung Laporan (
                              {kandidatDuplikat.jumlahPelapor})
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setPesanGalatKirim(null);
                              setModeStep3("baru");
                            }}
                            className="inline-flex h-10 w-full cursor-pointer items-center justify-center rounded-control border border-border bg-card px-4 text-xs font-semibold text-fg transition-colors hover:bg-subtle sm:text-sm"
                          >
                            Bukan, Kerusakan Berbeda — Buat Laporan Baru
                          </button>
                        </div>

                        <p className="text-xs leading-relaxed text-fg-muted-strong">
                          Pilih salah satu opsi di atas untuk melanjutkan sebagai pelapor pendukung atau mengisi laporan baru.
                        </p>

                        <button
                          type="button"
                          onClick={() => setLangkah(2)}
                          className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-brand hover:underline"
                        >
                          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Kembali ke Isi Laporan</span>
                        </button>
                      </div>
                    )}

                    {/* Status Mode Pelapor Pendukung */}
                    {kandidatDuplikat && modeStep3 === "dukung" && (
                      <div className="space-y-3 rounded-card bg-brand-soft/45 p-5">
                        <div className="text-sm font-bold text-brand sm:text-[15px]">
                          Dukung Aduan #{kandidatDuplikat.kode} sebagai Pelapor Pendukung
                        </div>
                        <p className="text-xs leading-relaxed text-fg sm:text-[13px]">
                          Laporan Anda akan digabungkan sebagai pelapor pendukung pada aduan{" "}
                          <strong className="tabular-nums">#{kandidatDuplikat.kode}</strong> (
                          <strong className="tabular-nums">{kandidatDuplikat.jumlahPelapor} pelapor</strong>{" "}
                          saat ini). Kategori dan titik aduan mengikuti laporan induk tersebut.
                        </p>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-xs">
                          <Link
                            href={hrefDetailKandidat!}
                            prefetch={false}
                            onClick={simpanDrafSebelumLihatDetail}
                            className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"
                          >
                            <span>Lihat detail #{kandidatDuplikat.kode}</span>
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => {
                              setPesanGalatKirim(null);
                              setModeStep3("baru");
                            }}
                            className="cursor-pointer font-semibold text-fg-muted-strong hover:text-fg hover:underline"
                          >
                            Bukan kerusakan yang sama
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPesanGalatKirim(null);
                              setModeStep3("duplikat");
                            }}
                            className="cursor-pointer font-semibold text-fg-muted-strong hover:text-fg hover:underline"
                          >
                            Tinjau ulang
                          </button>
                        </div>
                      </div>
                    )}

                    {pesanCekAi && (
                      <div className="rounded-control bg-page px-4 py-3 text-xs text-fg-muted-strong">
                        {pesanCekAi}
                      </div>
                    )}

                    {/* Alert 2: Belum Ada Laporan Serupa (hanya bila memang tidak ada kandidat) */}
                    {!kandidatDuplikat && (
                      <div className="space-y-1.5 rounded-card bg-status-sukses-bg/55 p-4">
                        <div className="flex items-center gap-2 text-sm font-bold text-status-sukses-fg sm:text-[15px]">
                          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>Belum Ada Laporan Serupa</span>
                        </div>

                        <p className="text-xs leading-relaxed text-fg sm:text-[13px]">
                          Kerusakan di titik ini belum pernah dilaporkan warga lain.
                          Laporan Anda akan tercatat sebagai{" "}
                          <strong>Laporan Induk</strong> pertama di peta publik dan
                          diproses untuk diteruskan ke dinas terkait.
                        </p>
                      </div>
                    )}

                    {/* Konfirmasi Lanjut sebagai Laporan Baru saat ada kandidat serupa */}
                    {kandidatDuplikat && modeStep3 === "baru" && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-control bg-page px-4 py-3 text-xs sm:text-[13px]">
                        <span className="text-fg">
                          Dilanjutkan sebagai <strong>laporan baru</strong>, terpisah dari aduan{" "}
                          <strong className="tabular-nums">#{kandidatDuplikat.kode}</strong>.
                        </span>
                        <div className="flex flex-wrap items-center gap-3">
                          <Link
                            href={hrefDetailKandidat!}
                            prefetch={false}
                            onClick={simpanDrafSebelumLihatDetail}
                            className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"
                          >
                            <span>Lihat detail</span>
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => {
                              setPesanGalatKirim(null);
                              setModeStep3("duplikat");
                            }}
                            className="cursor-pointer font-semibold text-brand hover:underline"
                          >
                            Tinjau ulang aduan serupa
                          </button>
                        </div>
                      </div>
                    )}

                    {/* 3. Hasil Identifikasi Kerusakan / Kirim sebagai Pelapor Pendukung (disembunyikan saat modeStep3 === "duplikat") */}
                    {(!kandidatDuplikat || modeStep3 !== "duplikat") && (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <h2 className="text-[16px] font-bold text-fg">
                            {modeStep3 === "dukung" && kandidatDuplikat
                              ? "3. Kirim sebagai Pelapor Pendukung"
                              : "3. Hasil Identifikasi Kerusakan"}
                          </h2>
                          {!(modeStep3 === "dukung" && kandidatDuplikat) && (
                            <span
                              className={cn(
                                "text-xs font-medium",
                                modeIsiAi ? "text-brand" : "text-fg-muted",
                              )}
                            >
                              {modeIsiAi ? "Terisi Otomatis AI" : "Isian Manual"}
                            </span>
                          )}
                        </div>

                        <div className="space-y-4">
                          {!(modeStep3 === "dukung" && kandidatDuplikat) && (
                            <>
                              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                  <label className="text-xs font-semibold text-fg">
                                    Kategori Infrastruktur
                                  </label>
                                  <Select
                                    value={kategoriKode}
                                    onValueChange={handleUbahKategori}
                                    options={daftarKategori.map((k) => ({
                                      value: k.kode,
                                      label: k.nama,
                                    }))}
                                  />
                                </div>

                                <div className="space-y-1.5">
                                  <label className="text-xs font-semibold text-fg">
                                    Jenis Kerusakan
                                  </label>
                                  <Select
                                    value={
                                      opsiJenisKerusakan.includes(jenisKerusakan)
                                        ? jenisKerusakan
                                        : opsiJenisKerusakan[0]
                                    }
                                    onValueChange={setJenisKerusakan}
                                    options={opsiJenisKerusakan.map((j) => ({
                                      value: j,
                                      label: j,
                                    }))}
                                  />
                                </div>
                              </div>

                              <div className="space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-fg">
                                    Tingkat Keparahan
                                  </span>
                                  <span
                                    className={cn(
                                      "text-xs font-semibold tabular-nums",
                                      keparahan >= 4
                                        ? "text-status-bahaya-fg"
                                        : keparahan === 3
                                          ? "text-status-menunggu-fg"
                                          : "text-status-sukses-fg",
                                    )}
                                  >
                                    {keparahan}/5 · {labelTingkatKeparahan(keparahan)}
                                  </span>
                                </div>

                                <div className="grid grid-cols-5 gap-2">
                                  {([1, 2, 3, 4, 5] as const).map((n) => {
                                    const aktif = keparahan === n;
                                    return (
                                      <button
                                        key={n}
                                        type="button"
                                        onClick={() => setKeparahan(n)}
                                        aria-pressed={aktif}
                                        className={cn(
                                          "h-10 cursor-pointer rounded-control border text-sm font-bold tabular-nums transition-colors",
                                          aktif
                                            ? "border-brand bg-brand text-fg-inverse"
                                            : "border-border bg-page text-fg hover:bg-subtle",
                                        )}
                                      >
                                        {n}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            </>
                          )}

                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <label
                                htmlFor="deskripsi-step3"
                                className="text-xs font-semibold text-fg"
                              >
                                {modeStep3 === "dukung" && kandidatDuplikat
                                  ? "Keterangan Tambahan"
                                  : "Deskripsi Laporan"}
                              </label>
                              <span className="text-[11px] text-fg-muted tabular-nums">
                                {deskripsi.trim().length}/500
                              </span>
                            </div>
                            <Textarea
                              id="deskripsi-step3"
                              value={deskripsi}
                              maxLength={500}
                              onChange={(e) => setDeskripsi(e.target.value)}
                              rows={4}
                            />
                          </div>

                          <label className="flex cursor-pointer items-start gap-3 rounded-control bg-page px-3.5 py-2.5 transition-colors hover:bg-subtle/70">
                            <input
                              type="checkbox"
                              checked={kirimAnonim}
                              onChange={(e) => setKirimAnonim(e.target.checked)}
                              className="mt-0.5 h-4 w-4 rounded border-border-control text-brand accent-brand"
                            />
                            <span className="min-w-0 text-xs">
                              <span className="block font-semibold text-fg">
                                Kirim sebagai pelapor anonim
                              </span>
                              <span className="mt-0.5 block leading-relaxed text-fg-muted-strong">
                                Nama Anda disembunyikan pada halaman publik, namun laporan tetap tercatat di Laporanku.
                              </span>
                            </span>
                          </label>

                          {pesanGalatKirim && (
                            <div
                              role="alert"
                              className="rounded-control border border-status-bahaya-fg/30 bg-status-bahaya-bg/25 px-4 py-3 text-xs font-medium text-status-bahaya-fg"
                            >
                              {pesanGalatKirim}
                            </div>
                          )}

                          <button
                            type="button"
                            disabled={sedangKirim}
                            onClick={handleKirimLaporan}
                            className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-control bg-brand text-sm font-semibold text-fg-inverse transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {sedangKirim && (
                              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                            )}
                            <span>
                              {sedangKirim
                                ? "Mengirim Laporan..."
                                : modeStep3 === "dukung" && kandidatDuplikat
                                  ? `Kirim Dukungan Laporan (#${kandidatDuplikat.kode})`
                                  : "Kirim Laporan Kerusakan"}
                            </span>
                          </button>

                          <p className="text-xs leading-relaxed text-fg-muted-strong">
                            {modeStep3 === "dukung" && kandidatDuplikat
                              ? "Dukungan Anda menambah jumlah pelapor pada aduan ini agar prioritas penanganannya meningkat dan mudah dipantau bersama."
                              : "Jika kerusakan yang Anda temukan sama dengan laporan sebelumnya, pilih Dukung Laporan agar prioritas penanganannya meningkat dan dapat dipantau bersama."}
                          </p>

                          <button
                            type="button"
                            onClick={() => setLangkah(2)}
                            className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-brand hover:underline"
                          >
                            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Kembali ke Isi Laporan</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </section>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Modal Peta Besar untuk Pencarian & Penyesuaian Pin Lokasi */}
      <ModalPilihLokasi
        terbuka={modalPetaTerbuka}
        latAwal={lat}
        lngAwal={lng}
        alamatAwal={alamat}
        lokasiPenting={lokasiPenting}
        onTutup={() => setModalPetaTerbuka(false)}
        onSimpan={handleSimpanLokasiModal}
      />
    </div>
  );
}
