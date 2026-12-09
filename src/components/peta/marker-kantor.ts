/**
 * Penanda Kantor OPD yang sama di semua peta (OPD & petugas): ikon gedung ringkas.
 * Nama kantor tidak dipasang permanen agar peta tidak penuh label; muncul saat ikon diklik/ditekan.
 */
const IKON_GEDUNG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/><path d="M10 18h4"/></svg>';

/** Hanya satu label kantor terbuka di seluruh halaman; klik di mana pun (peta, ikon lain) menutupnya. */
let terbuka: (() => void) | null = null;
function tutupTerbuka() {
  terbuka?.();
  terbuka = null;
}
if (typeof document !== "undefined") {
  document.addEventListener("pointerdown", (e) => {
    if (!terbuka) return;
    const el = e.target as HTMLElement | null;
    if (el?.closest?.("[data-kantor]")) return; // ditangani oleh klik ikon itu sendiri
    tutupTerbuka();
  });
}

export function buatElemenKantor(namaKantor: string, varian: "utama" | "lain" = "utama", keterangan?: string): HTMLElement {
  const utama = varian === "utama";
  const wadah = document.createElement("div");
  // JANGAN set `position` di sini: MapLibre memberi .maplibregl-marker position:absolute; menimpanya membuat
  // ikon bergeser saat zoom. Label absolut tetap menempel karena marker sudah elemen berposisi.
  wadah.style.cssText = "display:flex;justify-content:center;";
  wadah.dataset.kantor = varian;

  const tombol = document.createElement("button");
  tombol.type = "button";
  tombol.title = namaKantor;
  tombol.setAttribute("aria-label", namaKantor);
  tombol.setAttribute("aria-expanded", "false");
  const uk = utama ? 30 : 24;
  tombol.style.cssText = `width:${uk}px;height:${uk}px;border-radius:${utama ? 9 : 7}px;background:${utama ? "#0F2C59" : "#64748B"};color:#fff;border:2px solid #fff;box-shadow:0 3px 10px rgba(15,44,89,${utama ? ".35" : ".22"});display:flex;align-items:center;justify-content:center;cursor:pointer;transition:transform .15s ease;`;
  tombol.innerHTML = utama ? IKON_GEDUNG : IKON_GEDUNG.replace(/width="15" height="15"/, 'width="12" height="12"');

  const label = document.createElement("span");
  label.textContent = namaKantor;
  if (keterangan) {
    const ket = document.createElement("span");
    ket.textContent = keterangan;
    ket.style.cssText = "display:block;margin-top:1px;font-weight:500;font-size:11px;color:#64748B;";
    label.append(ket);
  }
  label.style.cssText =
    `position:absolute;bottom:calc(100% + 6px);left:50%;transform:translateX(-50%) translateY(4px);padding:4px 9px;border-radius:8px;background:#fff;color:#0F172A;border:1px solid #E2E8F0;text-align:center;font:600 12px/1.3 var(--font-inter),sans-serif;white-space:nowrap;box-shadow:0 6px 16px -4px rgba(15,44,89,.25);opacity:0;pointer-events:none;transition:opacity .15s ease,transform .15s ease;z-index:2;`;

  let tampil = false;
  const atur = (v: boolean) => {
    tampil = v;
    label.style.opacity = v ? "1" : "0";
    label.style.transform = v ? "translateX(-50%) translateY(0)" : "translateX(-50%) translateY(4px)";
    tombol.style.transform = v ? "scale(1.08)" : "scale(1)";
    tombol.setAttribute("aria-expanded", String(v));
    // Label terbuka harus di atas ikon kantor/marker lain di dekatnya.
    if (v) {
      wadah.dataset.zAwal = wadah.style.zIndex;
      wadah.style.zIndex = "20";
    } else {
      wadah.style.zIndex = wadah.dataset.zAwal ?? "";
    }
  };
  tombol.addEventListener("click", (e) => {
    e.stopPropagation();
    if (tampil) {
      tutupTerbuka();
      return;
    }
    tutupTerbuka();
    atur(true);
    terbuka = () => atur(false);
  });

  wadah.append(label, tombol);
  return wadah;
}
