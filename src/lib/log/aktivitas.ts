import "server-only";
import { headers } from "next/headers";
import { buatKlienSupabaseService } from "@/lib/supabase/service";
import type { PenggunaProfil } from "@/lib/auth/pengguna";

const POLA_SENSITIF = /(password|sandi|token|secret|kunci|authorization|apikey)/i;

// Masker rekursif: kunci sensitif diganti, nilai panjang dipotong.
export function maskerData(nilai: unknown): unknown {
  if (Array.isArray(nilai)) return nilai.map(maskerData);
  if (nilai && typeof nilai === "object") {
    const hasil: Record<string, unknown> = {};
    for (const [kunci, isi] of Object.entries(nilai as Record<string, unknown>)) {
      hasil[kunci] = POLA_SENSITIF.test(kunci) ? "***" : maskerData(isi);
    }
    return hasil;
  }
  if (typeof nilai === "string" && nilai.length > 500) return `${nilai.slice(0, 500)}...`;
  return nilai;
}

export interface DataAktivitas {
  aksi: string;
  entitas?: string;
  entitasId?: string;
  nilaiLama?: unknown;
  nilaiBaru?: unknown;
}

// IP dari header proxy. Hati-hati spoofing: pakai entri pertama x-forwarded-for
// (yang ditambahkan proxy terdekat) dan hanya untuk keperluan audit, bukan otorisasi.
export async function ipPemanggil(): Promise<string> {
  const h = await headers();
  const xff = h.get("x-forwarded-for");
  if (xff) return xff.split(",")[0]!.trim().slice(0, 100) || "tidak-diketahui";
  return h.get("x-real-ip")?.slice(0, 100) ?? "tidak-diketahui";
}

async function userAgentPemanggil(): Promise<string> {
  const h = await headers();
  return (h.get("user-agent") ?? "tidak-diketahui").slice(0, 500);
}

// Catat aktivitas ke log_aktivitas (append-only). Kegagalan dicatat ke console agar terlihat.
export async function catatAktivitas(data: DataAktivitas, pengguna?: PenggunaProfil | null): Promise<void> {
  try {
    const supabase = buatKlienSupabaseService();
    const { error } = await supabase.from("log_aktivitas").insert({
      user_id: pengguna?.userId ?? null,
      username: pengguna?.username ?? null,
      peran: pengguna?.peran ?? null,
      aksi: data.aksi,
      entitas: data.entitas ?? null,
      entitas_id: data.entitasId ?? null,
      nilai_lama: (maskerData(data.nilaiLama) ?? null) as never,
      nilai_baru: (maskerData(data.nilaiBaru) ?? null) as never,
      ip: await ipPemanggil(),
      user_agent: await userAgentPemanggil(),
    });
    if (error) console.error(`[audit] gagal mencatat ${data.aksi}: ${error.message}`);
  } catch (cause) {
    console.error(`[audit] gagal mencatat ${data.aksi}:`, cause instanceof Error ? cause.message : cause);
  }
}
