import { NextRequest, NextResponse } from "next/server";
import { wajibSesi, wajibAkses, KesalahanOtorisasi } from "@/lib/auth/pengguna";
import { buatKlienSupabaseService } from "@/lib/supabase/service";
import { catatAktivitas } from "@/lib/log/aktivitas";
import { pastikanAsalSah } from "@/lib/auth/csrf";
import { buatNotifikasi } from "@/lib/notifikasi/buat";

export const runtime = "nodejs";

const POLA_TANGGAL = /^\d{4}-\d{2}-\d{2}$/;

function gagal(error: unknown): NextResponse {
  if (error instanceof KesalahanOtorisasi) return NextResponse.json({ error: error.message }, { status: error.status });
  const pesan = error instanceof Error ? error.message : "Permintaan tidak dapat diproses.";
  const status = /tidak ditemukan|sudah ditinjau|dibatalkan/i.test(pesan) ? 409 : 422;
  return NextResponse.json({ error: pesan }, { status });
}

// Beri tahu pemilik pengajuan (via akun profil yang terhubung ke pegawai).
async function beriTahuPemilik(service: ReturnType<typeof buatKlienSupabaseService>, pengajuanId: string, judul: string, isi: string): Promise<void> {
  const { data } = await service.from("pengajuan_izin").select("pegawai_id").eq("id", pengajuanId).maybeSingle();
  if (!data?.pegawai_id) return;
  const { data: profil } = await service.from("profil").select("id").eq("pegawai_id", data.pegawai_id).maybeSingle();
  if (profil?.id) await buatNotifikasi({ penerimaId: profil.id, jenis: "pengajuan-ditinjau", judul, isi, tautan: "/izin" });
}

// GET /api/izin?status=&pegawaiId=  (PEGAWAI hanya melihat miliknya)
export async function GET(request: NextRequest) {
  try {
    const pengguna = await wajibAkses("halaman:izin");
    const service = buatKlienSupabaseService();
    const params = request.nextUrl.searchParams;
    let query = service.from("pengajuan_izin")
      .select("id,pegawai_id,jenis,tanggal_mulai,tanggal_selesai,alasan,status,asal,diajukan_pada,catatan_peninjau,pegawai_desa(nama,nipd)")
      .order("diajukan_pada", { ascending: false }).limit(200);
    if (pengguna.peran === "PEGAWAI") {
      if (!pengguna.pegawaiId) return NextResponse.json({ data: [], pegawaiId: null });
      query = query.eq("pegawai_id", pengguna.pegawaiId);
    } else {
      if (params.get("status")) query = query.eq("status", params.get("status")!);
      if (params.get("pegawaiId")) query = query.eq("pegawai_id", params.get("pegawaiId")!);
    }
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    const { data: pegawai } = pengguna.peran === "PEGAWAI" ? { data: [] } : await service.from("pegawai_desa").select("id,nama").eq("aktif", true).order("nama");
    return NextResponse.json({ data: data ?? [], pegawai: pegawai ?? [], pegawaiId: pengguna.pegawaiId });
  } catch (error) {
    return gagal(error);
  }
}

