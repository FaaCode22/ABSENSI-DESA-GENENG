import { NextRequest, NextResponse } from "next/server";
import { wajibAkses, KesalahanOtorisasi } from "@/lib/auth/pengguna";
import { buatKlienSupabaseService } from "@/lib/supabase/service";

export const runtime = "nodejs";
const BATAS_HALAMAN = 25;

export async function GET(request: NextRequest) {
  try {
    await wajibAkses("api:log:baca");
    const params = request.nextUrl.searchParams;
    const halaman = Math.max(1, Number(params.get("halaman") ?? "1") || 1);
    const dari = params.get("dari");
    const sampai = params.get("sampai");
    const pengguna = params.get("pengguna");
    const aksi = params.get("aksi");
    const entitas = params.get("entitas");

    const service = buatKlienSupabaseService();
    let query = service.from("log_aktivitas").select("id,waktu,user_id,username,peran,aksi,entitas,entitas_id,nilai_lama,nilai_baru,ip,user_agent", { count: "exact" });
    if (dari) query = query.gte("waktu", `${dari}T00:00:00`);
    if (sampai) query = query.lte("waktu", `${sampai}T23:59:59`);
    if (pengguna) query = query.ilike("username", `%${pengguna}%`);
    if (aksi) query = query.eq("aksi", aksi);
    if (entitas) query = query.ilike("entitas", `%${entitas}%`);
    const awal = (halaman - 1) * BATAS_HALAMAN;
    const { data, count, error } = await query.order("waktu", { ascending: false }).range(awal, awal + BATAS_HALAMAN - 1);
    if (error) throw new Error("Log aktivitas tidak dapat dimuat.");
    return NextResponse.json({ data: data ?? [], total: count ?? 0, halaman, batas: BATAS_HALAMAN });
  } catch (error) {
    if (error instanceof KesalahanOtorisasi) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: error instanceof Error ? error.message : "Log aktivitas tidak dapat dimuat." }, { status: 400 });
  }
}
