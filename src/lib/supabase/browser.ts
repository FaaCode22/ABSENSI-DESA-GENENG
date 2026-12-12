import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/lib/database.types";

export function buatKlienSupabaseBrowser() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY wajib dikonfigurasi.");
  }
  return createBrowserClient<Database>(url, anon);
}
