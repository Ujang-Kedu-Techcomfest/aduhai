/** Latar netral halaman Masuk & Daftar: abu sangat muda dengan kisi peta samar yang memudar ke tepi. Dekoratif. */
export function LatarGradasiAuth() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[#F6F8FB]">
      <div className="absolute inset-0 [background-image:linear-gradient(rgb(15_44_89/0.06)_1px,transparent_1px),linear-gradient(90deg,rgb(15_44_89/0.06)_1px,transparent_1px)] [background-size:32px_32px] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_45%,black,transparent)]" />
      <div className="absolute inset-0 [background-image:radial-gradient(rgb(15_44_89/0.14)_1px,transparent_1.5px)] [background-size:32px_32px] [background-position:-0.5px_-0.5px] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_45%,black,transparent)]" />
    </div>
  );
}
