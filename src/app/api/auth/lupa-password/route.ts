import { NextRequest, NextResponse } from "next/server";
import { buatKlienSupabaseService } from "@/lib/supabase/service";
import { pastikanAsalSah } from "@/lib/auth/csrf";

export const runtime = "nodejs";

const PESAN_UMUM = "Jika akun memiliki email terdaftar, tautan reset akan dikirim. Hubungi administrator bila tidak menerimanya.";

export async function POST(request: NextRequest) {
  try { await pastikanAsalSah(request); } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Asal permintaan tidak valid." }, { status: 403 });
  }
  const body = await request.json().catch(() => null) as { username?: unknown } | null;
  const username = typeof body?.username === "string" ? body.username.trim().toLowerCase() : "";
  if (!username) return NextResponse.json({ error: "Nama pengguna wajib diisi." }, { status: 400 });

  const service = buatKlienSupabaseService();
  const { data: profil } = await service.from("profil").select("id").eq("username", username).maybeSingle();
  if (profil) {
    const { data } = await service.auth.admin.getUserById(profil.id);
    // Hanya akun dengan email asli (bukan email internal) yang bisa reset via email.
    if (data.user?.email && !data.user.email.endsWith("@geneng.internal") && process.env.SUPABASE_SMTP_AKTIF === "1") {
      await service.auth.resetPasswordForEmail(data.user.email);
    }
  }
  // Respons selalu sama agar tidak membocorkan keberadaan username.
  return NextResponse.json({ ok: true, pesan: PESAN_UMUM });
}
