import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { buatKlienSupabaseServer } from "@/lib/supabase/server";
import { buatKlienSupabaseService } from "@/lib/supabase/service";
import type { Peran, SumberDaya } from "@/lib/auth/matriks";
import { KesalahanOtorisasi, peranBoleh, peranDiizinkan } from "@/lib/auth/matriks";

export { KesalahanOtorisasi } from "@/lib/auth/matriks";

export interface PenggunaProfil {
  userId: string;
  username: string;
  nama: string;
  peran: Peran;
  pegawaiId: string | null;
  aktif: boolean;
  wajibGantiPassword: boolean;
}

// Ambil pengguna dari sesi + profil (cache per request).
export const ambilPengguna = cache(async (): Promise<PenggunaProfil | null> => {
  const supabase = await buatKlienSupabaseServer();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return null;

  // RLS deny-all pada profil: sesi pengguna tidak bisa membacanya, jadi pakai service role.
  const supabaseService = buatKlienSupabaseService();
  const { data: profil } = await supabaseService
    .from("profil")
    .select("id,username,nama,peran,pegawai_id,aktif,wajib_ganti_password")
    .eq("id", user.id)
    .maybeSingle();
  if (!profil) return null;
  if (!profil.aktif) return null;

  return {
    userId: profil.id,
    username: profil.username,
    nama: profil.nama,
    peran: profil.peran as Peran,
    pegawaiId: profil.pegawai_id,
    aktif: profil.aktif,
    wajibGantiPassword: profil.wajib_ganti_password,
  };
});

// Wajib punya sesi valid.
export async function wajibSesi(): Promise<PenggunaProfil> {
  const pengguna = await ambilPengguna();
  if (!pengguna) throw new KesalahanOtorisasi(401, "Sesi tidak valid atau sudah berakhir.");
  return pengguna;
}

// Wajib peran tertentu.
export async function wajibPeran(peran: readonly Peran[]): Promise<PenggunaProfil> {
  const pengguna = await wajibSesi();
  if (!peran.includes(pengguna.peran)) throw new KesalahanOtorisasi(403, "Anda tidak memiliki izin untuk tindakan ini.");
  return pengguna;
}

// Wajib boleh mengakses sumber daya tertentu (matriks).
export async function wajibAkses(sumber: SumberDaya): Promise<PenggunaProfil> {
  return wajibPeran(peranDiizinkan(sumber));
}

// Boleh atau tidak tanpa melempar error (untuk UI).
export function bolehAkses(pengguna: PenggunaProfil | null, sumber: SumberDaya): boolean {
  return Boolean(pengguna && peranBoleh(pengguna.peran, sumber));
}

// Untuk halaman yang wajib ganti password: hanya /profil yang diizinkan.
export async function wajibBolehGantiPassword(): Promise<PenggunaProfil> {
  const pengguna = await wajibSesi();
  if (pengguna.wajibGantiPassword) {
    throw new KesalahanOtorisasi(403, "Anda wajib mengganti kata sandi terlebih dahulu.");
  }
  return pengguna;
}

export async function punyaCookieSesi(): Promise<boolean> {
  const store = await cookies();
  return store.getAll().some((cookie) => cookie.name.startsWith("sb-") && cookie.name.includes("-auth-token"));
}

// Guard halaman: redirect ke /login bila tidak ada sesi, /profil bila wajib ganti password,
// atau return null bila peran tidak berhak (halaman menampilkan "Akses ditolak").
export async function guardHalaman(sumber: SumberDaya): Promise<PenggunaProfil | null> {
  const pengguna = await ambilPengguna();
  if (!pengguna) redirect("/login");
  if (pengguna.wajibGantiPassword && sumber !== "halaman:profil") redirect("/profil?wajib=1");
  if (!peranBoleh(pengguna.peran, sumber)) return null;
  return pengguna;
}
