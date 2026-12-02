"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Pencil, Power, UserPlus, Users } from "lucide-react";
import { aturAktifAkunAksi, aturAktifOpdAksi, tambahOperator, ubahOpdAksi } from "@/app/admin/actions";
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
  ResponsiveDialog,
  useToast,
} from "@/components/ui";
import type { AkunDinas, DetailOpd as Detail } from "@/server/dal/admin-kelola";
import { PilihKategori } from "./daftar-opd";
import { HalamanAdmin, KELAS_BARIS, KELAS_KARTU, KELAS_TOMBOL_SEKUNDER, KepalaHalaman, gayaBarisMasuk } from "./halaman-admin";

type KategoriOpsi = { kode: string; nama: string };

const WAKTU = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });

type Konfirmasi =
  | { jenis: "opd"; aktif: boolean }
  | { jenis: "akun"; akun: AkunDinas; peran: "operator" | "petugas"; aktif: boolean }
  | null;

export function DetailOpd({ opd, kategori }: { opd: Detail; kategori: KategoriOpsi[] }) {
  const router = useRouter();
  const { tampilkanToast } = useToast();
  const [memproses, mulai] = React.useTransition();
  const [editTerbuka, setEditTerbuka] = React.useState(false);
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
        sebelumJudul={
          <Link href="/admin/opd" className="group mb-2 inline-flex items-center gap-1 text-[13px] text-fg-muted transition-colors hover:text-brand">
            <ArrowLeft className="h-3.5 w-3.5 transition-transform duration-[var(--duration-cepat)] group-hover:-translate-x-0.5" strokeWidth={2} aria-hidden="true" />
            OPD & Petugas
          </Link>
        }
        judul={
          <span className="flex items-center gap-3">
            <LencanaOpd singkatan={opd.singkatan} ukuran="lg" className={cn("h-12 w-12 text-[14px]", !opd.aktif && "grayscale")} />
            {opd.nama}
          </span>
        }
        deskripsi={`${opd.singkatan} · ${opd.operator.length} akun operator · ${opd.petugas.length} petugas lapangan · ${opd.aduanAktif} aduan aktif`}
        aksi={
          <>
            <button type="button" className={KELAS_TOMBOL_SEKUNDER} onClick={() => setKonfirmasi({ jenis: "opd", aktif: !opd.aktif })}>
              <Power className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              {opd.aktif ? "Nonaktifkan OPD" : "Aktifkan OPD"}
            </button>
            <button type="button" className={KELAS_TOMBOL_SEKUNDER} onClick={() => setEditTerbuka(true)}>
              <Pencil className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              Edit Data OPD
            </button>
          </>
        }
      />

      <section className={cn(KELAS_KARTU, "p-5")}>
        <h2 className="text-[16px] font-semibold text-fg">Informasi OPD</h2>
        <dl className="mt-3 divide-y divide-border">
          <Baris label="Nama OPD">{opd.nama}</Baris>
          <Baris label="Singkatan">{opd.singkatan}</Baris>
          <Baris label="Kategori aduan ditangani">
            <span className="flex flex-wrap gap-1.5">
              {opd.kategori.length === 0 ? (
                <span className="text-fg-muted">Belum ada</span>
              ) : (
                opd.kategori.map((k) => (
                  <span key={k.kode} className="rounded-full border border-border-control px-2.5 py-0.5 text-[12.5px] font-medium text-fg">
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
        </dl>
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
            kolomTambahan={{ judul: "Terakhir masuk", isi: (a) => (a.terakhirMasuk ? WAKTU.format(new Date(a.terakhirMasuk)) : "Belum pernah") }}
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
            onAtur={(a) => setKonfirmasi({ jenis: "akun", akun: a, peran: "petugas", aktif: !a.aktif })}
          />
        )}
      </section>

      <p className="rounded-card bg-brand-soft px-4 py-3 text-[13px] text-brand">
        Operator {opd.singkatan} menerima dan menugaskan aduan; petugas lapangan mengambil foto bukti dari HP masing-masing. Admin dapat
        menonaktifkan akun bila diperlukan. Riwayat akun tetap tersimpan.
      </p>

      <DialogEditOpd key={`${editTerbuka}-${opd.nama}-${opd.singkatan}-${opd.kategori.length}`} terbuka={editTerbuka} onTutup={() => setEditTerbuka(false)} opd={opd} kategori={kategori} />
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
  onAtur,
}: {
  akun: AkunDinas[];
  kolomTambahan: { judul: string; isi: (a: AkunDinas) => React.ReactNode };
  tampilkanTugas?: boolean;
  onAtur: (a: AkunDinas) => void;
}) {
  return (
    <div className="-mx-5 mt-3 overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-[14px]">
        <thead className="border-y border-border bg-subtle/60 text-[12.5px] text-fg-muted-strong">
          <tr>
            <th scope="col" className="px-5 py-2.5 font-semibold">Nama</th>
            <th scope="col" className="px-4 py-2.5 font-semibold">Email</th>
            <th scope="col" className="px-4 py-2.5 font-semibold">{kolomTambahan.judul}</th>
            {tampilkanTugas && <th scope="col" className="px-4 py-2.5 font-semibold">Tugas aktif</th>}
            <th scope="col" className="px-4 py-2.5 font-semibold">Status</th>
            <th scope="col" className="px-5 py-2.5 font-semibold"><span className="sr-only">Aksi</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {akun.map((a, i) => (
            <tr key={a.id} className={KELAS_BARIS} style={gayaBarisMasuk(i)}>
              <td className="px-5 py-3">
                <span className="flex items-center gap-2.5">
                  <AvatarInisial nama={a.nama} />
                  <span className={cn("font-medium", a.aktif ? "text-fg" : "text-fg-muted")}>{a.nama}</span>
                </span>
              </td>
              <td className="px-4 py-3 text-fg-muted-strong">{a.email ?? "–"}</td>
              <td className="px-4 py-3 text-fg-muted-strong">{kolomTambahan.isi(a)}</td>
              {tampilkanTugas && <td className="px-4 py-3 tabular-nums">{a.tugasAktif}</td>}
              <td className="px-4 py-3">
                <Badge tone={a.aktif ? "sukses" : "netral"}>{a.aktif ? "Aktif" : "Nonaktif"}</Badge>
              </td>
              <td className="px-5 py-3 text-right">
                <button
                  type="button"
                  onClick={() => onAtur(a)}
                  className={cn(
                    "cursor-pointer rounded-control px-2 py-1 text-[13.5px] font-semibold transition-[background-color,transform] duration-[var(--duration-cepat)] active:scale-[0.96]",
                    a.aktif ? "text-status-bahaya-fg hover:bg-status-bahaya-bg" : "text-brand hover:bg-brand-soft",
                  )}
                >
                  {a.aktif ? "Nonaktifkan" : "Aktifkan"}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DialogEditOpd({ terbuka, onTutup, opd, kategori }: { terbuka: boolean; onTutup: () => void; opd: Detail; kategori: KategoriOpsi[] }) {
  const router = useRouter();
  const { tampilkanToast } = useToast();
  const [memproses, mulai] = React.useTransition();
  const [nama, setNama] = React.useState(opd.nama);
  const [singkatan, setSingkatan] = React.useState(opd.singkatan);
  const [kode, setKode] = React.useState(opd.kategori.map((k) => k.kode));
  const [galat, setGalat] = React.useState<string | null>(null);


  function simpan(e: React.FormEvent) {
    e.preventDefault();
    mulai(async () => {
      const h = await ubahOpdAksi({ opdId: opd.id, nama, singkatan: singkatan.toUpperCase(), kategoriKode: kode });
      if (!h.ok) return setGalat(h.pesan);
      tampilkanToast({ jenis: "sukses", pesan: "Data OPD disimpan." });
      onTutup();
      router.refresh();
    });
  }

  return (
    <ResponsiveDialog
      terbuka={terbuka}
      onTutup={onTutup}
      judul="Edit Data OPD"
      ukuran="lg"
      footer={
        <>
          <Button variant="sekunder" onClick={onTutup} disabled={memproses}>Batal</Button>
          <Button type="submit" form="form-edit-opd" loading={memproses}>Simpan</Button>
        </>
      }
    >
      <form id="form-edit-opd" onSubmit={simpan} className="flex flex-col gap-5">
        <div className="grid gap-4 sm:grid-cols-[1fr_160px]">
          <FormField label="Nama OPD" htmlFor="edit-nama" required>
            <Input id="edit-nama" value={nama} onChange={(e) => setNama(e.target.value)} required minLength={3} maxLength={120} />
          </FormField>
          <FormField label="Singkatan" htmlFor="edit-singkatan" required>
            <Input id="edit-singkatan" value={singkatan} onChange={(e) => setSingkatan(e.target.value)} className="uppercase" required minLength={2} maxLength={20} />
          </FormField>
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-medium text-fg">Kategori aduan ditangani</span>
          <PilihKategori kategori={kategori} terpilih={kode} onUbah={setKode} />
        </div>
        {galat && (
          <p role="alert" className="rounded-control bg-status-bahaya-bg px-3 py-2 text-[13.5px] text-status-bahaya-fg animate-[aduhai-muncul_220ms_var(--ease-out)_both]">
            {galat}
          </p>
        )}
      </form>
    </ResponsiveDialog>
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
