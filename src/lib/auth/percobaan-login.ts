import "server-only";
import { buatKlienSupabaseService } from "@/lib/supabase/service";

export const BATAS_GAGAL_LOGIN = 5;
export const DURASI_KUNCI_MENIT = 15;

export interface StatusKunci {
  terkunci: boolean;
  sisaDetik: number;
  jumlahGagal: number;
}

function formatSisaWaktu(detik: number): string {
  const menit = Math.ceil(detik / 60);
  return `${menit} menit`;
}

export function pesanTerkunci(sisaDetik: number): string {
  return `Terlalu banyak percobaan gagal. Coba lagi dalam ${formatSisaWaktu(sisaDetik)}.`;
}

// Cocokkan email Supabase Auth untuk sebuah username. Email asli bila ada,
// jika tidak gunakan email internal username@geneng.internal.
export async function emailUntukUsername(username: string): Promise<string | null> {
  const supabase = buatKlienSupabaseService();
  const { data: profil } = await supabase.from("profil").select("id").eq("username", username).maybeSingle();
  const email = `${username}@geneng.internal`;
  if (!profil) return null;
  const { data } = await supabase.auth.admin.getUserById(profil.id);
  return data.user?.email ?? email;
}

export async function statusKunciLogin(username: string, ip: string): Promise<StatusKunci> {
  const supabase = buatKlienSupabaseService();
  const { data } = await supabase.from("percobaan_login").select("jumlah_gagal,terkunci_sampai").eq("username", username).eq("ip", ip).maybeSingle();
  if (!data) return { terkunci: false, sisaDetik: 0, jumlahGagal: 0 };
  const terkunciSampai = data.terkunci_sampai ? new Date(data.terkunci_sampai).getTime() : 0;
  const sisaDetik = Math.max(0, Math.ceil((terkunciSampai - Date.now()) / 1000));
  return { terkunci: sisaDetik > 0, sisaDetik, jumlahGagal: data.jumlah_gagal };
}

// Catat satu kegagalan login; kunci bila mencapai batas.
export async function catatGagalLogin(username: string, ip: string): Promise<StatusKunci> {
  const supabase = buatKlienSupabaseService();
  const sekarang = await statusKunciLogin(username, ip);
  const jumlah = (sekarang.jumlahGagal ?? 0) + 1;
  const terkunciSampai = jumlah >= BATAS_GAGAL_LOGIN ? new Date(Date.now() + DURASI_KUNCI_MENIT * 60_000).toISOString() : null;
  await supabase.from("percobaan_login").upsert({
    username, ip, jumlah_gagal: jumlah, terkunci_sampai: terkunciSampai, updated_at: new Date().toISOString(),
  }, { onConflict: "username,ip" });
  return { terkunci: Boolean(terkunciSampai), sisaDetik: terkunciSampai ? DURASI_KUNCI_MENIT * 60 : 0, jumlahGagal: jumlah };
}

export async function resetPercobaanLogin(username: string, ip: string): Promise<void> {
  const supabase = buatKlienSupabaseService();
  await supabase.from("percobaan_login").delete().eq("username", username).eq("ip", ip);
}
