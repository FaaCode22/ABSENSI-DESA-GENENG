import { NextRequest, NextResponse } from "next/server";
import { wajibSesi, KesalahanOtorisasi } from "@/lib/auth/pengguna";
import { pastikanAsalSah } from "@/lib/auth/csrf";
import { catatAktivitas } from "@/lib/log/aktivitas";
import { simpanLampiran, buatUrlUnduh } from "@/lib/absen/lampiran";

export const runtime = "nodejs";

function gagal(error: unknown): NextResponse {
  if (error instanceof KesalahanOtorisasi) return NextResponse.json({ error: error.message }, { status: error.status });
  const pesan = error instanceof Error ? error.message : "Permintaan tidak dapat diproses.";
  const status = /tidak memiliki izin/i.test(pesan) ? 403 : /tidak ditemukan/i.test(pesan) ? 404 : 422;
  return NextResponse.json({ error: pesan }, { status });
}

// GET /api/lampiran?id=... -> signed URL pendek setelah cek hak akses.
export async function GET(request: NextRequest) {
  try {
    const pengguna = await wajibSesi();
    const id = request.nextUrl.searchParams.get("id") ?? "";
    if (!id) throw new Error("ID lampiran wajib diisi.");
    const hasil = await buatUrlUnduh(id, pengguna.peran);
    await catatAktivitas({ aksi: "LAMPIRAN_DILIHAT", entitas: "lampiran", entitasId: id }, pengguna);
    return NextResponse.json(hasil, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return gagal(error);
  }
}

// POST /api/lampiran (multipart: berkas, pengajuanId atau agendaId)
export async function POST(request: NextRequest) {
  try {
    await pastikanAsalSah(request);
    const pengguna = await wajibSesi();
    const form = await request.formData();
    const berkas = form.get("berkas");
    if (!(berkas instanceof File)) throw new Error("Berkas wajib diunggah.");
    const pengajuanId = typeof form.get("pengajuanId") === "string" && form.get("pengajuanId") ? String(form.get("pengajuanId")) : null;
    const agendaId = typeof form.get("agendaId") === "string" && form.get("agendaId") ? String(form.get("agendaId")) : null;
    // PIMPINAN tidak boleh mengunggah ke pengajuan.
    if (pengajuanId && pengguna.peran === "PIMPINAN") throw new KesalahanOtorisasi(403, "Pimpinan tidak dapat mengunggah lampiran pengajuan.");
    const buffer = Buffer.from(await berkas.arrayBuffer());
    const meta = await simpanLampiran({ buffer, namaAsli: berkas.name, pengajuanId, agendaId, diunggahOleh: pengguna.userId });
    await catatAktivitas({ aksi: "LAMPIRAN_DIUNGGAH", entitas: "lampiran", entitasId: meta.id, nilaiBaru: { namaAsli: meta.nama_asli, mime: meta.mime, ukuran: meta.ukuran } }, pengguna);
    return NextResponse.json({ data: meta }, { status: 201 });
  } catch (error) {
    return gagal(error);
  }
}
