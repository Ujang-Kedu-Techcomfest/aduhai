export function formatKodeAduan(n: number): string {
  return `ADH-${String(n).padStart(6, "0")}`;
}

export function formatKodeLaporan(tahun: number, n: number): string {
  return `ADU-${tahun}-${String(n).padStart(4, "0")}`;
}
