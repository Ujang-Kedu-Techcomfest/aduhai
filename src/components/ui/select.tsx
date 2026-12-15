"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, ChevronDown, Search } from "lucide-react";
import { cn } from "@/lib/cn";

export type OpsiSelect = {
  value: string;
  label: string;
  disabled?: boolean;
};

export interface SelectProps {
  id?: string;
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (e: { target: { value: string; name?: string } }) => void;
  onValueChange?: (value: string) => void;
  options?: OpsiSelect[];
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  hasError?: boolean;
  className?: string;
  children?: React.ReactNode;
  "aria-describedby"?: string;
  /** Nama aksesibel bila tidak ada <label htmlFor>. */
  "aria-label"?: string;
  /** Ikon kecil di kiri label tombol (mis. kalender untuk pilihan periode). */
  ikon?: React.ReactNode;
  /** Tampilkan kolom cari di atas daftar (untuk daftar panjang, mis. kecamatan). */
  cari?: boolean;
}

function ekstrakOpsiDariChildren(children: React.ReactNode): OpsiSelect[] {
  const hasil: OpsiSelect[] = [];
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    if (child.type === "option") {
      const props = child.props as React.OptionHTMLAttributes<HTMLOptionElement>;
      const val = String(props.value ?? "");
      const label =
        typeof props.children === "string"
          ? props.children
          : React.Children.toArray(props.children).join("");
      hasil.push({
        value: val,
        label,
        disabled: Boolean(props.disabled),
      });
    }
  });
  return hasil;
}

/**
 * Dropdown kustom yang rapi dan aksesibel (menggantikan popup OS bawaan <select>).
 * Mendukung prop `options` maupun `<option>` children serta form Server Action.
 */
