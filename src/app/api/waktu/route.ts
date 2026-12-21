import { NextResponse } from "next/server";
import { wajibSesi, KesalahanOtorisasi } from "@/lib/auth/pengguna";
import { sekarangWIB } from "@/lib/waktu";

export const runtime = "nodejs";

// Tanggal & jam server (WIB) untuk klien. Butuh sesi valid.
export async function GET() {
  try {
    await wajibSesi();
    return NextResponse.json(sekarangWIB(), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof KesalahanOtorisasi) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Waktu server tidak dapat diambil." }, { status: 500 });
  }
}