// POST /api/izin  { aksi: "ajukan" | "setujui" | "tolak" | "batalkan" | "pratinjau", ... }
export async function POST(request: NextRequest) {
  try {
    await pastikanAsalSah(request);
    const pengguna = await wajibSesi();
    const body = await request.json().catch(() => null) as Record<string, unknown> | null;
    if (!body || typeof body.aksi !== "string") throw new Error("Permintaan tidak valid.");
    const service = buatKlienSupabaseService();

    if (body.aksi === "pratinjau") {
      const mulai = typeof body.mulai === "string" ? body.mulai : "";
      const selesai = typeof body.selesai === "string" ? body.selesai : "";
      if (!POLA_TANGGAL.test(mulai) || !POLA_TANGGAL.test(selesai) || selesai < mulai) throw new Error("Rentang tanggal tidak valid.");
      let hariKerja = 0, hariLibur = 0;
      for (let d = new Date(`${mulai}T12:00:00Z`); d <= new Date(`${selesai}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) {
        const tanggal = d.toISOString().slice(0, 10);
        const { data } = await service.rpc("hari_kerja_efektif", { p_tanggal: tanggal });
        if (data) hariKerja++; else hariLibur++;
      }
      return NextResponse.json({ hariKerja, hariLibur });
    }

    if (body.aksi === "ajukan") {
      const pegawaiId = pengguna.peran === "PEGAWAI" ? pengguna.pegawaiId : (typeof body.pegawaiId === "string" ? body.pegawaiId : pengguna.pegawaiId);
      if (!pegawaiId) throw new Error("Akun ini belum dihubungkan ke data pegawai.");
      if (pengguna.peran === "PIMPINAN") throw new KesalahanOtorisasi(403, "Pimpinan tidak dapat mengajukan.");
      const asal = pengguna.peran === "PEGAWAI" ? "pegawai" : "admin";
      const { data, error } = await service.rpc("buat_pengajuan", {
        p_pegawai_id: pegawaiId,
        p_jenis: typeof body.jenis === "string" ? body.jenis : "Izin",
        p_mulai: typeof body.mulai === "string" ? body.mulai : "",
        p_selesai: typeof body.selesai === "string" ? body.selesai : "",
        p_alasan: typeof body.alasan === "string" ? body.alasan : "",
        p_asal: asal,
        p_oleh: pengguna.userId,
      });
      if (error) throw new Error(error.message);
      await catatAktivitas({ aksi: "PENGAJUAN_DIAJUKAN", entitas: "pengajuan_izin", entitasId: (data as { id?: string } | null)?.id, nilaiBaru: { jenis: body.jenis, mulai: body.mulai, selesai: body.selesai } }, pengguna);
      if (asal === "pegawai") {
        await buatNotifikasi({ peran: ["ADMIN", "OPERATOR"], jenis: "pengajuan-baru", judul: "Pengajuan izin baru", isi: `Ada pengajuan ${typeof body.jenis === "string" ? body.jenis : "izin"} baru yang menunggu tinjauan.`, tautan: "/izin" });
      }
      return NextResponse.json({ data }, { status: 201 });
    }

    // Pembatalan boleh untuk pemilik pengajuan (semua peran) sebelum gate ADMIN/OPERATOR.
    if (body.aksi === "batalkan") {
      const id = typeof body.id === "string" ? body.id : "";
      if (!id) throw new Error("ID pengajuan wajib diisi.");
      const { data: milik } = await service.from("pengajuan_izin").select("pegawai_id").eq("id", id).maybeSingle();
      if (pengguna.peran === "PEGAWAI" && milik?.pegawai_id !== pengguna.pegawaiId) throw new KesalahanOtorisasi(403, "Anda hanya dapat membatalkan pengajuan sendiri.");
      const bolehSemua = pengguna.peran === "ADMIN" || pengguna.peran === "OPERATOR";
      const { error } = await service.rpc("batalkan_pengajuan", { p_id: id, p_oleh: pengguna.userId, p_boleh_semua: bolehSemua });
      if (error) throw new Error(error.message);
      await catatAktivitas({ aksi: "PENGAJUAN_DIBATALKAN", entitas: "pengajuan_izin", entitasId: id }, pengguna);
      return NextResponse.json({ ok: true });
    }

    if (pengguna.peran !== "ADMIN" && pengguna.peran !== "OPERATOR") throw new KesalahanOtorisasi(403, "Anda tidak memiliki izin untuk tindakan ini.");
    const id = typeof body.id === "string" ? body.id : "";
    if (!id) throw new Error("ID pengajuan wajib diisi.");

    if (body.aksi === "setujui") {
      const { data, error } = await service.rpc("setujui_pengajuan", { p_id: id, p_oleh: pengguna.userId, p_catatan: typeof body.catatan === "string" ? body.catatan : null });
      if (error) throw new Error(error.message);
      const hasil = Array.isArray(data) ? data[0] : data;
      await catatAktivitas({ aksi: "PENGAJUAN_DISETUJUI", entitas: "pengajuan_izin", entitasId: id, nilaiBaru: { diterapkan: hasil?.diterapkan } }, pengguna);
      await beriTahuPemilik(service, id, "Pengajuan izin disetujui", "Pengajuan Anda disetujui.");
      return NextResponse.json({ data: hasil });
    }

    if (body.aksi === "tolak") {
      const { error } = await service.rpc("tolak_pengajuan", { p_id: id, p_oleh: pengguna.userId, p_catatan: typeof body.catatan === "string" ? body.catatan : "" });
      if (error) throw new Error(error.message);
      await catatAktivitas({ aksi: "PENGAJUAN_DITOLAK", entitas: "pengajuan_izin", entitasId: id }, pengguna);
      await beriTahuPemilik(service, id, "Pengajuan izin ditolak", "Pengajuan Anda ditolak. Periksa catatan peninjau.");
      return NextResponse.json({ ok: true });
    }

    throw new Error("Aksi tidak dikenal.");
  } catch (error) {
    return gagal(error);
  }
}
