import type { StatusAduan } from "@/domain/status";
import { IKON_STATUS } from "@/components/ui/ikon-status";
import { cn } from "@/lib/cn";
import { LABEL_URGENSI, URUTAN_URGENSI, WARNA_URGENSI } from "@/lib/peta-urgensi";

/** Legenda titik peta yang sama di semua peran: warna urgensi + cincin belum terverifikasi + klaster. */
export function LegendaUrgensi({ className, ringkas = false }: { className?: string; ringkas?: boolean }) {
  return (
    <ul className={cn("flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12.5px] text-fg-muted-strong", className)}>
      {!ringkas && <li className="font-semibold text-fg">Urgensi:</li>}
      {URUTAN_URGENSI.map((t) => (
        <li key={t} className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full ring-2 ring-white" style={{ backgroundColor: WARNA_URGENSI[t] }} aria-hidden="true" />
          {LABEL_URGENSI[t]}
        </li>
      ))}
      <li className="inline-flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-full border-2 bg-white" style={{ borderColor: WARNA_URGENSI.rendah }} aria-hidden="true" />
        Belum terverifikasi
      </li>
      <li className="inline-flex items-center gap-1.5">
        <span
          className="grid h-4 w-4 place-items-center rounded-full text-[8.5px] font-bold text-white"
          style={{ backgroundColor: WARNA_URGENSI.kritis }}
          aria-hidden="true"
        >
          3
        </span>
        Kumpulan (warna = urgensi tertinggi)
      </li>
      {!ringkas && <li className="text-fg-muted">Perbesar peta untuk ikon status (penjelasan di tombol ?).</li>}
    </ul>
  );
}

const LEGENDA_IKON_STATUS: [StatusAduan, string][] = [
  ["menunggu_verifikasi", "Belum terverifikasi"],
  ["didisposisikan", "Didisposisikan ke dinas"],
  ["dikerjakan", "Dalam pengerjaan"],
  ["menunggu_cek_bukti", "Bukti sedang dicek"],
  ["perlu_tinjau_bukti", "Bukti ditinjau admin"],
  ["foto_ulang", "Perlu foto ulang"],
  ["dibuka_kembali", "Dibuka kembali"],
];

const JUDUL = "pb-0.5 pt-1.5 text-[10.5px] font-semibold uppercase tracking-wide text-fg-muted first:pt-0";

/** Isi legenda di panel "?" peta (elemen `<li>`), sama untuk semua peran. */
export function LegendaPetaPopover() {
  return (
    <>
      <li className={JUDUL}>Urgensi aduan</li>
      {URUTAN_URGENSI.map((t) => (
        <li key={t} className="flex items-center gap-2 py-0.5">
          <span className="h-2.5 w-2.5 rounded-full ring-2 ring-white" style={{ background: WARNA_URGENSI[t] }} aria-hidden="true" />
          {LABEL_URGENSI[t]}
        </li>
      ))}
      <li className="flex items-center gap-2 py-0.5">
        <span className="h-2.5 w-2.5 rounded-full border-2 bg-white" style={{ borderColor: WARNA_URGENSI.rendah }} aria-hidden="true" />
        Belum terverifikasi
      </li>
      <li className={JUDUL}>Ikon status (saat diperbesar)</li>
      {LEGENDA_IKON_STATUS.map(([st, label]) => {
        const Ikon = IKON_STATUS[st];
        return (
          <li key={st} className="flex items-center gap-2 py-0.5">
            <span className="grid h-4 w-4 place-items-center rounded-full" style={{ background: WARNA_URGENSI.rendah }} aria-hidden="true">
              <Ikon className="h-2.5 w-2.5 text-white" strokeWidth={2.8} />
            </span>
            {label}
          </li>
        );
      })}
      <li className={JUDUL}>Kumpulan aduan</li>
      <li className="flex items-center gap-2 py-0.5">
        <span className="grid h-4 w-4 place-items-center rounded-full text-[8.5px] font-bold text-white" style={{ background: WARNA_URGENSI.kritis }} aria-hidden="true">
          3
        </span>
        Warna = urgensi tertinggi, angka = jumlah laporan
      </li>
      <li className="py-0.5 text-fg-muted">Aduan selesai disembunyikan; tampilkan lewat filter status.</li>
    </>
  );
}
