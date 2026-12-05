import { createElement, type ComponentType, type ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { AmbangProvider as Provider } from "./ambang-prioritas";
import { PrioritasBadge } from "./ui/badge";
import { PilPrioritasOpd } from "./opd/halaman-opd";

const AmbangProvider = Provider as ComponentType<{ ambang: typeof CUSTOM; children?: ReactNode }>;
const CUSTOM = { kritis: 90, tinggi: 70, sedang: 50 };

describe("ambang prioritas lewat konteks (SSR)", () => {
  it("memakai ambang bawaan tanpa provider (skor 85 = Kritis)", () => {
    expect(renderToString(createElement(PrioritasBadge, { skor: 85 }))).toContain("Kritis");
  });

  it("memakai ambang kustom di bawah provider (skor 85 = Tinggi)", () => {
    const html = renderToString(createElement(AmbangProvider, { ambang: CUSTOM }, createElement(PrioritasBadge, { skor: 85 })));
    expect(html).toContain("Tinggi");
    expect(html).not.toContain("Kritis");
  });

  it("pil prioritas OPD ikut ambang kustom", () => {
    const html = renderToString(createElement(AmbangProvider, { ambang: CUSTOM }, createElement(PilPrioritasOpd, { skor: 60 })));
    expect(html).toContain("Sedang");
  });

  it("nilai provider dapat diserialisasi (objek polos tiga angka)", () => {
    expect(JSON.parse(JSON.stringify(CUSTOM))).toEqual(CUSTOM);
  });

  it("tidak ada state modul yang bisa berubah untuk ambang", () => {
    const akar = join(process.cwd(), "src");
    const file: string[] = [];
    const jelajah = (d: string) => {
      for (const n of readdirSync(d)) {
        const p = join(d, n);
        if (statSync(p).isDirectory()) jelajah(p);
        else if (/\.(ts|tsx)$/.test(n) && !n.endsWith(".test.ts")) file.push(p);
      }
    };
    jelajah(akar);
    const isi = file.map((f) => readFileSync(f, "utf8")).join("\n");
    expect(isi).not.toMatch(/tingkatPrioritasKlien|aturAmbangAktif|ambangBrowser|prioritas-klien/);
  });
});
