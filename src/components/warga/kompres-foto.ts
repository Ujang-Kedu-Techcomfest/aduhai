"use client";

const BATAS_LANGSUNG_BYTE = 1_800_000;
const SISI_MAKS_PX = 1600;

function gambarKeBlobJpeg(
  sumber: CanvasImageSource,
  lebarAsli: number,
  tinggiAsli: number,
  kualitas = 0.86,
): Promise<Blob> {
  const skala = Math.min(1, SISI_MAKS_PX / Math.max(lebarAsli, tinggiAsli, 1));
  const w = Math.max(1, Math.round(lebarAsli * skala));
  const h = Math.max(1, Math.round(tinggiAsli * skala));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return Promise.reject(new Error("Kanvas browser tidak tersedia."));
  }
  ctx.drawImage(sumber, 0, 0, w, h);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Gagal mengonversi gambar ke JPEG."));
      },
      "image/jpeg",
      kualitas,
    );
  });
}

/**
 * Mengambil tangkapan frame dari elemen `<video>` sebagai `File` JPEG valid (< 2 MB).
 */
export async function tangkapKameraSebagaiFile(
  video: HTMLVideoElement,
  namaDasar = "foto-kamera.jpg",
): Promise<File> {
  const w = video.videoWidth || 1280;
  const h = video.videoHeight || 720;
  const blob = await gambarKeBlobJpeg(video, w, h, 0.86);
  return new File([blob], namaDasar, { type: "image/jpeg" });
}

/**
 * Menormalkan berkas unggahan warga ke JPEG/WebP berukuran aman (< 2 MB) agar selalu lolos `validasiFoto`.
 */
export async function siapkanFileFoto(file: File): Promise<File> {
  const tipe = file.type.toLowerCase();
  if (
    (tipe === "image/jpeg" || tipe === "image/webp") &&
    file.size > 0 &&
    file.size <= BATAS_LANGSUNG_BYTE
  ) {
    return file;
  }

  const objekUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Berkas gambar tidak dapat dibaca."));
      el.src = objekUrl;
    });

    let blob = await gambarKeBlobJpeg(img, img.naturalWidth, img.naturalHeight, 0.85);
    if (blob.size > BATAS_LANGSUNG_BYTE) {
      blob = await gambarKeBlobJpeg(img, img.naturalWidth, img.naturalHeight, 0.7);
    }
    const namaBaru = file.name.replace(/\.[^.]+$/, "") || "foto-laporan";
    return new File([blob], `${namaBaru}.jpg`, { type: "image/jpeg" });
  } finally {
    URL.revokeObjectURL(objekUrl);
  }
}
