// Skrip manual pembuatan akun admin awal (idempoten).
// Jalankan: npx tsx scripts/buat-admin.ts   (atau: node --experimental-strip-types scripts/buat-admin.ts)
// Env yang dibutuhkan: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ADMIN_USERNAME, ADMIN_NAMA, ADMIN_PASSWORD_AWAL.
// Password hanya dibaca dari environment dan tidak pernah disimpan di repo.

import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const username = process.env.ADMIN_USERNAME?.trim().toLowerCase();
const nama = process.env.ADMIN_NAMA?.trim();
const password = process.env.ADMIN_PASSWORD_AWAL;

if (!url || !serviceRoleKey) throw new Error("SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib diisi.");
if (!username || !nama || !password) throw new Error("ADMIN_USERNAME, ADMIN_NAMA, dan ADMIN_PASSWORD_AWAL wajib diisi.");
if (!/^[a-z0-9._-]{3,30}$/.test(username)) throw new Error("ADMIN_USERNAME harus 3-30 karakter huruf kecil/angka/titik/garis.");
if (password.length < 10) throw new Error("ADMIN_PASSWORD_AWAL minimal 10 karakter.");

const supabase = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
const email = `${username}@geneng.internal`;

async function main() {
  const { data: existingProfil } = await supabase.from("profil").select("id").eq("username", username).maybeSingle();
  if (existingProfil) {
    console.log(`Profil '${username}' sudah ada (id ${existingProfil.id}). Tidak ada yang dibuat.`);
    return;
  }

  let userId: string | undefined;
  const { data: created, error: createError } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (createError) {
    // Mungkin user auth sudah ada tanpa profil: cari berdasarkan email.
    const { data: list } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
    userId = list?.users.find((user) => user.email === email)?.id;
    if (!userId) throw new Error(`Gagal membuat user Auth: ${createError.message}`);
  } else {
    userId = created.user.id;
  }

  const { error: profilError } = await supabase.from("profil").insert({
    id: userId,
    username,
    nama,
    peran: "ADMIN",
    wajib_ganti_password: true,
    aktif: true,
  });
  if (profilError) throw new Error(`Gagal membuat profil: ${profilError.message}`);

  console.log(`Admin '${username}' dibuat (id ${userId}) dengan wajib ganti password.`);
}

main().catch((error) => { console.error(error instanceof Error ? error.message : error); process.exit(1); });
