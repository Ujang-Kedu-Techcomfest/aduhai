import Link from "next/link";

/** Ajakan daftar/masuk untuk tamu, sebelum footer. */
export function AjakanMasuk() {
  return (
    <section className="bg-page py-16 sm:py-20">
      <div className="wadah">
        <div className="flex flex-col gap-6 rounded-large bg-brand px-6 py-10 text-fg-inverse sm:px-10 lg:flex-row lg:items-center lg:justify-between lg:px-14">
          <div className="max-w-xl">
            <h2 className="text-balance text-[24px] font-bold tracking-tight sm:text-[28px]">
              Ada kerusakan fasilitas umum di sekitarmu?
            </h2>
            <p className="mt-2 text-[15px] text-white/80">
              Daftar dengan NIK dan nomor HP untuk mengirim laporan dan memantaunya sampai selesai.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/daftar"
              className="inline-flex h-11 items-center rounded-control bg-oranye px-5 text-[15px] font-semibold text-white transition-[background-color,transform] duration-[var(--duration-cepat)] hover:bg-oranye-strong active:scale-[0.97]"
            >
              Daftar akun warga
            </Link>
            <Link
              href="/masuk"
              className="inline-flex h-11 items-center rounded-control border border-white/40 px-5 text-[15px] font-semibold text-white transition-colors duration-[var(--duration-cepat)] hover:bg-white/10"
            >
              Sudah punya akun? Masuk
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
