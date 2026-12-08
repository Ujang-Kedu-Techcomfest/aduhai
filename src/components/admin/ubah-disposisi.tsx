"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowRightLeft } from "lucide-react";
import { ubahDisposisi } from "@/app/admin/actions";
import { Button, InputTanggal, ResponsiveDialog, Select, Textarea, formatTanggalPendek, useToast } from "@/components/ui";

type Opd = { id: string; nama: string };

/**
 * Pindahkan aduan ke OPD lain selama OPD belum menerima tugas (status `didisposisikan`).
 * Server mengecek ulang status di transaksi, jadi bila OPD keburu menerima, admin mendapat pesan gagal.
 */
export function UbahDisposisi({
  aduanId,
  kode,
  opdSekarang,
  opdAktif,
  batasWaktuHari,
}: {
  aduanId: string;
  kode: string;
  opdSekarang: Opd;
  opdAktif: Opd[];
  batasWaktuHari: number;
}) {
  const router = useRouter();
  const { tampilkanToast } = useToast();
  const [buka, setBuka] = React.useState(false);
  const [opdId, setOpdId] = React.useState("");
  const [alasan, setAlasan] = React.useState("");
  const [sibuk, mulai] = React.useTransition();

  const hariIni = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  const targetBawaan = React.useMemo(() => {
    const t = new Date(`${hariIni}T00:00:00Z`);
    t.setUTCDate(t.getUTCDate() + batasWaktuHari);
    return t.toISOString().slice(0, 10);
  }, [hariIni, batasWaktuHari]);
  const [target, setTarget] = React.useState(targetBawaan);

  const opsi = opdAktif.filter((o) => o.id !== opdSekarang.id).map((o) => ({ value: o.id, label: o.nama }));
  const valid = !!opdId && alasan.trim().length >= 5 && !!target;

  function tutup() {
    if (sibuk) return;
    setBuka(false);
    setOpdId("");
    setAlasan("");
    setTarget(targetBawaan);
  }

  function simpan() {
    if (!valid) return;
    mulai(async () => {
      const h = await ubahDisposisi({ aduanId, opdId, targetSelesai: target, alasan: alasan.trim() });
      if (!h.ok) {
        tampilkanToast({ jenis: "gagal", pesan: h.pesan });
        return;
      }
      const nama = opdAktif.find((o) => o.id === opdId)?.nama ?? "OPD baru";
      tampilkanToast({ jenis: "sukses", pesan: `${kode} dipindahkan ke ${nama}.` });
      setBuka(false);
      setAlasan("");
      setOpdId("");
      router.refresh();
    });
  }

  return (
    <>
      <Button variant="sekunder" size="sm" onClick={() => setBuka(true)}>
        <ArrowRightLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
        Ubah disposisi
      </Button>
      <ResponsiveDialog
        terbuka={buka}
        onTutup={tutup}
        judul={`Ubah disposisi ${kode}`}
        deskripsi={`Saat ini di ${opdSekarang.nama}, belum diterima OPD. Kedua OPD mendapat notifikasi dan perubahan tercatat di riwayat aduan.`}
        ukuran="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={tutup} disabled={sibuk}>
              Batal
            </Button>
            <Button loading={sibuk} disabled={!valid} onClick={simpan}>
              Pindahkan
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <label className="block text-[13.5px] font-semibold text-fg">
            OPD tujuan baru
            <Select className="mt-1.5" value={opdId} onValueChange={setOpdId} placeholder="Pilih OPD" options={opsi} />
          </label>
          <div className="text-[13.5px] font-semibold text-fg">
            Target selesai
            <InputTanggal className="mt-1.5" value={target} onChange={setTarget} min={hariIni} aria-label="Target selesai" />
            <span className="mt-1 block text-[12.5px] font-normal text-fg-muted">
              {target ? `${formatTanggalPendek(target)} · dihitung ulang dari hari ini` : "Pilih tanggal target."}
            </span>
          </div>
          <label className="block text-[13.5px] font-semibold text-fg">
            Alasan perpindahan
            <Textarea
              className="mt-1.5 font-normal"
              value={alasan}
              maxLength={500}
              onChange={(e) => setAlasan(e.target.value)}
              placeholder="Mis. salah pilih OPD, kewenangan ada di Dinas Perhubungan…"
            />
            <span className="mt-1 block text-[12.5px] font-normal text-fg-muted">Wajib, minimal 5 karakter. Dikirim ke kedua OPD.</span>
          </label>
        </div>
      </ResponsiveDialog>
    </>
  );
}
