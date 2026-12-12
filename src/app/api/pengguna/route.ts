import { NextRequest, NextResponse } from "next/server";
import { wajibAkses, KesalahanOtorisasi } from "@/lib/auth/pengguna";
import { buatKlienSupabaseService } from "@/lib/supabase/service";
import { catatAktivitas } from "@/lib/log/aktivitas";
import { pastikanAsalSah } from "@/lib/auth/csrf";
import type { Peran } from "@/lib/auth/matriks";
import { SEMUA_PERAN } from "@/lib/auth/matriks";

export const runtime = "nodejs";

const EMAIL_AKHIR = "@geneng.internal";
const POLA_USERNAME = /^[a-z0-9._-]{3,30}$/;

function gagal(error: unknown): NextResponse {
  if (error instanceof KesalahanOtorisasi) return NextResponse.json({ error: error.message }, { status: error.status });
  return NextResponse.json({ error: error instanceof Error ? error.message : "Permintaan tidak dapat diproses." }, { status: 400 });
}

async function jumlahAdminAktif(): Promise<number> {
  const service = buatKlienSupabaseService();
  const { count } = await service.from("profil").select("id", { count: "exact", head: true }).eq("peran", "ADMIN").eq("aktif", true);
  return count ?? 0;
}

async function buatPasswordAcak(): Promise<string> {
  const { randomBytes } = await import("node:crypto");
  const huruf = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const bytes = randomBytes(16);
  let hasil = "Tmp-";
  for (const b of bytes) hasil += huruf[b % huruf.length];
  return hasil;
}

