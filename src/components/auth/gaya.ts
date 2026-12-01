/**
 * Gaya bersama halaman Masuk & Daftar, supaya input, tombol, dan tautan konsisten.
 * Fokus = garis navy tegas 2px (border + garis dalam, teks tidak bergeser) + halo navy 3px yang tipis.
 */
export const FOKUS_NAVY =
  "focus:border-brand focus:outline-none focus:shadow-[inset_0_0_0_1px_var(--color-brand),0_0_0_3px_rgb(15_44_89/0.08)]";

export const FOKUS_DALAM_NAVY =
  "focus-within:border-brand focus-within:shadow-[inset_0_0_0_1px_var(--color-brand),0_0_0_3px_rgb(15_44_89/0.08)]";

/** Input teks 48px; 16px di HP (cegah zoom iOS), 15px di layar besar. */
export const INPUT_AUTH =
  "h-12 w-full rounded-control border border-border-control bg-card px-3.5 text-[16px] text-fg placeholder:text-fg-muted transition-[border-color,box-shadow] duration-[var(--duration-cepat)] hover:border-fg-muted md:text-[15px] disabled:cursor-not-allowed disabled:bg-subtle disabled:text-fg-muted-strong " +
  FOKUS_NAVY;

export const INPUT_GALAT = "border-status-bahaya-fg hover:border-status-bahaya-fg";

/** Tombol utama navy: terangkat halus dengan bayangan navy saat hover, mengecil saat ditekan. */
export const TOMBOL_UTAMA =
  "h-12 w-full text-[15px] font-semibold transition-[background-color,box-shadow,transform] duration-[var(--duration-sedang)] hover:-translate-y-px hover:shadow-[0_8px_20px_-8px_rgb(15_44_89/0.55)] active:translate-y-0 active:scale-[0.98]";

/** Tombol garis (sekunder): latar navy lembut + garis navy saat hover. */
export const TOMBOL_GARIS =
  "flex h-12 w-full cursor-pointer items-center justify-center gap-2.5 rounded-control border border-border-control bg-card text-[15px] font-semibold text-brand transition-[background-color,border-color,transform] duration-[var(--duration-cepat)] hover:border-brand hover:bg-brand-soft active:scale-[0.98]";

export const TAUTAN =
  "cursor-pointer font-semibold text-brand underline decoration-transparent underline-offset-4 transition-[text-decoration-color] duration-[var(--duration-cepat)] hover:decoration-brand";

export const LABEL = "mb-1.5 block text-[14px] font-semibold text-fg";
export const KETERANGAN = "mt-1.5 text-[13px] text-fg-muted";
