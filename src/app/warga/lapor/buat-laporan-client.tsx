"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  Image as ImageIcon,
  ImagePlus,
  Loader2,
  Map as MapIcon,
  MapPin,
  Pencil,
  RotateCcw,
  Sparkles,
  ThumbsUp,
} from "lucide-react";
import {
  Button,
  Input,
  Select,
  Textarea,
  useToast,
} from "@/components/ui";
import type { KodeKategori } from "@/domain/kategori";
import type { LokasiPeta } from "@/server/dal/admin-kelola";
import { cn } from "@/lib/cn";
import { PetaPilihLokasi } from "@/components/warga/peta-pilih-lokasi";
import { ModalPilihLokasi } from "@/components/warga/modal-pilih-lokasi";
import {
  siapkanFileFoto,
  tangkapKameraSebagaiFile,
} from "@/components/warga/kompres-foto";
import { AKURASI_KASAR_M, ambilPosisiTerbaik, GagalGps } from "@/components/warga/posisi-gps";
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

const LANGKAH_STEPPER: Array<{ nomor: LangkahWizard; judul: string }> = [
  { nomor: 1, judul: "Ambil Foto" },
  { nomor: 2, judul: "Isi Laporan" },
  { nomor: 3, judul: "Analisis & Kirim" },
];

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
        tinggiClass="h-[220px]"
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
        className="absolute bottom-3 right-3 inline-flex cursor-pointer items-center gap-1.5 rounded-control border border-border bg-card/95 px-3 py-1.5 text-xs font-semibold text-brand shadow-md transition-colors hover:bg-card"
      >
        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Cari Alamat &amp; Pin</span>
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

  // Navigasi 3 langkah (bila datang dari "Belum beres", langsung ke Langkah 3 dengan data lama)
  const [langkah, setLangkah] = React.useState<LangkahWizard>(
    ulangAwal ? 3 : 1,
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

  const [foto, setFoto] = React.useState<FotoTerlampir | null>(fotoReferensiAwal);
  const [lat, setLat] = React.useState<number>(ulangAwal?.lat ?? -7.0014);
  const [lng, setLng] = React.useState<number>(ulangAwal?.lng ?? 110.4281);
  const [alamat, setAlamat] = React.useState<string>(
    ulangAwal?.alamat ?? "Jl. Pandanaran No.45, Pekunden, Kec. Semarang Tengah",
  );
  const [alamatDieditManual, setAlamatDieditManual] = React.useState(
    Boolean(ulangAwal),
  );
  const [sedangBacaGps, setSedangBacaGps] = React.useState(false);
  const [sumberLokasi, setSumberLokasi] = React.useState<
    "gps_kamera" | "lokasi_terkini" | "pin_peta"
  >("gps_kamera");
  const [modalPetaTerbuka, setModalPetaTerbuka] = React.useState(false);

  // Sub-state Kamera & Input File Lokal
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [kameraSiap, setKameraSiap] = React.useState(false);

  // Data Langkah 2 & 3 (Isi & Identifikasi Kerusakan)
  const [kategoriKode, setKategoriKode] = React.useState<KodeKategori>(
    ulangAwal?.kategoriKode ?? "jalan_jembatan",
  );
  const [jenisKerusakan, setJenisKerusakan] = React.useState<string>(
    ulangAwal?.jenisKerusakan ?? "Jalan Berlubang",
  );
  const [keparahan, setKeparahan] = React.useState<1 | 2 | 3 | 4 | 5>(
    ulangAwal?.keparahan ?? 4,
  );
  const [deskripsi, setDeskripsi] = React.useState<string>("");
  const [modeIsiAi, setModeIsiAi] = React.useState<boolean>(false);
  const [sedangIsiAi, setSedangIsiAi] = React.useState<boolean>(false);

  // State Langkah 3 (Analisis AI, Duplikat, Anonim, Kirim)
  const [sedangAnalisisStep3, setSedangAnalisisStep3] =
    React.useState<boolean>(false);
  const [sedangKirim, setSedangKirim] = React.useState<boolean>(false);
  const [sedangSeretFoto, setSedangSeretFoto] = React.useState<boolean>(false);
  const [kandidatServer, setKandidatServer] = React.useState<KandidatCek[]>([]);
  const [pesanCekAi, setPesanCekAi] = React.useState<string | null>(null);
  const [modeStep3, setModeStep3] = React.useState<ModePilihanStep3>(
    ulangAwal ? "baru" : "duplikat",
  );
  const [kirimAnonim, setKirimAnonim] = React.useState<boolean>(false);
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

  // Baca GPS perangkat: tunggu titik yang akurat. Bila gagal, titik lama TIDAK diganti diam-diam dengan
  // lokasi bawaan; warga diminta mengizinkan lokasi atau menentukan titik di peta.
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
          if (pos.akurasiM > AKURASI_KASAR_M) {
            tampilkanToast({
              jenis: "gagal",
              pesan: `Lokasi kurang akurat (meleset sekitar ${Math.round(pos.akurasiM / 100) / 10} km). Aktifkan GPS/lokasi presisi atau geser titik di peta.`,
            });
          }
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
        .catch((e: unknown) => {
          if (id !== permintaanGpsRef.current) return;
          const ditolak = e instanceof GagalGps && e.alasan === "izin_ditolak";
          tampilkanToast({
            jenis: "gagal",
            pesan: ditolak
              ? "Izin lokasi ditolak. Izinkan akses lokasi di browser, atau tentukan titik kerusakan di peta."
              : "Lokasi perangkat belum terbaca. Pastikan GPS aktif lalu coba lagi, atau tentukan titik kerusakan di peta.",
          });
        })
        .finally(() => {
          if (id === permintaanGpsRef.current) setSedangBacaGps(false);
        });
    },
    [alamatDieditManual, lokasiPenting, tampilkanToast],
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
    tampilkanToast({
      jenis: "sukses",
      pesan: "Titik lokasi berhasil diperbarui.",
    });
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

  const kandidatDuplikat = kandidatServer[0] ?? null;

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
        setKandidatServer(res.kandidat);
        setPesanCekAi(res.pesanAi);
        setModeStep3(res.kandidat.length > 0 ? "duplikat" : "baru");
      } else {
        setKandidatServer([]);
        setPesanCekAi(res.pesan);
        setModeStep3("baru");
      }
    } catch {
      setKandidatServer([]);
      setPesanCekAi("Pemeriksaan laporan serupa gagal dijalankan. Anda tetap dapat mengirim sebagai laporan baru.");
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
      // AI hanya dipakai bila formulir diisi lewat tombol Isi Otomatis; laporan manual tidak menyentuh AI dan disaring admin.
      if (modeIsiAi) fd.set("dariAi", "true");
      if (sebagaiPendukung && kandidatDuplikat) {
        fd.set("dukungAduanId", kandidatDuplikat.aduanId);
      }

      const res = await kirimLaporan(null, fd);
      if (!res.ok) {
        tampilkanToast({ jenis: "gagal", pesan: res.pesan });
        return;
      }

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
      tampilkanToast({
        jenis: "gagal",
        pesan: "Terjadi kesalahan jaringan saat mengirim laporan. Coba lagi.",
      });
    } finally {
      setSedangKirim(false);
    }
  }

  function handleResetFormulir() {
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
    setPesanCekAi(null);
    setKirimAnonim(false);
    setModeStep3("duplikat");
  }

  const teksSumberLokasi =
    sumberLokasi === "gps_kamera"
      ? "GPS Kamera Aktif"
      : sumberLokasi === "lokasi_terkini"
        ? "Lokasi Terkini Perangkat"
        : "Disesuaikan di Peta";

  if (terkirim) {
    if (terkirim.laporanUlang) {
      return (
        <div className="wadah space-y-6 py-7 sm:py-9 text-fg">
          <div className="mx-auto max-w-2xl rounded-large border border-border bg-card p-6 sm:p-10 text-center shadow-card">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-status-sukses-bg text-status-sukses-fg">
              <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
            </div>
            <h1 className="mt-4 text-2xl sm:text-[28px] font-bold text-fg">
              {terkirim.laporanUlang.baru
                ? "Tiket Laporan Ulang Berhasil Dibuka!"
                : "Tergabung ke Tiket Laporan Ulang Aktif!"}
            </h1>
            <p className="mt-2 text-sm sm:text-base text-fg-muted-strong">
              {terkirim.aduanKode
                ? `Penilaian "Belum beres" untuk #${terkirim.laporanUlang.kodeAsal} telah tercatat dan tiket baru #${terkirim.aduanKode} siap diproses admin.`
                : `Penilaian "Belum beres" untuk #${terkirim.laporanUlang.kodeAsal} telah berhasil dicatat di sistem.`}
            </p>

            <div className="mt-6 rounded-card border border-border bg-subtle p-4 text-left text-sm space-y-2">
              {terkirim.aduanKode && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-fg-muted-strong">Kode Aduan Baru</span>
                  <span className="font-bold text-brand tabular-nums">
                    #{terkirim.aduanKode}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="text-fg-muted-strong">Tertaut ke Aduan Asal</span>
                <span className="font-semibold text-fg tabular-nums">
                  #{terkirim.laporanUlang.kodeAsal}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-fg-muted-strong">Status Tiket Baru</span>
                <span className="rounded-full bg-attention-bg px-2.5 py-0.5 text-xs font-semibold text-attention-fg">
                  Menunggu Verifikasi
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-fg-muted-strong">Kategori</span>
                <span className="font-semibold text-fg">
                  {ulangAwal?.kategoriNama ?? kategoriAktif.nama}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-fg-muted-strong">Tingkat Keparahan</span>
                <span className="font-semibold text-fg">
                  {keparahan}/5 ({labelTingkatKeparahan(keparahan)})
                </span>
              </div>
            </div>

            <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-center">
              <Link
                href={`/warga/laporanku?tab=nilai&kode=${encodeURIComponent(terkirim.laporanUlang.kodeAsal)}`}
                className="inline-flex h-10 items-center justify-center rounded-control border border-border bg-card px-5 text-sm font-semibold text-fg transition-colors hover:bg-subtle"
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
                className="inline-flex h-10 items-center justify-center gap-2 rounded-control bg-brand px-5 text-sm font-semibold text-fg-inverse shadow-xs transition-colors hover:bg-brand-hover"
              >
                <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                <span>
                  {terkirim.aduanId ? "Lihat Detail Tiket Baru" : "Lihat di Laporanku"}
                </span>
              </Link>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="wadah space-y-6 py-7 sm:py-9 text-fg">
        <div className="mx-auto max-w-2xl rounded-large border border-border bg-card p-6 sm:p-10 text-center shadow-card">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-status-sukses-bg text-status-sukses-fg">
            <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-2xl sm:text-[28px] font-bold text-fg">
            {terkirim.sebagaiPendukung
              ? "Dukungan Laporan Berhasil Dikirim!"
              : "Laporan Kerusakan Berhasil Dikirim!"}
          </h1>
          <p className="mt-2 text-sm sm:text-base text-fg-muted-strong">
            {terkirim.sebagaiPendukung && terkirim.aduanKode
              ? `Laporan Anda (${terkirim.laporanKode}) telah digabungkan sebagai pelapor pendukung pada aduan #${terkirim.aduanKode}.`
              : terkirim.aduanKode
                ? `Aduan Anda sudah tercatat dengan kode #${terkirim.aduanKode} dan siap diverifikasi admin.`
                : `Laporan Anda (${terkirim.laporanKode}) telah diterima sistem dan menunggu analisis AI untuk mendapatkan kode aduan (ADH-...).`}
          </p>

          <div className="mt-6 rounded-card border border-border bg-subtle p-4 text-left text-sm space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-fg-muted-strong">Nomor Laporan</span>
              <span className="font-semibold text-fg tabular-nums">
                {terkirim.laporanKode}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-fg-muted-strong">Kode Aduan</span>
              {terkirim.aduanKode ? (
                <span className="font-bold text-brand tabular-nums">
                  #{terkirim.aduanKode}
                </span>
              ) : (
                <span className="rounded-full bg-attention-bg px-2.5 py-0.5 text-xs font-semibold text-attention-fg">
                  Menunggu Analisis AI
                </span>
              )}
            </div>
            {terkirim.menungguAi && (
              <p className="rounded-control bg-card px-3 py-2 text-xs text-fg-muted-strong">
                Kode aduan (<code className="font-mono">ADH-xxxxxx</code>) terbit otomatis setelah sistem/AI selesai memproses laporan ini (atau setelah cron AI berjalan).
              </p>
            )}
            <div className="flex items-center justify-between gap-2">
              <span className="text-fg-muted-strong">Kategori &amp; Jenis</span>
              <span className="font-semibold text-fg">
                {kategoriAktif.nama} · {jenisKerusakan}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-fg-muted-strong">Tingkat Keparahan</span>
              <span className="font-semibold text-fg">
                {keparahan}/5 ({labelTingkatKeparahan(keparahan)})
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-fg-muted-strong">Identitas Pelapor</span>
              <span className="font-semibold text-fg">
                {terkirim.anonim ? "Anonim" : "Tercatat atas nama akun Anda"}
              </span>
            </div>
          </div>

          <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-center">
            <Button variant="sekunder" onClick={handleResetFormulir}>
              Buat Laporan Baru
            </Button>
            <Link
              href="/warga/laporanku"
              prefetch={false}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-control bg-brand px-5 text-sm font-semibold text-fg-inverse shadow-xs transition-colors hover:bg-brand-hover"
            >
              <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
              <span>Lihat di Laporanku</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="wadah space-y-6 py-7 sm:py-9 text-fg">
      {/* Input file tersembunyi untuk langsung memilih gambar dari penyimpanan perangkat */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleUnggahFilePerangkat}
        className="hidden"
      />

      {/* Header Judul Halaman */}
      <div className="space-y-2">
        <Link
          href={
            ulangAwal
              ? `/warga/laporanku?tab=nilai&kode=${encodeURIComponent(ulangAwal.kodeAsal)}`
              : "/warga/laporanku"
          }
          prefetch={false}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>
            {ulangAwal
              ? "Kembali ke Laporanku"
              : "Kembali ke Laporanku"}
          </span>
        </Link>
        <h1 className="text-[28px] sm:text-[34px] font-bold tracking-tight text-fg leading-tight">
          {ulangAwal
            ? `Buka Tiket Laporan Ulang (#${ulangAwal.kodeAsal})`
            : langkah === 3
              ? "Laporkan Kerusakan Fasilitas Umum"
              : "Buat Laporan Kerusakan"}
        </h1>
        <p className="max-w-3xl text-sm sm:text-[16px] text-fg-muted-strong">
          {ulangAwal
            ? "Data kategori, lokasi, dan keparahan diambil langsung dari aduan sebelumnya. Jelaskan bagian yang belum beres untuk membuka tiket aduan baru."
            : langkah === 3
              ? "Ambil foto kerusakan di lokasi. Sistem akan membantu mengidentifikasi jenis dan tingkat kerusakan serta memeriksa apakah kerusakan serupa sudah pernah dilaporkan."
              : "Ambil foto kerusakan langsung di lokasi, kemudian lengkapi informasi dan pilih kategori yang sesuai agar laporan dapat diproses dengan tepat."}
        </p>
      </div>

      {/* Kontainer Kartu Utama Stepper */}
      <div className="rounded-large border border-border bg-card p-5 sm:p-8 shadow-card space-y-6">
        {/* Stepper 3 Langkah */}
        <nav aria-label="Tahapan pembuatan laporan" className="py-1">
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
                        "flex items-center gap-2.5 text-left transition-opacity",
                        bisaKlik ? "cursor-pointer hover:opacity-80" : "cursor-default",
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold transition-colors",
                          aktif || selesai
                            ? "bg-brand text-fg-inverse"
                            : "border border-border bg-subtle text-fg-muted",
                        )}
                      >
                        {selesai ? (
                          <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
                        ) : (
                          item.nomor
                        )}
                      </span>
                      <span
                        className={cn(
                          "text-sm sm:text-[15px] whitespace-nowrap",
                          aktif || selesai
                            ? "font-bold text-fg"
                            : "font-medium text-fg-muted",
                        )}
                      >
                        {item.judul}
                      </span>
                    </button>
                  </li>

                  {index < LANGKAH_STEPPER.length - 1 && (
                    <div
                      aria-hidden="true"
                      className={cn(
                        "hidden h-[2px] flex-1 mx-4 sm:block transition-colors",
                        langkah > item.nomor ? "bg-brand" : "bg-border",
                      )}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </ol>
        </nav>

        {/* Sub-judul Langkah Aktif */}
        <p className="text-sm text-fg-muted-strong border-t border-border pt-4">
          {langkah === 1 &&
            "Langkah 1 dari 3: Lampirkan foto kerusakan infrastruktur (jalan, trotoar, halte, drainase, PJU, atau rambu) dengan kamera atau galeri."}
          {langkah === 2 &&
            "Langkah 2 dari 3: Lengkapi informasi laporan kerusakan, seperti kategori kerusakan, lokasi, tingkat keparahan, dan deskripsi kondisi di lapangan."}
          {langkah === 3 &&
            (ulangAwal
              ? `Langkah 3 dari 3: Data aduan #${ulangAwal.kodeAsal} sudah dimuat otomatis. Tuliskan alasan perbaikan belum beres (dan foto kondisi terbaru bila ada) untuk membuka tiket laporan ulang.`
              : "Langkah 3 dari 3: Periksa kembali data laporan, lalu jalankan analisis AI untuk memeriksa foto dan mencocokkan laporan serupa sebelum mengirimkan aduan.")}
        </p>

        {/* ==================== LANGKAH 1: AMBIL FOTO & LOKASI ==================== */}
        {langkah === 1 && (
          <>
            {modeLangkah1 === "kamera" && (
              <div className="overflow-hidden rounded-large border border-border bg-card shadow-2xs">
                <div className="flex items-center justify-between bg-brand px-4 py-3 text-fg-inverse">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    <span>Kamera</span>
                  </div>
                  <span className="rounded-full bg-card px-3 py-0.5 text-xs font-semibold text-brand">
                    {sedangBacaGps ? "Membaca GPS..." : "GPS Aktif"}
                  </span>
                </div>

                <div className="p-4 sm:p-5 space-y-4">
                  <div className="relative aspect-[16/9] max-h-[380px] w-full overflow-hidden rounded-card border border-border bg-slate-900">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className={cn(
                        "h-full w-full object-cover",
                        kameraSiap ? "block" : "hidden",
                      )}
                    />
                    {!kameraSiap && (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center text-white">
                        <Camera className="h-9 w-9 text-white/75" aria-hidden="true" />
                        <p className="text-sm font-semibold">
                          Kamera tidak aktif atau tidak terdeteksi
                        </p>
                        <p className="max-w-sm text-xs text-white/75">
                          {izinGaleri
                            ? "Izinkan akses kamera pada browser atau pilih Unggah Galeri untuk melampirkan foto kerusakan (JPEG/PNG/WebP)."
                            : "Izinkan akses kamera pada browser Anda untuk memotret kerusakan langsung."}
                        </p>
                      </div>
                    )}

                    {/* Overlay koordinat GPS di viewfinder (sesuai referensi) */}
                    <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-between gap-2 rounded-control bg-brand/85 px-3.5 py-2 text-xs text-fg-inverse backdrop-blur-xs">
                      <span className="flex items-center gap-1.5 font-medium tabular-nums">
                        <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {lat.toFixed(4)}, {lng.toFixed(4)} • {alamat}
                        </span>
                      </span>
                      <span className="font-semibold text-white/90">
                        {kameraSiap ? "Kamera Perangkat" : "Jarak 1–2 meter"}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2.5">
                    <Button
                      variant="sekunder"
                      onClick={() => {
                        hentikanStreamKamera();
                        setModeLangkah1("ringkas");
                        if (ulangAwal) {
                          setLangkah(3);
                        }
                      }}
                    >
                      Batal
                    </Button>
                    {izinGaleri && (
                      <Button
                        variant="sekunder"
                        onClick={bukaGaleriLokal}
                      >
                        <ImagePlus className="h-4 w-4" aria-hidden="true" />
                        Unggah Galeri
                      </Button>
                    )}
                    <button
                      type="button"
                      disabled={!kameraSiap}
                      onClick={handleAmbilFotoKamera}
                      className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-control bg-brand px-4 text-sm font-semibold text-fg-inverse shadow-xs transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Camera className="h-4 w-4" aria-hidden="true" />
                      <span>Ambil Foto dan Gunakan</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {modeLangkah1 === "ringkas" && (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Kartu Kiri: Foto Kerusakan */}
                <div className="overflow-hidden rounded-large border border-border bg-card shadow-2xs lg:col-span-6">
                  <div className="flex items-center justify-between bg-brand px-4 py-3 text-fg-inverse">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <Camera className="h-4 w-4" aria-hidden="true" />
                      <span>Foto Kerusakan</span>
                    </div>
                    <span className="rounded-full bg-card px-3 py-0.5 text-xs font-semibold text-brand">
                      {foto
                        ? foto.sumber === "kamera"
                          ? "Kamera · GPS"
                          : "Dari Galeri"
                        : "Belum ada foto"}
                    </span>
                  </div>

                  <div className="p-4 sm:p-5 space-y-4" {...propsAreaSeretFoto}>
                    {foto ? (
                      <>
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
                          {overlaySeretFoto}
                        </div>
                        <div className={cn("grid grid-cols-1 gap-2.5", izinGaleri && "sm:grid-cols-2")}>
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
                      </>
                    ) : (
                      <div
                        className={cn(
                          "relative flex min-h-[270px] flex-col items-center justify-center rounded-card border border-dashed p-6 text-center transition-colors",
                          sedangSeretFoto && izinGaleri
                            ? "border-2 border-brand bg-brand/10"
                            : "border-selection-border bg-[#EBF1F9]",
                        )}
                      >
                        {overlaySeretFoto}
                        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand/10 text-brand">
                          <ImageIcon className="h-6 w-6" aria-hidden="true" />
                        </span>
                        <h2 className="mt-3 text-base font-bold text-fg">
                          Belum ada foto terlampir
                        </h2>
                        <p className="mt-1.5 max-w-sm text-xs sm:text-sm text-fg-muted-strong">
                          {izinGaleri
                            ? "Ambil foto langsung di lokasi (GPS otomatis aktif), atau seret dan lepas foto dari perangkat Anda ke area ini."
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
                      </div>
                    )}
                  </div>
                </div>

                {/* Kartu Kanan: Sesuaikan Lokasi */}
                <div className="flex flex-col justify-between rounded-large border border-border bg-card p-4 sm:p-5 shadow-2xs lg:col-span-6">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm font-bold text-fg">
                        <MapPin className="h-4 w-4 text-brand" aria-hidden="true" />
                        <span>Sesuaikan Lokasi</span>
                      </div>
                      {foto ? (
                        <button
                          type="button"
                          onClick={() => setModalPetaTerbuka(true)}
                          className="cursor-pointer text-xs font-semibold text-brand hover:underline"
                        >
                          Cari alamat / Ubah pin
                        </button>
                      ) : (
                        <span className="rounded-full bg-brand px-3 py-0.5 text-xs font-semibold text-fg-inverse">
                          Menunggu Foto
                        </span>
                      )}
                    </div>

                    {foto ? (
                      <>
                        <PratinjauPetaKlik
                          lat={lat}
                          lng={lng}
                          lokasiPenting={lokasiPenting}
                          onBukaModal={() => setModalPetaTerbuka(true)}
                        />

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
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
                            <span className="text-brand font-medium">
                              {teksSumberLokasi}
                            </span>
                          </p>
                        </div>
                      </>
                    ) : (
                      <div className="flex min-h-[220px] flex-col items-center justify-center rounded-card border border-border bg-[#EBF1F9] p-6 text-center">
                        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand/10 text-brand">
                          <MapIcon className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <p className="mt-3 max-w-sm text-xs sm:text-sm leading-relaxed text-fg-muted-strong">
                          Jika <strong className="text-fg">Ambil Foto</strong>,
                          GPS otomatis merekam lokasi tepat. Jika{" "}
                          <strong className="text-fg">Upload dari Galeri</strong>,
                          lokasi terkini dibaca otomatis dan Anda dapat menyesuaikan
                          titik lokasi di peta.
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="pt-4">
                    <button
                      type="button"
                      disabled={!foto}
                      onClick={lanjutKeLangkah2}
                      className={cn(
                        "inline-flex h-11 w-full items-center justify-center rounded-control text-sm font-semibold transition-colors",
                        foto
                          ? "cursor-pointer bg-brand text-fg-inverse shadow-xs hover:bg-brand-hover"
                          : "cursor-not-allowed border border-border bg-subtle text-fg-muted",
                      )}
                    >
                      Selanjutnya
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* ==================== LANGKAH 2: ISI LAPORAN ==================== */}
        {langkah === 2 && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Ringkasan Foto & Lokasi Kiri */}
            <div className="rounded-large border border-border bg-page p-4 sm:p-5 space-y-4 lg:col-span-5">
              {foto && (
                <div className="aspect-[4/3] w-full overflow-hidden rounded-card border border-border bg-subtle">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={foto.url}
                    alt={foto.nama}
                    className="h-full w-full object-cover"
                  />
                </div>
              )}

              <div>
                <span className="inline-flex items-center rounded-full bg-status-info-bg px-3 py-1 text-xs font-semibold text-brand">
                  Foto Terlampir
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-fg">
                  Alamat Lokasi Kerusakan
                </div>
                <div className="rounded-control border border-border bg-card px-3 py-2.5 text-sm text-fg">
                  {alamat}
                </div>
                <p className="text-xs text-fg-muted-strong tabular-nums">
                  Koordinat: {lat.toFixed(4)}, {lng.toFixed(4)}
                </p>
              </div>
            </div>

            {/* Form Informasi Kerusakan Kanan */}
            <div className="rounded-large border border-border bg-card p-4 sm:p-6 space-y-5 shadow-2xs lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-base font-bold text-fg">
                  <Edit3 className="h-4 w-4 text-brand" aria-hidden="true" />
                  <span>Informasi Kerusakan</span>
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

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-fg">
                    Kategori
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
                      kategoriAktif.jenisKerusakan.includes(jenisKerusakan)
                        ? jenisKerusakan
                        : kategoriAktif.jenisKerusakan[0]
                    }
                    onValueChange={setJenisKerusakan}
                    options={kategoriAktif.jenisKerusakan.map((j) => ({
                      value: j,
                      label: j,
                    }))}
                  />
                </div>
              </div>

              {/* Perkiraan Tingkat Kerusakan (Radio Pill Cards) */}
              <div className="space-y-2">
                <span className="block text-xs font-semibold text-fg">
                  Perkiraan Tingkat Kerusakan
                </span>
                <div className="grid grid-cols-3 gap-2.5">
                  {(
                    [
                      { id: "ringan", label: "Ringan" },
                      { id: "sedang", label: "Sedang" },
                      { id: "berat", label: "Berat" },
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
                          "flex h-11 cursor-pointer items-center gap-2.5 rounded-control border px-3.5 text-sm font-medium transition-colors",
                          terpilih
                            ? "border-brand bg-selection-bg font-semibold text-brand"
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
                        <span>{opsi.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="deskripsi-step2"
                  className="text-xs font-semibold text-fg"
                >
                  Deskripsi Kerusakan
                </label>
                <Textarea
                  id="deskripsi-step2"
                  value={deskripsi}
                  onChange={(e) => setDeskripsi(e.target.value)}
                  placeholder="Jelaskan kondisi kerusakan, ukuran perkiraan, atau dampaknya terhadap warga sekitar..."
                  rows={4}
                />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <Button
                  variant="sekunder"
                  className="h-10"
                  onClick={() => setLangkah(1)}
                >
                  Sebelumnya
                </Button>
                <button
                  type="button"
                  onClick={lanjutKeLangkah3}
                  className="inline-flex h-10 cursor-pointer items-center justify-center rounded-control bg-brand px-4 text-sm font-semibold text-fg-inverse shadow-xs transition-colors hover:bg-brand-hover"
                >
                  Selanjutnya
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ==================== LANGKAH 3: ANALISIS & KIRIM ==================== */}
        {langkah === 3 && (
          <div className="space-y-4">
            {ulangAwal && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-status-bahaya-fg/30 bg-status-bahaya-bg/20 px-4 py-3 text-xs sm:text-sm text-fg">
                <span>
                  <strong className="text-status-bahaya-fg">
                    Laporan Ulang dari #{ulangAwal.kodeAsal}:
                  </strong>{" "}
                  data kategori, lokasi, dan keparahan diambil otomatis dari laporan
                  lama. Pengiriman ini membuka tiket aduan baru yang tertaut ke{" "}
                  <strong>#{ulangAwal.kodeAsal}</strong>.
                </span>
                {ulangAwal.sisaHari > 0 && (
                  <span className="rounded-full bg-card px-2.5 py-0.5 text-xs font-semibold text-status-bahaya-fg tabular-nums">
                    Sisa {ulangAwal.sisaHari} hari masa tanggapan
                  </span>
                )}
              </div>
            )}
            {ulangAwal ? (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Kolom Kiri (Laporan Ulang): 1. Foto Kondisi Terbaru (Opsional) & 2. Lokasi Aduan Asal */}
                <div className="space-y-5 lg:col-span-6">
                  <div
                    {...propsAreaSeretFoto}
                    className={cn(
                      "rounded-large border bg-card p-4 sm:p-5 shadow-2xs space-y-3.5 transition-colors",
                      sedangSeretFoto && izinGaleri
                        ? "border-brand ring-2 ring-brand/20"
                        : "border-border",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-fg">
                        <Camera className="h-4 w-4 text-brand" aria-hidden="true" />
                        <span>1. Foto Kondisi Terbaru (Opsional)</span>
                      </div>
                      <span
                        className={cn(
                          "rounded-full px-3 py-0.5 text-xs font-semibold",
                          foto?.file
                            ? "bg-status-sukses-bg text-status-sukses-fg"
                            : "bg-subtle text-fg-muted-strong",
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
                      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-card border border-border bg-subtle">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={foto.url}
                          alt={foto.nama}
                          className="h-full w-full object-cover"
                        />
                        <div className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-control bg-card/95 px-2.5 py-1 text-[11px] font-semibold text-fg shadow-xs tabular-nums">
                          <MapPin className="h-3 w-3 text-brand" aria-hidden="true" />
                          <span>
                            {lat.toFixed(4)}, {lng.toFixed(4)} • {foto.waktu}
                          </span>
                        </div>
                        {overlaySeretFoto}
                      </div>
                    ) : (
                      <div className="relative flex aspect-[16/10] w-full flex-col items-center justify-center rounded-card border border-dashed border-border bg-subtle p-4 text-center text-xs text-fg-muted-strong">
                        {overlaySeretFoto}
                        <Camera className="mb-2 h-6 w-6 text-fg-muted" aria-hidden="true" />
                        <p>
                          {izinGaleri
                            ? "Seret & lepas foto ke sini, atau gunakan tombol di bawah (opsional)."
                            : "Belum ada foto terbaru dilampirkan (opsional)."}
                        </p>
                      </div>
                    )}

                    <p className="text-xs leading-relaxed text-fg-muted-strong">
                      Anda dapat melampirkan foto kondisi terkini sebagai bukti bahwa perbaikan belum tuntas, atau langsung kirim alasan di sebelah kanan.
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
                  <div className="rounded-large border border-border bg-card p-4 sm:p-5 shadow-2xs space-y-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-fg">
                        <MapIcon className="h-4 w-4 text-brand" aria-hidden="true" />
                        <span>2. Lokasi Aduan Asal</span>
                      </div>
                      <span className="rounded-full bg-subtle px-2.5 py-0.5 text-[11px] font-semibold text-fg-muted-strong">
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

                    <div className="rounded-control border border-border bg-subtle px-3.5 py-2.5 text-xs space-y-1">
                      <div className="font-semibold text-fg">{alamat}</div>
                      <div className="text-fg-muted-strong tabular-nums">
                        Koordinat: {lat.toFixed(5)}, {lng.toFixed(5)} · Titik lokasi disalin otomatis ke tiket laporan ulang.
                      </div>
                    </div>
                  </div>
                </div>

                {/* Kolom Kanan (Laporan Ulang): Ringkasan Data Asal + Alasan Belum Beres */}
                <div className="space-y-5 lg:col-span-6">
                  <div className="rounded-large border border-status-bahaya-fg/30 bg-status-bahaya-bg/15 p-4 sm:p-5 space-y-2.5">
                    <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-status-bahaya-fg">
                      <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Tiket Baru Laporan Ulang</span>
                    </div>
                    <p className="text-xs sm:text-[13px] leading-relaxed text-fg">
                      Menandai hasil perbaikan sebagai <strong>Belum beres</strong> akan
                      membuka tiket laporan ulang baru (status <em>Menunggu Verifikasi</em>)
                      yang tertaut ke <strong>#{ulangAwal.kodeAsal}</strong> atau menggabungkan
                      Anda ke tiket laporan ulang yang sedang aktif, sekaligus tercatat di audit kinerja OPD.
                    </p>
                  </div>

                  <div className="rounded-large border border-border bg-card p-4 sm:p-5 shadow-2xs space-y-4">
                    <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-fg">
                      <ClipboardCheck className="h-4 w-4 text-brand" aria-hidden="true" />
                      <span>3. Data Aduan Asal &amp; Alasan Belum Beres</span>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 rounded-control border border-border bg-subtle p-3.5 text-xs sm:grid-cols-2">
                      <div>
                        <span className="text-fg-muted-strong">Kategori</span>
                        <div className="mt-0.5 font-semibold text-fg">
                          {ulangAwal.kategoriNama}
                        </div>
                      </div>
                      <div>
                        <span className="text-fg-muted-strong">Tingkat Keparahan</span>
                        <div className="mt-0.5 font-semibold text-fg tabular-nums">
                          {keparahan}/5 ({labelTingkatKeparahan(keparahan)})
                        </div>
                      </div>
                      {ulangAwal.opdNama && (
                        <div className="sm:col-span-2">
                          <span className="text-fg-muted-strong">Dinas Penanganan Sebelumnya</span>
                          <div className="mt-0.5 font-semibold text-fg">
                            {ulangAwal.opdNama}
                          </div>
                        </div>
                      )}
                      {ulangAwal.deskripsiLama && (
                        <div className="sm:col-span-2 border-t border-border pt-2">
                          <span className="text-fg-muted-strong">Deskripsi Laporan Sebelumnya</span>
                          <div className="mt-0.5 text-fg leading-relaxed">
                            {ulangAwal.deskripsiLama}
                          </div>
                        </div>
                      )}
                    </div>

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
                        rows={4}
                      />
                    </div>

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

                    <div className="pt-1">
                      <Link
                        href={`/warga/laporanku?tab=nilai&kode=${encodeURIComponent(ulangAwal.kodeAsal)}`}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:underline"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Kembali ke Laporanku</span>
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            ) : sedangAnalisisStep3 ? (
              <div className="flex min-h-[320px] flex-col items-center justify-center rounded-large border border-border bg-page p-8 text-center">
                <Loader2
                  className="h-8 w-8 animate-spin text-brand"
                  aria-hidden="true"
                />
                <h2 className="mt-4 text-base font-bold text-fg">
                  Menjalankan Analisis AI &amp; Cek Laporan Serupa...
                </h2>
                <p className="mt-1 text-sm text-fg-muted-strong">
                  Memeriksa kelayakan foto, lokasi GPS, dan mencocokkan aduan di sekitar titik Anda.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Kolom Kiri: 1. Foto Kerusakan & 2. Titik Lokasi di Peta */}
                <div className="space-y-5 lg:col-span-6">
                  {/* 1. Foto Kerusakan */}
                  <div
                    {...propsAreaSeretFoto}
                    className={cn(
                      "rounded-large border bg-card p-4 sm:p-5 shadow-2xs space-y-3.5 transition-colors",
                      sedangSeretFoto && izinGaleri
                        ? "border-brand ring-2 ring-brand/20"
                        : "border-border",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-fg">
                        <Camera className="h-4 w-4 text-brand" aria-hidden="true" />
                        <span>1. Foto Kerusakan</span>
                      </div>
                      <span className="rounded-full bg-status-sukses-bg px-3 py-0.5 text-xs font-semibold text-status-sukses-fg">
                        {foto?.file ? "Siap Diverifikasi" : "Perlu Foto Baru"}
                      </span>
                    </div>

                    {foto && (
                      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-card border border-border bg-subtle">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={foto.url}
                          alt={foto.nama}
                          className="h-full w-full object-cover"
                        />
                        <div className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-control bg-card/95 px-2.5 py-1 text-[11px] font-semibold text-fg shadow-xs tabular-nums">
                          <MapPin className="h-3 w-3 text-brand" aria-hidden="true" />
                          <span>
                            {lat.toFixed(4)}, {lng.toFixed(4)} • {foto.waktu}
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

                  {/* 2. Titik Lokasi di Peta */}
                  <div className="rounded-large border border-border bg-card p-4 sm:p-5 shadow-2xs space-y-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-fg">
                        <MapIcon className="h-4 w-4 text-brand" aria-hidden="true" />
                        <span>2. Titik Lokasi di Peta</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setModalPetaTerbuka(true)}
                        className="cursor-pointer text-xs font-semibold text-oranye-strong hover:underline"
                      >
                        Cari alamat / Ubah pin
                      </button>
                    </div>

                    <PratinjauPetaKlik
                      lat={lat}
                      lng={lng}
                      lokasiPenting={lokasiPenting}
                      onBukaModal={() => setModalPetaTerbuka(true)}
                    />

                    <div className="space-y-1.5">
                      <label
                        htmlFor="alamat-step3"
                        className="text-xs font-semibold text-fg"
                      >
                        Alamat Lokasi Kerusakan
                      </label>
                      <Input
                        id="alamat-step3"
                        value={alamat}
                        onChange={(e) => {
                          setAlamatDieditManual(true);
                          setAlamat(e.target.value);
                        }}
                      />
                      <p className="text-xs text-fg-muted-strong">
                        Lokasi berada di sekitar{" "}
                        {perkirakanAlamatDariKoordinat(lat, lng).kecamatan},
                        Kota Semarang.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Kolom Kanan: Alert Kecocokan + 3. Hasil Identifikasi Kerusakan */}
                <div className="space-y-5 lg:col-span-6">
                  {/* Alert 1: Kerusakan Serupa Telah Dilaporkan (Laporanku-warga 11) */}
                  {kandidatDuplikat &&
                    (modeStep3 === "duplikat" || modeStep3 === "dukung") && (
                      <div className="rounded-large border border-[#E5B84B] bg-[#FFFBEB] p-4 sm:p-5 space-y-3.5">
                        <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-[#92400E]">
                          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>Kerusakan Serupa Telah Dilaporkan</span>
                        </div>

                        <p className="text-xs sm:text-[13px] leading-relaxed text-[#78350F]">
                          Aduan{" "}
                          <strong className="tabular-nums">
                            #{kandidatDuplikat.kode}
                          </strong>{" "}
                          berada sekitar{" "}
                          <strong className="tabular-nums">
                            {Math.round(kandidatDuplikat.jarakM)} meter
                          </strong>{" "}
                          dari lokasi yang Anda tandai dan telah didukung oleh{" "}
                          <strong className="tabular-nums">
                            {kandidatDuplikat.jumlahPelapor} warga
                          </strong>
                          . Apakah ini kerusakan yang sama?
                        </p>

                        <div className="flex items-center gap-3 rounded-card border border-[#FDE68A] bg-card p-3">
                          {kandidatDuplikat.fotoUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={kandidatDuplikat.fotoUrl}
                              alt={`Foto ${kandidatDuplikat.kode}`}
                              className="h-14 w-20 shrink-0 rounded-control object-cover border border-border"
                            />
                          ) : (
                            <div className="flex h-14 w-20 shrink-0 items-center justify-center rounded-control border border-border bg-subtle text-fg-muted">
                              <Camera className="h-5 w-5" aria-hidden="true" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1 text-xs">
                            <div className="font-bold text-fg">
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
                        </div>

                        <div className="space-y-2">
                          <button
                            type="button"
                            onClick={() => setModeStep3("dukung")}
                            aria-pressed={modeStep3 === "dukung"}
                            className={cn(
                              "inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-control px-4 text-xs sm:text-sm font-semibold text-white transition-colors",
                              modeStep3 === "dukung"
                                ? "bg-oranye-strong ring-2 ring-oranye/30"
                                : "bg-oranye hover:bg-oranye-strong",
                            )}
                          >
                            <ThumbsUp className="h-4 w-4" aria-hidden="true" />
                            <span>
                              Ya, Kerusakan yang Sama — Dukung Laporan (
                              {kandidatDuplikat.jumlahPelapor})
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setModeStep3("baru")}
                            className="inline-flex h-10 w-full cursor-pointer items-center justify-center rounded-control border border-[#FCD34D] bg-card px-4 text-xs sm:text-sm font-semibold text-fg transition-colors hover:bg-subtle"
                          >
                            Bukan, Kerusakan Berbeda — Buat Laporan Baru
                          </button>
                        </div>
                      </div>
                    )}

                  {pesanCekAi && (
                    <div className="rounded-control border border-border bg-subtle px-3.5 py-2.5 text-xs text-fg-muted-strong">
                      {pesanCekAi}
                    </div>
                  )}

                  {/* Alert 2: Belum Ada Laporan Serupa (Laporanku-Warga 12) */}
                  {(modeStep3 === "baru" || !kandidatDuplikat) && (
                    <div className="rounded-large border border-[#86EFAC] bg-[#ECFDF5] p-4 sm:p-5 space-y-3">
                      <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-[#15803D]">
                        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Belum Ada Laporan Serupa</span>
                      </div>

                      <p className="text-xs sm:text-[13px] leading-relaxed text-[#166534]">
                        Kerusakan di titik ini belum pernah dilaporkan warga lain.
                        Laporan Anda akan tercatat sebagai{" "}
                        <strong>Laporan Induk</strong> pertama di peta publik dan
                        langsung masuk antrean AI untuk diprioritaskan ke dinas
                        terkait.
                      </p>

                      <div className="flex items-center justify-between rounded-control border border-[#BBF7D0] bg-card px-3.5 py-2 text-xs">
                        <span className="font-bold text-fg">Pelapor Pertama</span>
                        <span className="rounded-full bg-subtle px-2.5 py-0.5 font-semibold text-fg-muted-strong tabular-nums">
                          0 Duplikat
                        </span>
                      </div>

                      {kandidatDuplikat && (
                        <button
                          type="button"
                          onClick={() => setModeStep3("duplikat")}
                          className="cursor-pointer text-xs font-semibold text-[#15803D] hover:underline"
                        >
                          ← Tinjau ulang laporan serupa di sekitar lokasi
                        </button>
                      )}
                    </div>
                  )}

                  {/* 3. Hasil Identifikasi Kerusakan */}
                  <div className="rounded-large border border-border bg-card p-4 sm:p-5 shadow-2xs space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-fg">
                        <Sparkles className="h-4 w-4 text-brand" aria-hidden="true" />
                        <span>3. Hasil Identifikasi Kerusakan</span>
                      </div>
                      {modeIsiAi && (
                        <span className="rounded-full bg-status-info-bg px-2.5 py-0.5 text-[11px] font-semibold text-brand">
                          Auto AI
                        </span>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-fg">
                        Kategori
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
                      <label
                        htmlFor="jenis-step3"
                        className="text-xs font-semibold text-fg"
                      >
                        Jenis Kerusakan
                      </label>
                      <Input
                        id="jenis-step3"
                        value={jenisKerusakan}
                        onChange={(e) => setJenisKerusakan(e.target.value)}
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-fg">
                          Tingkat Keparahan
                        </span>
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums",
                            keparahan >= 4
                              ? "bg-status-bahaya-bg text-status-bahaya-fg"
                              : keparahan === 3
                                ? "bg-status-peringatan-bg text-status-peringatan-fg"
                                : "bg-status-sukses-bg text-status-sukses-fg",
                          )}
                        >
                          {keparahan}/5 {labelTingkatKeparahan(keparahan)}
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
                                "h-10 cursor-pointer rounded-control border text-sm font-bold transition-colors tabular-nums",
                                aktif
                                  ? modeStep3 === "dukung"
                                    ? "border-oranye bg-oranye text-white"
                                    : "border-brand bg-brand text-fg-inverse"
                                  : "border-border bg-subtle text-fg hover:bg-card",
                              )}
                            >
                              {n}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="deskripsi-step3"
                        className="text-xs font-semibold text-fg"
                      >
                        Deskripsi Laporan
                      </label>
                      <Textarea
                        id="deskripsi-step3"
                        value={deskripsi}
                        onChange={(e) => setDeskripsi(e.target.value)}
                        rows={4}
                      />
                    </div>

                    <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-fg">
                      <input
                        type="checkbox"
                        checked={kirimAnonim}
                        onChange={(e) => setKirimAnonim(e.target.checked)}
                        className="h-4 w-4 rounded border-border-control text-brand accent-brand"
                      />
                      <span>Kirim sebagai anonim</span>
                    </label>

                    <button
                      type="button"
                      disabled={sedangKirim}
                      onClick={handleKirimLaporan}
                      className={cn(
                        "inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-control text-sm font-semibold text-white shadow-xs transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                        modeStep3 === "dukung"
                          ? "bg-oranye hover:bg-oranye-strong"
                          : "bg-brand hover:bg-brand-hover",
                      )}
                    >
                      {sedangKirim && (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      )}
                      <span>
                        {sedangKirim
                          ? "Mengirim..."
                          : modeStep3 === "dukung" && kandidatDuplikat
                            ? `Kirim Dukungan Laporan (#${kandidatDuplikat.kode})`
                            : "Kirim Laporan"}
                      </span>
                    </button>

                    <p className="text-xs leading-relaxed text-fg-muted-strong">
                      Jika kerusakan yang Anda temukan sama dengan laporan
                      sebelumnya, pilih <strong>Dukung Laporan</strong> agar
                      penanganannya dapat dipantau bersama.
                    </p>

                    <div className="pt-1">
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
                </div>
              </div>
            )}
          </div>
        )}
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