export async function GET() {
  try {
    await wajibAkses("api:pengguna:kelola");
    const service = buatKlienSupabaseService();
    const { data: profil } = await service.from("profil").select("id,username,nama,peran,pegawai_id,aktif,wajib_ganti_password,created_at").order("username");
    const { data: authUsers } = await service.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const terakhirLogin = new Map<string, string>();
    for (const user of authUsers?.users ?? []) {
      if (user.last_sign_in_at) terakhirLogin.set(user.id, user.last_sign_in_at);
    }
    return NextResponse.json({
      data: (profil ?? []).map((p) => ({ ...p, terakhirLogin: terakhirLogin.get(p.id) ?? null })),
    });
  } catch (error) {
    return gagal(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await pastikanAsalSah(request);
    const pengguna = await wajibAkses("api:pengguna:kelola");
    const body = await request.json() as Record<string, unknown>;
    const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
    const nama = typeof body.nama === "string" ? body.nama.trim() : "";
    const peran = body.peran as Peran;
    const pegawaiId = typeof body.pegawaiId === "string" && body.pegawaiId ? body.pegawaiId : null;
    const password = typeof body.password === "string" ? body.password : "";
    if (!POLA_USERNAME.test(username)) throw new Error("Username 3-30 karakter: huruf kecil, angka, titik, garis bawah, atau strip.");
    if (!nama) throw new Error("Nama pengguna wajib diisi.");
    if (!SEMUA_PERAN.includes(peran)) throw new Error("Peran tidak valid.");
    if (peran === "PEGAWAI" && !pegawaiId) throw new Error("Peran PEGAWAI wajib dihubungkan ke pegawai desa.");
    if (peran !== "PEGAWAI" && pegawaiId) throw new Error("Hubungan pegawai hanya untuk peran PEGAWAI.");
    if (password.length < 10) throw new Error("Kata sandi awal minimal 10 karakter.");

    const service = buatKlienSupabaseService();
    const email = `${username}${EMAIL_AKHIR}`;
    const { data: dibuat, error: authErr } = await service.auth.admin.createUser({ email, password, email_confirm: true });
    if (authErr || !dibuat.user) throw new Error("Akun tidak dapat dibuat. Username mungkin sudah dipakai.");
    const { error: profilErr } = await service.from("profil").insert({
      id: dibuat.user.id, username, nama, peran, pegawai_id: pegawaiId, wajib_ganti_password: true, aktif: true,
    });
    if (profilErr) {
      await service.auth.admin.deleteUser(dibuat.user.id);
      throw new Error(`Profil tidak dapat disimpan: ${profilErr.message}`);
    }
    await catatAktivitas({ aksi: "PENGGUNA_DIBUAT", entitas: "profil", entitasId: username, nilaiBaru: { username, nama, peran, pegawaiId } }, pengguna);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return gagal(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    await pastikanAsalSah(request);
    const pengguna = await wajibAkses("api:pengguna:kelola");
    const body = await request.json() as Record<string, unknown>;
    const id = typeof body.id === "string" ? body.id : "";
    if (!id) throw new Error("ID pengguna wajib disertakan.");
    const service = buatKlienSupabaseService();
    const { data: lama } = await service.from("profil").select("id,username,nama,peran,pegawai_id,aktif").eq("id", id).maybeSingle();
    if (!lama) throw new Error("Pengguna tidak ditemukan.");

    const ubah: Record<string, unknown> = {};
    if (typeof body.nama === "string") {
      if (!body.nama.trim()) throw new Error("Nama tidak boleh kosong.");
      ubah.nama = body.nama.trim();
    }
    if (typeof body.peran === "string") {
      if (!SEMUA_PERAN.includes(body.peran as Peran)) throw new Error("Peran tidak valid.");
      ubah.peran = body.peran;
    }
    if (typeof body.pegawaiId === "string" || body.pegawaiId === null) {
      ubah.pegawai_id = body.pegawaiId || null;
    }
    if (typeof body.aktif === "boolean") ubah.aktif = body.aktif;

    const peranAkhir = (ubah.peran as Peran | undefined) ?? (lama.peran as Peran);
    const pegawaiAkhir = (ubah.pegawai_id as string | null | undefined) ?? lama.pegawai_id;
    const aktifAkhir = (ubah.aktif as boolean | undefined) ?? lama.aktif;
    if (peranAkhir === "PEGAWAI" && !pegawaiAkhir) throw new Error("Peran PEGAWAI wajib dihubungkan ke pegawai desa.");
    if (peranAkhir !== "PEGAWAI" && pegawaiAkhir) throw new Error("Hubungan pegawai hanya untuk peran PEGAWAI.");

    if (id === pengguna.userId && (ubah.aktif === false || (ubah.peran && ubah.peran !== "ADMIN"))) {
      throw new Error("Anda tidak dapat menonaktifkan atau menurunkan peran akun sendiri.");
    }
    if (lama.peran === "ADMIN" && lama.aktif && (aktifAkhir === false || peranAkhir !== "ADMIN")) {
      if ((await jumlahAdminAktif()) <= 1) throw new Error("Harus tersisa minimal satu ADMIN aktif.");
    }

    const perbaruan: {
      nama?: string; peran?: Peran; pegawai_id?: string | null; aktif?: boolean;
    } = {};
    if (ubah.nama !== undefined) perbaruan.nama = ubah.nama as string;
    if (ubah.peran !== undefined) perbaruan.peran = ubah.peran as Peran;
    if (ubah.pegawai_id !== undefined) perbaruan.pegawai_id = ubah.pegawai_id as string | null;
    if (ubah.aktif !== undefined) perbaruan.aktif = ubah.aktif as boolean;
    const { error } = await service.from("profil").update(perbaruan).eq("id", id);
    if (error) throw new Error(`Perubahan tidak dapat disimpan: ${error.message}`);
    if (ubah.aktif === false) {
      await service.auth.admin.updateUserById(id, { ban_duration: "876000h" });
      await service.auth.admin.signOut("", "global").catch(() => undefined);
    }
    if (ubah.aktif === true) await service.auth.admin.updateUserById(id, { ban_duration: "none" });
    await catatAktivitas({ aksi: "PENGGUNA_DIUBAH", entitas: "profil", entitasId: lama.username, nilaiLama: lama, nilaiBaru: ubah }, pengguna);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return gagal(error);
  }
}

// Reset password oleh ADMIN: hasilkan password sementara sekali tampil.
export async function PUT(request: NextRequest) {
  try {
    await pastikanAsalSah(request);
    const pengguna = await wajibAkses("api:pengguna:kelola");
    const body = await request.json() as Record<string, unknown>;
    const id = typeof body.id === "string" ? body.id : "";
    if (!id) throw new Error("ID pengguna wajib disertakan.");
    const service = buatKlienSupabaseService();
    const { data: profil } = await service.from("profil").select("username").eq("id", id).maybeSingle();
    if (!profil) throw new Error("Pengguna tidak ditemukan.");
    const sementara = await buatPasswordAcak();
    const { error } = await service.auth.admin.updateUserById(id, { password: sementara });
    if (error) throw new Error("Password sementara tidak dapat dibuat.");
    await service.from("profil").update({ wajib_ganti_password: true }).eq("id", id);
    // JANGAN pernah mencatat password sementara ke log.
    await catatAktivitas({ aksi: "PASSWORD_DIRESET", entitas: "profil", entitasId: profil.username }, pengguna);
    return NextResponse.json({ ok: true, passwordSementara: sementara });
  } catch (error) {
    return gagal(error);
  }
}
