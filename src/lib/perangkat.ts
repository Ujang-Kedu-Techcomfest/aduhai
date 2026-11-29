/** Deteksi perangkat mobile dari header request: client hint `sec-ch-ua-mobile: ?1` atau User-Agent HP/tablet. */
export function adalahPerangkatMobile(headers: Headers): boolean {
  if (headers.get("sec-ch-ua-mobile")?.trim() === "?1") return true;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(headers.get("user-agent") ?? "");
}
