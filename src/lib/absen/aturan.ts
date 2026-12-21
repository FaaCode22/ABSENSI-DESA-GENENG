import "server-only";
import { buatKlienSupabaseService } from "@/lib/supabase/service";
import { jarakMeter, type Koordinat } from "@/lib/absen/lokasi";

export interface PengaturanAbsen {
  absenMandiriAktif: boolean;
  kioskAktif: boolean;
  qrWajib: boolean;
  geofenceWajib: boolean;
  qrIntervalDetik: number;
  radiusMeter: number;
  akurasiMaksMeter: number;
  lokasiLat: number | null;
  lokasiLng: number | null;
}

export async function ambilPengaturanAbsen(): Promise<PengaturanAbsen> {
  const supabase = buatKlienSupabaseService();
  const { data, error } = await supabase.from("pengaturan")
    .select("absen_mandiri_aktif,kiosk_aktif,qr_wajib,geofence_wajib,qr_interval_detik,radius_meter,akurasi_maks_meter,lokasi_lat,lokasi_lng")
    .eq("id", 1).maybeSingle();
  if (error) throw new Error(`Pengaturan absen tidak dapat dibaca: ${error.message}`);
  return {
    absenMandiriAktif: data?.absen_mandiri_aktif ?? false,
    kioskAktif: data?.kiosk_aktif ?? false,
    qrWajib: data?.qr_wajib ?? true,
    geofenceWajib: data?.geofence_wajib ?? true,
    qrIntervalDetik: data?.qr_interval_detik ?? 60,
    radiusMeter: data?.radius_meter ?? 100,
    akurasiMaksMeter: data?.akurasi_maks_meter ?? 100,
    lokasiLat: data?.lokasi_lat ?? null,
    lokasiLng: data?.lokasi_lng ?? null,
  };
}

// Verifikasi lokasi di server. Klien hanya mengirim angka; keputusan ada di sini.
export function periksaLokasi(koordinat: Koordinat | null, pengaturan: PengaturanAbsen): { boleh: boolean; alasan?: string } {
  if (pengaturan.lokasiLat === null || pengaturan.lokasiLng === null) return { boleh: false, alasan: "Lokasi balai desa belum diatur oleh admin." };
  if (!koordinat) return { boleh: false, alasan: "Data lokasi tidak valid." };
  if (koordinat.akurasi > pengaturan.akurasiMaksMeter) return { boleh: false, alasan: `Sinyal GPS kurang akurat (${Math.round(koordinat.akurasi)} m). Coba di tempat terbuka.` };
  const jarak = jarakMeter(koordinat.lat, koordinat.lng, pengaturan.lokasiLat, pengaturan.lokasiLng);
  if (jarak > pengaturan.radiusMeter) return { boleh: false, alasan: `Anda berada ±${Math.round(jarak)} m dari balai desa (maksimal ${pengaturan.radiusMeter} m).` };
  return { boleh: true };
}
