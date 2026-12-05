"use client";

import * as React from "react";
import { AMBANG_BAWAAN, tingkatPrioritas, type AmbangTingkat, type TingkatPrioritas } from "@/domain/prioritas";

const AmbangContext = React.createContext<AmbangTingkat>(AMBANG_BAWAAN);

/** Ambang dibaca di server (layout akar) dan diteruskan lewat props sehingga SSR dan hidrasi memakai nilai yang sama. */
export function AmbangProvider({ ambang, children }: { ambang: AmbangTingkat; children: React.ReactNode }) {
  return <AmbangContext.Provider value={ambang}>{children}</AmbangContext.Provider>;
}

export function useAmbangPrioritas(): AmbangTingkat {
  return React.useContext(AmbangContext);
}

/** Fungsi skor -> tingkat dengan ambang dari konteks. */
export function useTingkatPrioritas(): (skor: number) => TingkatPrioritas {
  const ambang = useAmbangPrioritas();
  return React.useCallback((skor: number) => tingkatPrioritas(skor, ambang), [ambang]);
}
