import { NextRequest, NextResponse } from "next/server";
import { wajibSesi, KesalahanOtorisasi } from "@/lib/auth/pengguna";
import { buatKlienSupabaseService } from "@/lib/supabase/service";
import { pastikanAsalSah } from "@/lib/auth/csrf";

export const runtime = "nodejs";

// GET /api/notifikasi?sebelum=...  Hanya notifikasi milik sesi.
export async function GET(request: NextRequest) {
  try {
    const pengguna = await wajibSesi();
    const service = buatKlienSupabaseService();
    const params = request.nextUrl.searchParams;
    const belumDibacaSaja = params.get("belumDibaca") === "1";
    let query = service.from("notifikasi")
      .select("id,jenis,judul,isi,tautan,dibaca_pada,dibuat_pada")
      .eq("penerima_id", pengguna.userId)
      .order("dibuat_pada", { ascending: false })
      .limit(Number(params.get("limit") ?? 20));
    if (belumDibacaSaja) query = query.is("dibaca_pada", null);
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    const { count } = await service.from("notifikasi").select("id", { count: "exact" }).eq("penerima_id", pengguna.userId).is("dibaca_pada", null);
    return NextResponse.json({ data: data ?? [], belumDibaca: count ?? 0 }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof KesalahanOtorisasi) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Notifikasi tidak dapat dimuat." }, { status: 500 });
  }
}

// POST /api/notifikasi  { aksi: "baca", id } | { aksi: "baca-semua" }
export async function POST(request: NextRequest) {
  try {
    await pastikanAsalSah(request);
    const pengguna = await wajibSesi();
    const body = await request.json().catch(() => null) as Record<string, unknown> | null;
    const service = buatKlienSupabaseService();
    const now = new Date().toISOString();
    if (body?.aksi === "baca-semua") {
      const { error } = await service.from("notifikasi").update({ dibaca_pada: now }).eq("penerima_id", pengguna.userId).is("dibaca_pada", null);
      if (error) throw new Error(error.message);
      return NextResponse.json({ ok: true });
    }
    if (body?.aksi === "baca" && typeof body.id === "string") {
      const { error } = await service.from("notifikasi").update({ dibaca_pada: now }).eq("id", body.id).eq("penerima_id", pengguna.userId);
      if (error) throw new Error(error.message);
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "Aksi tidak valid." }, { status: 400 });
  } catch (error) {
    if (error instanceof KesalahanOtorisasi) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Notifikasi tidak dapat diperbarui." }, { status: 500 });
  }
}