export function Select({
  id,
  name,
  value: controlledValue,
  defaultValue = "",
  onChange,
  onValueChange,
  options,
  placeholder = "Pilih…",
  ikon,
  disabled = false,
  required = false,
  hasError = false,
  className,
  children,
  "aria-describedby": ariaDescribedBy,
  "aria-label": ariaLabel,
  cari = false,
}: SelectProps) {
  const daftarOpsi = React.useMemo(
    () => options ?? ekstrakOpsiDariChildren(children),
    [options, children],
  );

  const [internalValue, setInternalValue] = React.useState(defaultValue);
  const isControlled = controlledValue !== undefined;
  const nilaiAktif = isControlled ? controlledValue : internalValue;

  const [terbuka, setTerbuka] = React.useState(false);
  const [indeksFokus, setIndeksFokus] = React.useState<number>(-1);
  const [kueri, setKueri] = React.useState("");

  const wadahRef = React.useRef<HTMLDivElement>(null);
  const tombolRef = React.useRef<HTMLButtonElement>(null);
  const listboxId = React.useId();
  const kurangiGerak = useReducedMotion();

  const opsiTerpilih = daftarOpsi.find((o) => o.value === nilaiAktif);
  // Opsi bernilai "" (mis. "OPD: Semua") menjadi teks tetap filter, jadi filter tidak pernah tampil "Pilih…".
  const placeholderEfektif = daftarOpsi.find((o) => o.value === "")?.label ?? placeholder;
  const opsiSemua = daftarOpsi.filter((o) => !(o.value === "" && o.disabled));
  const kueriBersih = kueri.trim().toLowerCase();
  const opsiTampil = kueriBersih
    ? opsiSemua.filter((o) => o.label.toLowerCase().includes(kueriBersih))
    : opsiSemua;

  function tutup() {
    setTerbuka(false);
    setKueri("");
  }

  React.useEffect(() => {
    if (!terbuka) return;
    function handleKlikLuar(e: MouseEvent) {
      if (wadahRef.current && !wadahRef.current.contains(e.target as Node)) {
        tutup();
      }
    }
    document.addEventListener("mousedown", handleKlikLuar);
    return () => document.removeEventListener("mousedown", handleKlikLuar);
  }, [terbuka]);

  function pilih(opsi: OpsiSelect) {
    if (opsi.disabled) return;
    if (!isControlled) {
      setInternalValue(opsi.value);
    }
    onValueChange?.(opsi.value);
    onChange?.({ target: { value: opsi.value, name } });
    // Beri tahu form induk (mis. pencarian otomatis) bahwa nilai berubah; input tersembunyi diperbarui setelah render.
    if (opsi.value !== nilaiAktif) wadahRef.current?.dispatchEvent(new CustomEvent("aduhai-pilih", { bubbles: true }));
    tutup();
    if (cari) tombolRef.current?.focus();
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLElement>) {
    if (disabled) return;
    const dariKolomCari = e.currentTarget instanceof HTMLInputElement;
    if (e.key === "Tab") {
      tutup();
      return;
    }
    if (e.key === "Escape") {
      tutup();
      if (dariKolomCari) tombolRef.current?.focus();
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!terbuka) {
        setTerbuka(true);
        const awal = opsiTampil.findIndex((o) => o.value === nilaiAktif);
        setIndeksFokus(awal >= 0 ? awal : 0);
        return;
      }
      const delta = e.key === "ArrowDown" ? 1 : -1;
      setIndeksFokus((prev) => {
        const next = prev + delta;
        if (next < 0) return opsiTampil.length - 1;
        if (next >= opsiTampil.length) return 0;
        return next;
      });
      return;
    }
    if (e.key === "Enter" || (e.key === " " && !dariKolomCari)) {
      if (terbuka && indeksFokus >= 0 && opsiTampil[indeksFokus]) {
        e.preventDefault();
        pilih(opsiTampil[indeksFokus]);
      }
    }
  }

  return (
    <div ref={wadahRef} className={cn("relative w-full", className)}>
      {name && (
        // Bukan type="hidden": input hidden dilewati validasi `required` browser.
        <input
          tabIndex={-1}
          aria-hidden="true"
          name={name}
          value={nilaiAktif}
          required={required}
          onChange={() => {}}
          onFocus={() => tombolRef.current?.focus()}
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px opacity-0"
        />
      )}

      <button
        ref={tombolRef}
        id={id}
        type="button"
        role="combobox"
        aria-expanded={terbuka}
        aria-controls={listboxId}
        aria-haspopup="listbox"
        aria-invalid={hasError || undefined}
        aria-describedby={ariaDescribedBy}
        aria-label={ariaLabel}
        aria-activedescendant={
          terbuka && indeksFokus >= 0 ? `${listboxId}-${indeksFokus}` : undefined
        }
        disabled={disabled}
        onBlur={(e) => {
          if (!wadahRef.current?.contains(e.relatedTarget as Node)) tutup();
        }}
        onClick={() => {
          if (disabled) return;
          if (terbuka) return tutup();
          setTerbuka(true);
          const idx = opsiTampil.findIndex((o) => o.value === nilaiAktif);
          setIndeksFokus(idx >= 0 ? idx : 0);
        }}
        onKeyDown={handleKeyDown}
        className={cn(
          "flex h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-control bg-card px-3 text-left text-[16px] transition-colors md:h-10 md:text-[14px]",
          "disabled:cursor-not-allowed disabled:bg-subtle disabled:opacity-60",
          hasError
            ? "border-[1.5px] border-status-bahaya-fg"
            : terbuka
              ? "border-[1.5px] border-brand"
              : "border border-border hover:border-border-control",
        )}
      >
        {ikon && <span className="flex shrink-0 text-fg-muted">{ikon}</span>}
        <span
          className={cn(
            "flex-1 truncate text-left",
            opsiTerpilih && opsiTerpilih.value !== ""
              ? "text-fg"
              : "text-fg-muted-strong",
          )}
        >
          {opsiTerpilih && opsiTerpilih.value !== ""
            ? opsiTerpilih.label
            : placeholderEfektif}
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-fg-muted transition-transform duration-150",
            terbuka && "rotate-180 text-brand",
          )}
          strokeWidth={2}
          aria-hidden="true"
        />
      </button>

      <AnimatePresence>
        {terbuka && (
          <motion.div
            initial={kurangiGerak ? { opacity: 1 } : { opacity: 0, scale: 0.96, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={kurangiGerak ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: -4 }}
            transition={{ duration: kurangiGerak ? 0 : 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="absolute left-0 z-50 mt-1.5 w-max min-w-full max-w-[320px] origin-top overflow-hidden rounded-control border border-border bg-card shadow-card"
          >
            {cari && (
              <div className="border-b border-border p-1.5">
                <div className="flex items-center gap-2 rounded-[6px] bg-subtle px-2.5">
                  <Search className="h-4 w-4 shrink-0 text-fg-muted" strokeWidth={2} aria-hidden="true" />
                  <input
                    autoFocus
                    value={kueri}
                    onChange={(e) => {
                      setKueri(e.target.value);
                      setIndeksFokus(0);
                    }}
                    onKeyDown={handleKeyDown}
                    onBlur={(e) => {
                      if (!wadahRef.current?.contains(e.relatedTarget as Node)) tutup();
                    }}
                    placeholder="Cari…"
                    aria-label="Cari pilihan"
                    aria-controls={listboxId}
                    aria-activedescendant={indeksFokus >= 0 ? `${listboxId}-${indeksFokus}` : undefined}
                    className="h-9 min-w-0 flex-1 bg-transparent text-[16px] text-fg placeholder:text-fg-muted focus:outline-none md:text-[14px]"
                  />
                </div>
              </div>
            )}
            <ul id={listboxId} role="listbox" className="max-h-60 overflow-auto p-1">
            {opsiTampil.length === 0 && (
              <li role="presentation" className="px-3 py-2.5 text-[14px] text-fg-muted">
                Tidak ditemukan
              </li>
            )}
            {opsiTampil.map((opsi, idx) => {
              const terpilih = opsi.value === nilaiAktif;
              const disorot = idx === indeksFokus;
              return (
                <li
                  key={opsi.value}
                  id={`${listboxId}-${idx}`}
                  role="option"
                  aria-selected={terpilih}
                  aria-disabled={opsi.disabled || undefined}
                  onMouseEnter={() => setIndeksFokus(idx)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pilih(opsi)}
                  className={cn(
                    "flex cursor-pointer items-center justify-between gap-2 rounded-[6px] px-3 py-2.5 text-[14px] transition-colors md:py-2",
                    opsi.disabled &&
                      "cursor-not-allowed text-fg-muted opacity-50",
                    terpilih
                      ? "bg-selection-bg font-medium text-brand"
                      : disorot
                        ? "bg-subtle text-fg"
                        : "text-fg hover:bg-subtle",
                  )}
                >
                  <span className="truncate">{opsi.label}</span>
                  {terpilih && (
                    <Check
                      className="h-4 w-4 shrink-0 text-brand"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  )}
                </li>
              );
            })}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
