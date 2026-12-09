"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { Building2, Pencil, Search, UserPlus, Users } from "lucide-react";
import { aturAktifAkunAksi, aturAktifOpdAksi, tambahOperator } from "@/app/admin/actions";
import { cn } from "@/lib/cn";
import {
  AvatarInisial,
  Badge,
  Button,
  EmptyState,
  FormField,
  Input,
  LencanaOpd,
  ModalKonfirmasi,
  Pagination,
  ResponsiveDialog,
  Select,
  useToast,
} from "@/components/ui";
import type { AkunDinas, DetailOpd as Detail } from "@/server/dal/admin-kelola";
import {
  HalamanAdmin,
  KELAS_BARIS,
  KELAS_KARTU,
  KELAS_KEPALA_TABEL,
  KELAS_TABEL,
  KELAS_TD,
  KELAS_TOMBOL_SEKUNDER,
  KepalaHalaman,
  KepalaKolom,
  KepalaUrut,
  gayaBarisMasuk,
  useUrutan, KELAS_WADAH_TABEL } from "./halaman-admin";

const PetaTitik = dynamic(() => import("./peta-titik").then((m) => m.PetaTitik), { ssr: false });


const WAKTU = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });

type Konfirmasi =
  | { jenis: "opd"; aktif: boolean }
  | { jenis: "akun"; akun: AkunDinas; peran: "operator" | "petugas"; aktif: boolean }
  | null;

