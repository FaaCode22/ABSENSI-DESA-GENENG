import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { buatKlienSupabaseService } from "@/lib/supabase/service";

export const runtime = "nodejs";

// Antrean notifikasi eksternal diproses oleh penjadwal (pg_cron/hosting).
// Endpoint ini dilindungi CRON_SECRET, bukan sesi pengguna.
function sah(request: NextRequest): boolean {
  const rahasia = process.env.CRON_SECRET;
  if (!rahasia) return false;
  const header = request.headers.get("authorization") ?? "";
  const nilai = header.startsWith("Bearer ") ? header.slice(7) : "";
  const a = Buffer.from(nilai), b = Buffer.from(rahasia);
  return a.length === b.length && a.length > 0 && timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  if (!sah(request)) return NextResponse.json({ error: "Tidak diizinkan." }, { status: 401 });
  try {
    const service = buatKlienSupabaseService();
    // Jalankan pembuat notifikasi terjadwal (idempoten) lalu bersihkan data lama.
    await service.rpc("buat_pengingat_masuk");
    await service.rpc("buat_pengingat_pulang");
    await service.rpc("buat_ringkasan_harian");
    // Antrean eksternal: tandai gagal bila belum ada penyedia terkonfigurasi.
    const { data: antrean } = await service.from("antrean_notifikasi").select("id,percobaan").eq("status", "menunggu").limit(50);
    const adaPenyedia = Boolean(process.env.WA_GATEWAY_URL || process.env.EMAIL_PROVIDER);
    let diproses = 0;
    for (const item of antrean ?? []) {
      if (!adaPenyedia) {
        await service.from("antrean_notifikasi").update({ percobaan: (item.percobaan ?? 0) + 1, status: (item.percobaan ?? 0) + 1 >= 3 ? "gagal" : "menunggu", pesan_error: "Belum ada penyedia email/WhatsApp terkonfigurasi." }).eq("id", item.id);
      } else {
        // Pengiriman nyata ditangani adaptor PenyediaNotifikasi pada tahap integrasi.
        diproses += 1;
      }
    }
    await service.rpc("bersihkan_data_lama");
    return NextResponse.json({ ok: true, diproses });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal." }, { status: 500 });
  }
}
