import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

// Klien service role: HANYA untuk kode server. Jangan pernah diimpor dari komponen klien.
let klien: ReturnType<typeof createClient<Database>> | null = null;

export function buatKlienSupabaseService() {
  if (klien) return klien;
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    throw new Error("Konfigurasi Supabase belum lengkap. Isi SUPABASE_URL/NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di environment server.");
  }
  klien = createClient<Database>(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return klien;
}
