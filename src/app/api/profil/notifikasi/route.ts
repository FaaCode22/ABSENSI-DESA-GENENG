import { NextRequest, NextResponse } from "next/server";
import { wajibSesi, KesalahanOtorisasi } from "@/lib/auth/pengguna";
import { buatKlienSupabaseService } from "@/lib/supabase/service";
import { pastikanAsalSah } from "@/lib/auth/csrf";

export const runtime = "nodejs";

// GET: preferensi notifikasi milik sesi sendiri.
export async function GET() {
  try {
    const pengguna = await wajibSesi();
    const { data } = await buatKlienSupabaseService().from("profil")
      .select("email_notifikasi,no_whatsapp,notif_eksternal_pengingat,notif_eksternal_pengajuan,terima_ringkasan")
      .eq("id", pengguna.userId).maybeSingle();
    return NextResponse.json({ data });
  } catch (error) {
    if (error instanceof KesalahanOtorisasi) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Preferensi tidak dapat dimuat." }, { status: 500 });
  }
}

// PATCH: pengguna hanya boleh mengubah miliknya sendiri.
export async function PATCH(request: NextRequest) {
  try {
    await pastikanAsalSah(request);
    const pengguna = await wajibSesi();
    const body = await request.json().catch(() => null) as Record<string, unknown> | null;
    if (!body) throw new Error("Permintaan tidak valid.");
    const email = typeof body.emailNotifikasi === "string" && body.emailNotifikasi.trim() ? body.emailNotifikasi.trim() : null;
    const wa = typeof body.noWhatsapp === "string" && body.noWhatsapp.trim() ? body.noWhatsapp.trim() : null;
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Format email tidak valid.");
    if (wa && !/^\+[1-9][0-9]{7,14}$/.test(wa)) throw new Error("Nomor WhatsApp harus format internasional, contoh +6281234567890.");
    const { error } = await buatKlienSupabaseService().from("profil").update({
      email_notifikasi: email,
      no_whatsapp: wa,
      notif_eksternal_pengingat: Boolean(body.notifEksternalPengingat),
      notif_eksternal_pengajuan: Boolean(body.notifEksternalPengajuan),
      terima_ringkasan: Boolean(body.terimaRingkasan),
    }).eq("id", pengguna.userId);
    if (error) throw new Error(error.message);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof KesalahanOtorisasi) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: error instanceof Error ? error.message : "Preferensi tidak dapat disimpan." }, { status: 422 });
  }
}