export function DetailOpd({ opd }: { opd: Detail }) {
  const router = useRouter();
  const { tampilkanToast } = useToast();
  const [memproses, mulai] = React.useTransition();
  const [operatorTerbuka, setOperatorTerbuka] = React.useState(false);
  const [konfirmasi, setKonfirmasi] = React.useState<Konfirmasi>(null);

  function jalankan(fn: () => Promise<{ ok: true } | { ok: false; pesan: string }>, sukses: string) {
    mulai(async () => {
      const h = await fn();
      if (!h.ok) {
        tampilkanToast({ jenis: "gagal", pesan: h.pesan });
        return;
      }
      tampilkanToast({ jenis: "sukses", pesan: sukses });
      setKonfirmasi(null);
      router.refresh();
    });
  }

  const operatorAktif = opd.operator.filter((o) => o.aktif).length;
  const petugasAktif = opd.petugas.filter((p) => p.aktif).length;

  return (
    <HalamanAdmin>
      <KepalaHalaman
        kembali={{ href: "/admin/opd", label: "OPD & Petugas" }}
        depan={<LencanaOpd singkatan={opd.singkatan} ukuran="lg" className={cn("h-14 w-14 text-[15px]", !opd.aktif && "grayscale")} />}
        judul={opd.nama}
        deskripsi={`${opd.singkatan} · ${opd.operator.length} akun operator · ${opd.petugas.length} petugas lapangan · ${opd.aduanAktif} aduan aktif`}
        aksi={
          <Link href={`/admin/opd/${opd.id}/edit`} className={KELAS_TOMBOL_SEKUNDER}>
            <Pencil className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            Edit Data OPD
          </Link>
        }
      />

      <section className={cn(KELAS_KARTU, "p-5")}>
        <h2 className="text-[16px] font-semibold text-fg">Informasi OPD</h2>
        <div className="mt-3 grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
          <dl className="divide-y divide-border">
          <Baris label="Nama OPD">
            <span className="flex items-center gap-3">
              <LencanaOpd singkatan={opd.singkatan} ukuran="sm" className={cn(!opd.aktif && "grayscale")} />
              <span className="font-semibold">{opd.nama}</span>
            </span>
          </Baris>
          <Baris label="Singkatan">{opd.singkatan}</Baris>
          <Baris label="Kategori aduan ditangani">
            <span className="flex flex-wrap gap-1.5">
              {opd.kategori.length === 0 ? (
                <span className="text-fg-muted">Belum ada</span>
              ) : (
                opd.kategori.map((k) => (
                  <span key={k.kode} className="rounded-full border border-border px-2.5 py-0.5 text-[12.5px] font-medium text-fg">
                    {k.nama}
                  </span>
                ))
              )}
            </span>
          </Baris>
          <Baris label="Beban kerja">
            {opd.aduanAktif} aduan aktif · {opd.aduanSelesai} aduan selesai
          </Baris>
          <Baris label="Status OPD">
            <Badge tone={opd.aktif ? "sukses" : "netral"}>{opd.aktif ? "Aktif" : "Nonaktif"}</Badge>
          </Baris>
          <Baris label="Alamat kantor">
            {opd.kantor ? (
              <span>
                {opd.kantor.alamat ?? <span className="text-fg-muted">Alamat belum diisi</span>}
                <span className="mt-0.5 block text-[12.5px] font-normal tabular-nums text-fg-muted">
                  {opd.kantor.lat.toFixed(6)}, {opd.kantor.lng.toFixed(6)}
                </span>
              </span>
            ) : (
              <span className="text-fg-muted">Titik kantor belum diatur</span>
            )}
          </Baris>
          </dl>
          {opd.kantor ? (
            <div className="relative h-[240px] overflow-hidden rounded-control border border-border">
              <PetaTitik lat={opd.kantor.lat} lng={opd.kantor.lng} radiusM={0} zoomAwal={15.5} />
            </div>
          ) : (
            <div className="flex h-[240px] flex-col items-center justify-center gap-2 rounded-control border border-dashed border-border-control bg-subtle px-6 text-center">
              <Building2 className="h-6 w-6 text-fg-muted" strokeWidth={1.75} aria-hidden="true" />
              <p className="text-[13px] text-fg-muted-strong">Titik kantor belum diatur. Peta OPD &amp; petugas memakai pusat kota sebagai titik awal rute.</p>
              <Link href={`/admin/opd/${opd.id}/edit`} className="text-[13px] font-semibold text-brand hover:underline">
                Atur lokasi kantor
              </Link>
            </div>
          )}
        </div>
      </section>

      <section className={cn(KELAS_KARTU, "p-5")}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[16px] font-semibold text-fg">
            Akun Operator <span className="font-normal text-fg-muted">({operatorAktif} aktif)</span>
          </h2>
          <Button variant="sekunder" size="sm" onClick={() => setOperatorTerbuka(true)}>
            <UserPlus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            Tambah operator
          </Button>
        </div>
        {opd.operator.length === 0 ? (
          <p className="py-8 text-center text-[14px] text-fg-muted">Belum ada akun operator. OPD tanpa operator tidak dapat menerima disposisi.</p>
        ) : (
          <TabelAkun
            akun={opd.operator}
            kolomTambahan={{ judul: "Terakhir masuk", isi: (a) => (a.terakhirMasuk ? WAKTU.format(new Date(a.terakhirMasuk)) : "Belum pernah"), kunci: (a) => (a.terakhirMasuk ? new Date(a.terakhirMasuk).getTime() : null) }}
            onAtur={(a) => setKonfirmasi({ jenis: "akun", akun: a, peran: "operator", aktif: !a.aktif })}
          />
        )}
      </section>

      <section className={cn(KELAS_KARTU, "p-5")}>
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="text-[16px] font-semibold text-fg">
            Petugas lapangan <span className="font-normal text-fg-muted">({petugasAktif} aktif)</span>
          </h2>
          <span className="text-[12.5px] text-fg-muted">Ditambah dan diatur oleh Operator {opd.singkatan}</span>
        </div>
        {opd.petugas.length === 0 ? (
          <EmptyState
            ikon={<Users className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />}
            judul="Belum ada petugas lapangan"
            deskripsi={`Operator ${opd.singkatan} menambahkan petugas dari halaman Tim Petugas.`}
          />
        ) : (
          <TabelAkun
            akun={opd.petugas}
            kolomTambahan={{ judul: "Wilayah kerja", isi: (a) => a.kecamatanNama ?? "–" }}
            tampilkanTugas
            dapatDicari
            onAtur={(a) => setKonfirmasi({ jenis: "akun", akun: a, peran: "petugas", aktif: !a.aktif })}
          />
        )}
      </section>

      <p className="rounded-card bg-brand-soft px-4 py-3 text-[13px] text-brand">
        Operator {opd.singkatan} menerima dan menugaskan aduan; petugas lapangan mengambil foto bukti dari HP masing-masing. Admin dapat
        menonaktifkan akun bila diperlukan. Riwayat akun tetap tersimpan.
      </p>
      <DialogTambahOperator terbuka={operatorTerbuka} onTutup={() => setOperatorTerbuka(false)} opdId={opd.id} singkatan={opd.singkatan} />

      <ModalKonfirmasi
        terbuka={konfirmasi !== null}
        onTutup={() => setKonfirmasi(null)}
        catatanWajib={false}
        varian={konfirmasi?.aktif ? "utama" : "bahaya"}
        sedangMemproses={memproses}
        judul={
          konfirmasi?.jenis === "opd"
            ? `${konfirmasi.aktif ? "Aktifkan" : "Nonaktifkan"} ${opd.nama}?`
            : konfirmasi
              ? `${konfirmasi.aktif ? "Aktifkan" : "Nonaktifkan"} ${konfirmasi.akun.nama}?`
              : ""
        }
        konsekuensi={
          konfirmasi?.jenis === "opd"
            ? konfirmasi.aktif
              ? "OPD kembali muncul di pilihan disposisi."
              : "OPD tidak lagi muncul di pilihan disposisi. Ditolak bila masih ada aduan aktif. Akun operator dan petugas tidak ikut dinonaktifkan."
            : konfirmasi?.aktif
              ? "Akun dapat masuk kembali."
              : konfirmasi?.peran === "petugas"
                ? "Petugas tidak dapat masuk. Ditolak bila masih memegang tugas aktif; alihkan dulu ke petugas lain."
                : "Operator tidak dapat masuk sampai diaktifkan kembali."
        }
        labelKonfirmasi={konfirmasi?.aktif ? "Aktifkan" : "Nonaktifkan"}
        onKonfirmasi={() => {
          if (!konfirmasi) return;
          if (konfirmasi.jenis === "opd") {
            jalankan(() => aturAktifOpdAksi({ opdId: opd.id, aktif: konfirmasi.aktif }), `${opd.singkatan} ${konfirmasi.aktif ? "diaktifkan" : "dinonaktifkan"}.`);
          } else {
            jalankan(
              () => aturAktifAkunAksi({ akunId: konfirmasi.akun.id, aktif: konfirmasi.aktif }),
              `${konfirmasi.akun.nama} ${konfirmasi.aktif ? "diaktifkan" : "dinonaktifkan"}.`,
            );
          }
        }}
      />
    </HalamanAdmin>
  );
}

