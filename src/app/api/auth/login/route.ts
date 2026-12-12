import { NextRequest, NextResponse } from "next/server";
import { buatKlienSupabaseServer } from "@/lib/supabase/server";
import { buatKlienSupabaseService } from "@/lib/supabase/service";
import { catatAktivitas, ipPemanggil } from "@/lib/log/aktivitas";
import { catatGagalLogin, emailUntukUsername, pesanTerkunci, resetPercobaanLogin, statusKunciLogin } from "@/lib/auth/percobaan-login";
import { pastikanAsalSah } from "@/lib/auth/csrf";
import type { Peran } from "@/lib/auth/matriks";

export const runtime = "nodejs";

const PESAN_GENERIK = "Nama pengguna atau kata sandi salah.";

export async function POST(request: NextRequest) {
  try {
    await pastikanAsalSah(request);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Asal permintaan tidak valid." }, { status: 403 });
  }

  const body = await request.json().catch(() => null) as { username?: unknown; password?: unknown } | null;
  const username = typeof body?.username === "string" ? body.username.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!username || !password) {
    return NextResponse.json({ error: "Nama pengguna dan kata sandi wajib diisi." }, { status: 400 });
  }

  const ip = await ipPemanggil();
  const kunci = await statusKunciLogin(username, ip);
  if (kunci.terkunci) {
    await catatAktivitas({ aksi: "LOGIN_GAGAL", entitas: "auth", entitasId: username, nilaiBaru: { alasan: "terkunci" } });
    return NextResponse.json({ error: pesanTerkunci(kunci.sisaDetik) }, { status: 429 });
  }

  const email = await emailUntukUsername(username);
  const supabase = await buatKlienSupabaseServer();

  // Selalu jalankan percobaan sign-in dengan email yang ada atau email internal,
  // supaya waktu respons tidak membocorkan apakah username terdaftar.
  const { data, error } = await supabase.auth.signInWithPassword({ email: email ?? `${username}@geneng.internal`, password });

  const service = buatKlienSupabaseService();
  const profil = data.user
    ? (await service.from("profil").select("id,username,nama,peran,aktif,wajib_ganti_password").eq("id", data.user.id).maybeSingle()).data
    : null;

  if (error || !data.user || !profil || !profil.aktif) {
    const hasil = await catatGagalLogin(username, ip);
    await catatAktivitas({ aksi: "LOGIN_GAGAL", entitas: "auth", entitasId: username, nilaiBaru: { jumlahGagal: hasil.jumlahGagal } });
    if (hasil.terkunci) return NextResponse.json({ error: pesanTerkunci(hasil.sisaDetik) }, { status: 429 });
    return NextResponse.json({ error: PESAN_GENERIK }, { status: 401 });
  }

  await resetPercobaanLogin(username, ip);
  await catatAktivitas({ aksi: "LOGIN_BERHASIL", entitas: "auth", entitasId: profil.username }, {
    userId: profil.id, username: profil.username, nama: profil.nama, peran: profil.peran as Peran,
    pegawaiId: null, aktif: profil.aktif, wajibGantiPassword: profil.wajib_ganti_password,
  });

  const tujuan = profil.wajib_ganti_password ? "/profil?wajib=1" : profil.peran === "PEGAWAI" ? "/profil" : "/";
  return NextResponse.json({ ok: true, tujuan });
}
