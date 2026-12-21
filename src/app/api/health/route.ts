import { NextResponse } from "next/server";
import { buatKlienSupabaseService } from "@/lib/supabase/service";

export const runtime = "nodejs";

// Pemantauan uptime: tanpa autentikasi dan tanpa data sensitif.
export async function GET() {
  try {
    const { error } = await buatKlienSupabaseService().from("pengaturan").select("id", { count: "exact", head: true });
    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true, waktu: new Date().toISOString() }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
