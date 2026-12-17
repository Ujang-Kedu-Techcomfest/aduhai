import { NextResponse, type NextRequest } from "next/server";
import { hostIzinDariEnv, originSah } from "@/domain/oauth";
import { createClient } from "@/lib/supabase/server";
import { prosesCallbackGoogle } from "@/server/auth-google";
import { bacaProfil } from "@/server/dal/profil";

/** Callback OAuth Google: tukar kode jadi sesi, lalu arahkan sesuai profil. */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const path = await prosesCallbackGoogle(request.nextUrl.searchParams.get("code"), {
    async tukarKode(code) {
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      return error ? null : (data.user?.id ?? null);
    },
    bacaProfil,
    async keluar() {
      // Lokal saja: jangan cabut sesi akun ini di perangkat lain (mis. sesi kantor akun dinas).
      await supabase.auth.signOut({ scope: "local" });
    },
  });

  let origin: string;
  try {
    origin = originSah({
      host: request.headers.get("host"),
      forwardedHost: request.headers.get("x-forwarded-host"),
      forwardedProto: request.headers.get("x-forwarded-proto"),
      siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
      hostIzin: hostIzinDariEnv(),
    });
  } catch {
    // Host tidak sah dan NEXT_PUBLIC_SITE_URL kosong: pakai origin permintaan daripada error 500.
    origin = request.nextUrl.origin;
  }
  return NextResponse.redirect(new URL(path, origin));
}
