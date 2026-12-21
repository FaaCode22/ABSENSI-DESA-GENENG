import { NextRequest, NextResponse } from "next/server";
import { wajibAkses, KesalahanOtorisasi } from "@/lib/auth/pengguna";
import { buatKlienSupabaseService } from "@/lib/supabase/service";
import { catatAktivitas } from "@/lib/log/aktivitas";
import { pastikanAsalSah } from "@/lib/auth/csrf";
import { ambilPengaturanAbsen } from "@/lib/absen/aturan";
import { pinAcak, pinCocok, pinLemah, buatHashPin } from "@/lib/absen/pin";
import { catatGagalLogin, pesanTerkunci, resetPercobaanLogin, statusKunciLogin } from "@/lib/auth/percobaan-login";

export const runtime = "nodejs";

const PESAN_PIN_GENERIK = "NIPD atau PIN salah.";

function gagal(error: unknown): NextResponse {
  if (error instanceof KesalahanOtorisasi) return NextResponse.json({ error: error.message }, { status: error.status });
  return NextResponse.json({ error: error instanceof Error ? error.message : "Permintaan tidak dapat diproses." }, { status: 400 });
}

// POST /api/kiosk  { aksi: "masuk" | "pulang" | "atur-pin", nipd?, pin?, pegawaiId?, konfirmasiPulangAwal? }
export async function POST(request: NextRequest) {
  try {
    await pastikanAsalSah(request);
    const pengguna = await wajibAkses("api:absensi:tulis");
    const body = await request.json().catch(() => null) as Record<string, unknown> | null;
    if (!body || typeof body.aksi !== "string") throw new Error("Permintaan tidak valid.");
    const service = buatKlienSupabaseService();

    if (body.aksi === "atur-pin") {
      // ADMIN/OPERATOR membuat PIN acak untuk pegawai. PIN hanya ditampilkan sekali.
      const pegawaiId = typeof body.pegawaiId === "string" ? body.pegawaiId : "";
      if (!pegawaiId) throw new Error("Pegawai wajib dipilih.");
      const { data: pegawai } = await service.from("pegawai_desa").select("id,nama,nipd").eq("id", pegawaiId).maybeSingle();
      if (!pegawai) throw new Error("Pegawai tidak ditemukan.");
      const pin = pinAcak();
      const { error } = await service.from("pegawai_desa").update({ pin_hash: buatHashPin(pegawai.nipd, pin), pin_diubah_pada: new Date().toISOString() }).eq("id", pegawaiId);
      if (error) throw new Error(`PIN tidak dapat disimpan: ${error.message}`);
      await catatAktivitas({ aksi: "PIN_DIATUR", entitas: "pegawai_desa", entitasId: pegawaiId }, pengguna);
      return NextResponse.json({ pin, nama: pegawai.nama });
    }

    if (body.aksi === "masuk" || body.aksi === "pulang") {
      const pengaturan = await ambilPengaturanAbsen();
      if (!pengaturan.kioskAktif) throw new Error("Mode kiosk belum diaktifkan.");
      const nipd = typeof body.nipd === "string" ? body.nipd.trim() : "";
      const pin = typeof body.pin === "string" ? body.pin : "";
      // Kunci per NIPD (bukan per keberadaan NIPD) agar tidak membocorkan apakah NIPD terdaftar.
      const kunci = `kiosk:${nipd}`;
      const ip = "kiosk";
      const status = await statusKunciLogin(kunci, ip);
      if (status.terkunci) return NextResponse.json({ error: pesanTerkunci(status.sisaDetik), terkunci: true }, { status: 429 });

      const { data: pegawai } = await service.from("pegawai_desa").select("id,nama,nipd,pin_hash,aktif").eq("nipd", nipd).maybeSingle();
      const cocok = Boolean(pegawai?.aktif && pegawai.pin_hash && pinCocok(pegawai.nipd, pin, pegawai.pin_hash) && !pinLemah(pin));
      if (!pegawai || !cocok) {
        const hasil = await catatGagalLogin(kunci, ip);
        await catatAktivitas({ aksi: "LOGIN_GAGAL", entitas: "kiosk", entitasId: nipd }, pengguna);
        if (hasil.terkunci) return NextResponse.json({ error: pesanTerkunci(hasil.sisaDetik), terkunci: true }, { status: 429 });
        return NextResponse.json({ error: PESAN_PIN_GENERIK }, { status: 401 });
      }

      await resetPercobaanLogin(kunci, ip);
      const { data, error } = body.aksi === "masuk"
        ? await service.rpc("catat_masuk", { p_pegawai_id: pegawai.id, p_sumber: "kiosk", p_lat: null, p_lng: null, p_akurasi: null, p_oleh: pengguna.userId })
        : await service.rpc("catat_pulang", { p_pegawai_id: pegawai.id, p_sumber: "kiosk", p_konfirmasi_awal: body.konfirmasiPulangAwal === true, p_oleh: pengguna.userId });
      if (error) {
        const pesan: Record<string, string> = { "20001": "Sudah ada catatan absensi hari ini (mis. Izin/Dinas Luar).", "20002": "Hari ini bukan hari kerja.", "20004": "Belum ada absen masuk hari ini.", "20005": "Absen pulang sudah tercatat.", "20006": "Pulang lebih awal, konfirmasi diperlukan." };
        return NextResponse.json({ error: pesan[error.code ?? ""] ?? error.message, kode: error.code }, { status: error.code === "20006" ? 409 : 422 });
      }
      const baris = Array.isArray(data) ? data[0] : data;
      await catatAktivitas({ aksi: body.aksi === "masuk" ? "ABSEN_MASUK" : "ABSEN_PULANG", entitas: "absensi_harian", entitasId: baris?.id ?? null, nilaiBaru: { nama: pegawai.nama, sumber: "kiosk" } }, pengguna);
      return NextResponse.json({ nama: pegawai.nama, status: baris?.status, jamMasuk: baris?.jam_masuk, jamPulang: baris?.jam_pulang, keterangan: baris?.keterangan });
    }

    throw new Error("Aksi tidak dikenal.");
  } catch (error) {
    return gagal(error);
  }
}
