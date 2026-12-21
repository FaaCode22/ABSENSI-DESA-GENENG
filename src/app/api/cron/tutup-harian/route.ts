import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { buatKlienSupabaseService } from "@/lib/supabase/service";

export const runtime = "nodejs";

// Cadangan bila pg_cron tidak tersedia di proyek hosting.
// Jadwalkan POST /api/cron/tutup-harian dengan header: Authorization: Bearer <CRON_SECRET>
function sah(request: NextRequest): boolean {
  const rahasia = process.env.CRON_SECRET;
  if (!rahasia) return false;
  const header = request.headers.get("authorization") ?? "";
  const nilai = header.startsWith("Bearer ") ? header.slice(7) : "";
  const a = Buffer.from(nilai);
  const b = Buffer.from(rahasia);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  if (!sah(request)) return NextResponse.json({ error: "Tidak diizinkan." }, { status: 401 });
  try {
    const service = buatKlienSupabaseService();
    const { error } = await service.rpc("tutup_hari_ini_bila_waktunya");
    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Penutupan gagal." }, { status: 500 });
  }
}
