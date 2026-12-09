import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { perluLogin } from "@/lib/rute";
import { COOKIE_SESI_SINGKAT, opsiCookieSesi } from "./ingat-saya";

// Memperbarui token login Supabase di setiap request.
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({ request });
          const sesiSingkat = request.cookies.get(COOKIE_SESI_SINGKAT)?.value === "1";
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, opsiCookieSesi(options, sesiSingkat)),
          );
          // Header anti-cache agar sesi tidak ikut ter-cache di CDN.
          Object.entries(headers ?? {}).forEach(([key, value]) =>
            supabaseResponse.headers.set(key, value),
          );
        },
      },
    },
  );

  // Jangan taruh kode apa pun di antara createServerClient dan getClaims.
  const { data } = await supabase.auth.getClaims();

  // Cek optimistis saja (tanpa DB/role): tanpa sesi, area role diarahkan ke /masuk.
  // Pengecekan role yang sebenarnya ada di setiap page lewat requireRole.
  if (!data?.claims && perluLogin(request.nextUrl.pathname)) {
    const redirect = NextResponse.redirect(new URL("/masuk", request.url), 307);
    // Bawa cookie/header hasil refresh sesi agar tidak hilang.
    supabaseResponse.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    supabaseResponse.headers.forEach((v, k) => {
      if (k.toLowerCase() === "cache-control" || k.toLowerCase() === "expires" || k.toLowerCase() === "pragma")
        redirect.headers.set(k, v);
    });
    return redirect;
  }

  // Wajib mengembalikan supabaseResponse yang dibuat terakhir oleh setAll.
  return supabaseResponse;
}
