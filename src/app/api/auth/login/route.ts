import { NextRequest, NextResponse } from "next/server";
import { buatTokenSesi, COOKIE_SESSION, kredensialAdminValid } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as { username?: unknown; password?: unknown };
    if (typeof body.username !== "string" || typeof body.password !== "string") {
      return NextResponse.json({ error: "Nama pengguna dan kata sandi wajib diisi." }, { status: 400 });
    }
    if (!kredensialAdminValid(body.username, body.password)) {
      return NextResponse.json({ error: "Nama pengguna atau kata sandi salah." }, { status: 401 });
    }
    const response = NextResponse.json({ ok: true });
    response.cookies.set(COOKIE_SESSION, buatTokenSesi(), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 12,
    });
    return response;
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Login tidak dapat diproses." }, { status: 500 });
  }
}
