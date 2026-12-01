import * as React from "react";
import { EmptyState } from "./empty-state";

export interface DataListProps<T> {
  data: T[];
  kunci: (item: T) => string;
  renderTabel: () => React.ReactNode;
  renderKartu: (item: T, indeks: number) => React.ReactNode;
  kosongJudul?: string;
  kosongDeskripsi?: string;
  kosongAksi?: React.ReactNode;
}

/**
 * Pola daftar responsif (RESPONSIF.md #2):
 * - >= md: tabel di dalam wadah overflow-x-auto
 * - < md: daftar kartu (kode, status, prioritas, lokasi, aksi)
 */
export function DataList<T>({
  data,
  kunci,
  renderTabel,
  renderKartu,
  kosongJudul = "Belum ada data",
  kosongDeskripsi,
  kosongAksi,
}: DataListProps<T>) {
  if (data.length === 0) {
    return (
      <EmptyState
        judul={kosongJudul}
        deskripsi={kosongDeskripsi}
        aksi={kosongAksi}
      />
    );
  }

  return (
    <>
      <div className="hidden md:block">{renderTabel()}</div>
      <div className="space-y-3 md:hidden">
        {data.map((item, idx) => (
          <React.Fragment key={kunci(item)}>
            {renderKartu(item, idx)}
          </React.Fragment>
        ))}
      </div>
    </>
  );
}
