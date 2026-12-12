import { NextResponse, type NextRequest } from "next/server";
import { perbaruiSesiMiddleware } from "@/lib/supabase/middleware";

const RUTE_PUBLIK = ["/login", "/api/auth/login", "/api/auth/lupa-password"];

export async function middleware(request: NextRequest) {
  const { response, user } = await perbaruiSesiMiddleware(request);
  const pathname = request.nextUrl.pathname;
  const publik = RUTE_PUBLIK.some((rute) => pathname === rute || pathname.startsWith(`${rute}/`));

  if (!user && !publik) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Sesi tidak valid atau sudah berakhir." }, { status: 401 });
    }
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = pathname !== "/" ? `?next=${encodeURIComponent(pathname)}` : "";
    return NextResponse.redirect(url);
  }

  if (user && pathname === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  runtime: "nodejs",
  matcher: ["/((?!_next/static|_next/image|favicon.ico|images/|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)"],
};