function Baris({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 py-3 sm:grid-cols-[240px_1fr] sm:items-center">
      <dt className="text-[13.5px] text-fg-muted">{label}</dt>
      <dd className="text-[14px] font-medium text-fg">{children}</dd>
    </div>
  );
}

function TabelAkun({
  akun,
  kolomTambahan,
  tampilkanTugas = false,
  dapatDicari = false,
  onAtur,
}: {
  akun: AkunDinas[];
  kolomTambahan: { judul: string; isi: (a: AkunDinas) => React.ReactNode; kunci?: (a: AkunDinas) => string | number | null };
  tampilkanTugas?: boolean;
  /** Tampilkan pencarian, jumlah baris, dan halaman (untuk daftar petugas yang bisa panjang). */
  dapatDicari?: boolean;
  onAtur: (a: AkunDinas) => void;
}) {
  const [cari, setCari] = React.useState("");
  const [per, setPer] = React.useState(10);
  const [hal, setHal] = React.useState(1);
  const q = cari.trim().toLowerCase();
  const saring = q
    ? akun.filter((a) => [a.nama, a.email ?? "", a.kecamatanNama ?? ""].some((t) => t.toLowerCase().includes(q)))
    : akun;
  const { urut, ubah, terurut: semuaUrut, nomor } = useUrutan(
    saring,
    { kolom: "nama", arah: "naik" },
    {
      nama: (a) => a.nama,
      email: (a) => a.email,
      tambahan: (a) => (kolomTambahan.kunci ? kolomTambahan.kunci(a) : String(kolomTambahan.isi(a) ?? "")),
      tugas: (a) => a.tugasAktif,
      status: (a) => (a.aktif ? 0 : 1),
    },
    ["tugas"],
    akun,
  );
  const totalHal = dapatDicari ? Math.max(1, Math.ceil(semuaUrut.length / per)) : 1;
  const halAman = Math.min(hal, totalHal);
  const mulai = (halAman - 1) * per;
  const terurut = dapatDicari ? semuaUrut.slice(mulai, mulai + per) : semuaUrut;
  return (
    <div className="-mx-5 mt-3">
      {dapatDicari && (
        <div className="flex flex-wrap items-center gap-3 px-5 pb-3">
          <label className="flex h-10 w-full items-center gap-2 rounded-control border border-border bg-card px-3 transition-colors focus-within:border-brand sm:w-72">
            <Search className="h-4 w-4 shrink-0 text-fg-muted" strokeWidth={2} aria-hidden="true" />
            <input
              type="search"
              value={cari}
              onChange={(e) => {
                setCari(e.target.value);
                setHal(1);
              }}
              placeholder="Cari nama, email, atau wilayah…"
              aria-label="Cari petugas"
              className="w-full bg-transparent text-[14px] text-fg outline-none placeholder:text-fg-muted"
            />
          </label>
          <label className="ml-auto flex items-center gap-2 text-[13px] text-fg-muted">
            Tampilkan
            <div className="w-20">
              <Select
                value={String(per)}
                onValueChange={(v) => {
                  setPer(Number(v));
                  setHal(1);
                }}
                options={["10", "25", "50"].map((v) => ({ value: v, label: v }))}
              />
            </div>
            baris
          </label>
        </div>
      )}
      {dapatDicari && semuaUrut.length === 0 && <p className="border-t border-border py-8 text-center text-[14px] text-fg-muted">Tidak ada petugas yang cocok.</p>}
      <div className={KELAS_WADAH_TABEL}><table className={KELAS_TABEL}>
        <thead className={cn(KELAS_KEPALA_TABEL, "border-t")}>
          <tr>
            <KepalaUrut label="No." kolom="no" urut={urut} onUrut={ubah} className="w-16 pl-5" />
            <KepalaUrut label="Nama" kolom="nama" urut={urut} onUrut={ubah} />
            <KepalaUrut label="Email" kolom="email" urut={urut} onUrut={ubah} />
            <KepalaUrut label={kolomTambahan.judul} kolom="tambahan" urut={urut} onUrut={ubah} />
            {tampilkanTugas && <KepalaUrut label="Tugas aktif" kolom="tugas" urut={urut} onUrut={ubah} />}
            <KepalaUrut label="Status" kolom="status" urut={urut} onUrut={ubah} />
            <KepalaKolom className="pr-5 text-right">Aksi</KepalaKolom>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {terurut.map((a, i) => (
            <tr key={a.id} className={KELAS_BARIS} style={gayaBarisMasuk(i)}>
              <td className={cn(KELAS_TD, "pl-5 tabular-nums text-fg-muted")}>{nomor(a)}</td>
              <td className={KELAS_TD}>
                <span className="flex items-center gap-2.5">
                  <AvatarInisial nama={a.nama} className="shrink-0" />
                  <span className={cn("font-medium", a.aktif ? "text-fg" : "text-fg-muted")}>{a.nama}</span>
                </span>
              </td>
              <td className={cn(KELAS_TD, "break-all text-fg-muted-strong")}>{a.email ?? "–"}</td>
              <td className={cn(KELAS_TD, "text-fg-muted-strong")}>{kolomTambahan.isi(a)}</td>
              {tampilkanTugas && <td className={cn(KELAS_TD, "tabular-nums")}>{a.tugasAktif}</td>}
              <td className={KELAS_TD}>
                <Badge tone={a.aktif ? "sukses" : "netral"}>{a.aktif ? "Aktif" : "Nonaktif"}</Badge>
              </td>
              <td className={cn(KELAS_TD, "pr-5 text-right")}>
                <button
                  type="button"
                  onClick={() => onAtur(a)}
                  className={cn(
                    "cursor-pointer rounded-control px-2 py-1 text-[13px] font-semibold transition-[background-color,transform] duration-[var(--duration-cepat)] active:scale-[0.96]",
                    a.aktif ? "text-status-bahaya-fg hover:bg-status-bahaya-bg" : "text-brand hover:bg-brand-soft",
                  )}
                >
                  {a.aktif ? "Nonaktifkan" : "Aktifkan"}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table></div>
      {dapatDicari && semuaUrut.length > 0 && (
        <div className="border-t border-border px-5 py-3">
          <Pagination
            halaman={halAman}
            totalHalaman={totalHal}
            mulai={mulai + 1}
            selesai={Math.min(mulai + per, semuaUrut.length)}
            totalItem={semuaUrut.length}
            onPindah={setHal}
          />
        </div>
      )}
    </div>
  );
}

function DialogTambahOperator({ terbuka, onTutup, opdId, singkatan }: { terbuka: boolean; onTutup: () => void; opdId: string; singkatan: string }) {
  const router = useRouter();
  const { tampilkanToast } = useToast();
  const [memproses, mulai] = React.useTransition();
  const [isian, setIsian] = React.useState({ nama: "", email: "", password: "" });
  const [galat, setGalat] = React.useState<string | null>(null);

  function tutup() {
    setIsian({ nama: "", email: "", password: "" });
    setGalat(null);
    onTutup();
  }
  function simpan(e: React.FormEvent) {
    e.preventDefault();
    mulai(async () => {
      const h = await tambahOperator({ opdId, ...isian });
      if (!h.ok) return setGalat(h.pesan);
      tampilkanToast({ jenis: "sukses", pesan: `Operator ${isian.nama} ditambahkan.` });
      tutup();
      router.refresh();
    });
  }
  const set = (k: keyof typeof isian) => (e: React.ChangeEvent<HTMLInputElement>) => setIsian((s) => ({ ...s, [k]: e.target.value }));

  return (
    <ResponsiveDialog
      terbuka={terbuka}
      onTutup={tutup}
      judul={`Tambah operator ${singkatan}`}
      deskripsi="Operator menerima disposisi dan menugaskan petugas lapangan."
      footer={
        <>
          <Button variant="sekunder" onClick={tutup} disabled={memproses}>Batal</Button>
          <Button type="submit" form="form-tambah-operator" loading={memproses}>Tambah</Button>
        </>
      }
    >
      <form id="form-tambah-operator" onSubmit={simpan} className="flex flex-col gap-4">
        <FormField label="Nama" htmlFor="tambah-op-nama" required>
          <Input id="tambah-op-nama" value={isian.nama} onChange={set("nama")} required minLength={2} maxLength={80} />
        </FormField>
        <FormField label="Email" htmlFor="tambah-op-email" required>
          <Input id="tambah-op-email" type="email" value={isian.email} onChange={set("email")} autoComplete="off" required />
        </FormField>
        <FormField label="Password sementara" htmlFor="tambah-op-password" hint="Minimal 8 karakter." required>
          <Input id="tambah-op-password" type="password" value={isian.password} onChange={set("password")} autoComplete="new-password" required minLength={8} />
        </FormField>
        {galat && (
          <p role="alert" className="rounded-control bg-status-bahaya-bg px-3 py-2 text-[13.5px] text-status-bahaya-fg animate-[aduhai-muncul_220ms_var(--ease-out)_both]">
            {galat}
          </p>
        )}
      </form>
    </ResponsiveDialog>
  );
}
