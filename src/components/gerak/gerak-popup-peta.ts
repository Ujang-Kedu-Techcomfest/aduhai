/**
 * Gerak popup/kartu ringkasan di atas peta, seragam di semua role (selaras dengan kelas CSS `.aduhai-popup`):
 * muncul 260 ms (fade + skala 96% + geser 6 px), hilang 160 ms (lebih cepat, kebalikannya).
 */
export const GERAK_POPUP_PETA = {
  initial: { opacity: 0, y: 6, scale: 0.96 },
  animate: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.26, ease: [0.16, 1, 0.3, 1] } },
  exit: { opacity: 0, y: 6, scale: 0.97, transition: { duration: 0.16, ease: [0.4, 0, 1, 1] } },
} as const;
