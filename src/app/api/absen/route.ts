import { NextRequest, NextResponse } from "next/server";
import { wajibSesi, KesalahanOtorisasi } from "@/lib/auth/pengguna";
import { buatKlienSupabaseService } from "@/lib/supabase/service";
import { catatAktivitas } from "@/lib/log/aktivitas";
import { pastikanAsalSah } from "@/lib/auth/csrf";
import { ambilPengaturanAbsen, periksaLokasi } from "@/lib/absen/aturan";
import { validKoordinat } from "@/lib/absen/lokasi";
import { tokenQrValid } from "@/lib/absen/qr";
import { tanggalHariIniWIB } from "@/lib/waktu";

export const runtime = "nodejs";

const PESAN_KODE: Record<string, { status: number; pesan: string }> = {
  "20001": { status: 409, pesan: "Anda sudah memiliki catatan absensi hari ini." },
  "20002": { status: 422, pesan: "Hari ini bukan hari kerja." },
  "20003": { status: 422, pesan: "Data pegawai tidak ditemukan atau tidak aktif." },
  "20004": { status: 422, pesan: "Belum ada absen masuk hari ini." },
  "20005": { status: 409, pesan: "Absen pulang hari ini sudah tercatat." },
  "20006": { status: 409, pesan: "Jam pulang belum waktunya. Konfirmasi diperlukan." },
};

function kesalahanRpc(error: { code?: string; message: string }): NextResponse {
  const info = error.code ? PESAN_KODE[error.code] : undefined;
  if (info) return NextResponse.json({ error: info.pesan, kode: error.code }, { status: info.status });
  return NextResponse.json({ error: error.message }, { status: 400 });
}

export async function GET() {
  try {
    const pengguna = await wajibSesi();
    const service = buatKlienSupabaseService();
    const [{ data: pengaturan }, { data: hariIni }, { data: riwayat }] = await Promise.all([
      service.from("pengaturan").select("absen_mandiri_aktif,lokasi_lat,lokasi_lng,radius_meter,akurasi_maks_meter,qr_wajib,geofence_wajib,qr_interval_detik").eq("id", 1).maybeSingle(),
      pengguna.pegawaiId ? service.from("absensi_harian").select("id,status,jam_masuk,jam_pulang,keterangan").eq("pegawai_id", pengguna.pegawaiId).eq("tanggal", tanggalHariIniWIB()).maybeSingle() : Promise.resolve({ data: null }),
      pengguna.pegawaiId ? service.from("absensi_harian").select("tanggal,status,jam_masuk,jam_pulang,keterangan").eq("pegawai_id", pengguna.pegawaiId).order("tanggal", { ascending: false }).limit(30) : Promise.resolve({ data: [] }),
    ]);
    const aturan = pengguna.pegawaiId
      ? (await service.rpc("aturan_jam_kerja", { p_tanggal: tanggalHariIniWIB() })).data?.[0] ?? null
      : null;
    const hariKerja = pengguna.pegawaiId ? (await service.rpc("hari_kerja_efektif", { p_tanggal: tanggalHariIniWIB() })).data ?? false : false;
    const namaLibur = hariKerja ? null : (await service.from("hari_libur").select("nama").eq("tanggal", tanggalHariIniWIB()).maybeSingle()).data?.nama ?? null;
    return NextResponse.json({
      pegawaiId: pengguna.pegawaiId,
      pengaturan,
      hariIni: hariIni ?? null,
      riwayat: riwayat ?? [],
      aturan,
      hariKerja,
      namaLibur,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof KesalahanOtorisasi) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Data absen tidak dapat dimuat." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await pastikanAsalSah(request);
    const pengguna = await wajibSesi();
    if (!pengguna.pegawaiId) throw new Error("Akun ini belum dihubungkan ke data pegawai, hubungi admin.");
    const body = await request.json().catch(() => null) as Record<string, unknown> | null;
    const aksi = body?.aksi;
    if (aksi !== "masuk" && aksi !== "pulang") throw new Error("Aksi absen tidak valid.");

    const pengaturan = await ambilPengaturanAbsen();
    if (!pengaturan.absenMandiriAktif) throw new Error("Absen mandiri belum diaktifkan.");
    if (!pengaturan.qrWajib && !pengaturan.geofenceWajib) throw new Error("Syarat absen belum diatur admin.");

    // Syarat QR.
    if (pengaturan.qrWajib && !tokenQrValid(typeof body?.token === "string" ? body.token : undefined, pengaturan.qrIntervalDetik)) {
      await catatAktivitas({ aksi: "ABSEN_DITOLAK", entitas: "absensi_harian", entitasId: pengguna.pegawaiId, nilaiBaru: { alasan: "QR tidak valid", aksi } }, pengguna);
      return NextResponse.json({ error: "QR tidak valid atau sudah kedaluwarsa. Pindai ulang QR terbaru." }, { status: 422 });
    }

    // Syarat geofence.
    let koordinat = null;
    if (pengaturan.geofenceWajib) {
      koordinat = validKoordinat(body?.lat, body?.lng, body?.akurasi);
      const periksa = periksaLokasi(koordinat, pengaturan);
      if (!periksa.boleh) {
        await catatAktivitas({ aksi: "ABSEN_DITOLAK", entitas: "absensi_harian", entitasId: pengguna.pegawaiId, nilaiBaru: { alasan: periksa.alasan, aksi } }, pengguna);
        return NextResponse.json({ error: periksa.alasan }, { status: 422 });
      }
    }

    const sumber = pengaturan.qrWajib ? "qr" : "gps";
    const service = buatKlienSupabaseService();
    const { data, error } = aksi === "masuk"
      ? await service.rpc("catat_masuk", { p_pegawai_id: pengguna.pegawaiId, p_sumber: sumber, p_lat: koordinat?.lat ?? null, p_lng: koordinat?.lng ?? null, p_akurasi: koordinat?.akurasi ?? null, p_oleh: pengguna.userId })
      : await service.rpc("catat_pulang", { p_pegawai_id: pengguna.pegawaiId, p_sumber: sumber, p_konfirmasi_awal: body?.konfirmasiPulangAwal === true, p_oleh: pengguna.userId });
    if (error) return kesalahanRpc(error);

    const baris = Array.isArray(data) ? data[0] : data;
    await catatAktivitas({ aksi: aksi === "masuk" ? "ABSEN_MASUK" : "ABSEN_PULANG", entitas: "absensi_harian", entitasId: baris?.id ?? null, nilaiBaru: { status: baris?.status, jamMasuk: baris?.jam_masuk, jamPulang: baris?.jam_pulang, sumber } }, pengguna);
    return NextResponse.json({ data: baris }, { status: 201 });
  } catch (error) {
    if (error instanceof KesalahanOtorisasi) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: error instanceof Error ? error.message : "Absen tidak dapat diproses." }, { status: 400 });
  }
}
