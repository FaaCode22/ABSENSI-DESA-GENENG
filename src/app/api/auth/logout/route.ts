import { NextResponse } from "next/server";
import { buatKlienSupabaseServer } from "@/lib/supabase/server";
import { ambilPengguna } from "@/lib/auth/pengguna";
import { catatAktivitas } from "@/lib/log/aktivitas";

export const runtime = "nodejs";

export async function POST() {
  const pengguna = await ambilPengguna();
  const supabase = await buatKlienSupabaseServer();
  if (pengguna) {
    // Cabut sesi ini di server, lalu hapus cookie.
    await supabase.auth.signOut({ scope: "local" });
    await catatAktivitas({ aksi: "LOGOUT", entitas: "auth", entitasId: pengguna.username }, pengguna);
  } else {
    await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
  }
  return NextResponse.json({ ok: true });
}
