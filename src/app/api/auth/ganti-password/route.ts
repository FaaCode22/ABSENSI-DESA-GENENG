import { NextRequest, NextResponse } from "next/server";
import { wajibSesi } from "@/lib/auth/pengguna";
import { buatKlienSupabaseServer } from "@/lib/supabase/server";
import { buatKlienSupabaseService } from "@/lib/supabase/service";
import { catatAktivitas } from "@/lib/log/aktivitas";
import { pastikanAsalSah } from "@/lib/auth/csrf";

export const runtime = "nodejs";
const PANJANG_MINIMAL = 10;

export async function POST(request: NextRequest) {
  try { await pastikanAsalSah(request); } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Asal permintaan tidak valid." }, { status: 403 });
  }
  const pengguna = await wajibSesi();
  const body = await request.json().catch(() => null) as { kataSandiLama?: unknown; kataSandiBaru?: unknown } | null;
  const lama = typeof body?.kataSandiLama === "string" ? body.kataSandiLama : "";
  const baru = typeof body?.kataSandiBaru === "string" ? body.kataSandiBaru : "";
  if (!lama || !baru) return NextResponse.json({ error: "Kata sandi lama dan baru wajib diisi." }, { status: 400 });
  if (baru.length < PANJANG_MINIMAL) return NextResponse.json({ error: `Kata sandi baru minimal ${PANJANG_MINIMAL} karakter.` }, { status: 400 });
  if (baru === lama) return NextResponse.json({ error: "Kata sandi baru tidak boleh sama dengan kata sandi lama." }, { status: 400 });

  const supabase = await buatKlienSupabaseServer();
  // Verifikasi password lama lewat sign-in dengan kredensial saat ini.
  const service = buatKlienSupabaseService();
  const emailRes = await service.auth.admin.getUserById(pengguna.userId);
  const email = emailRes.data.user?.email;
  if (!email) return NextResponse.json({ error: "Akun tidak memiliki email terdaftar." }, { status: 500 });
  const verif = await supabase.auth.signInWithPassword({ email, password: lama });
  if (verif.error) {
    return NextResponse.json({ error: "Kata sandi lama tidak benar." }, { status: 400 });
  }
  // Cabut sesi lain (selain sesi sekarang), lalu set password baru.
  await supabase.auth.signOut({ scope: "others" });
  const upd = await service.auth.admin.updateUserById(pengguna.userId, { password: baru });
  if (upd.error) return NextResponse.json({ error: "Kata sandi baru tidak dapat disimpan." }, { status: 400 });
  await service.from("profil").update({ wajib_ganti_password: false }).eq("id", pengguna.userId);
  await catatAktivitas({ aksi: "PASSWORD_DIGANTI", entitas: "auth", entitasId: pengguna.username }, pengguna);
  // Cabut sesi sekarang juga, agar pengguna login ulang dengan password baru.
  const sb2 = await buatKlienSupabaseServer();
  await sb2.auth.signOut({ scope: "local" });
  return NextResponse.json({ ok: true });
}
