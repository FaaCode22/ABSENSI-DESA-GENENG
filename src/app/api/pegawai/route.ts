import { NextRequest, NextResponse } from "next/server";
import { LayananAbsensi } from "@/services/LayananAbsensi";
import { RepositoryAbsensi, isJabatanDesa } from "@/repositories/RepositoryAbsensi";
import type { JabatanDesa } from "@/domain/PegawaiDesa";

export const runtime = "nodejs";
const layanan = new LayananAbsensi(new RepositoryAbsensi());

export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as Record<string, unknown>;
    if (typeof body.nama !== "string" || typeof body.nipd !== "string" || !isJabatanDesa(body.jabatan)) {
      throw new Error("Nama, NIPD, dan jabatan pegawai wajib diisi dengan benar.");
    }
    const pegawai = await layanan.tambahPegawai({ nama: body.nama, nipd: body.nipd, jabatan: body.jabatan as JabatanDesa });
    return NextResponse.json({ data: pegawai.toJSON() }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Pegawai tidak dapat ditambahkan." }, { status: 400 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json() as Record<string, unknown>;
    if (typeof body.id !== "string" || typeof body.nama !== "string" || typeof body.nipd !== "string" || !isJabatanDesa(body.jabatan)) {
      throw new Error("ID, nama, NIPD, dan jabatan pegawai wajib diisi dengan benar.");
    }
    const pegawai = await layanan.perbaruiPegawai(body.id, { nama: body.nama, nipd: body.nipd, jabatan: body.jabatan as JabatanDesa });
    return NextResponse.json({ data: pegawai.toJSON() });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Data pegawai tidak dapat diperbarui." }, { status: 400 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const id = request.nextUrl.searchParams.get("id");
    if (!id) throw new Error("ID pegawai wajib disertakan.");
    const hasil = await layanan.hapusPegawai(id);
    return NextResponse.json({ ok: true, ...hasil });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Pegawai tidak dapat dihapus." }, { status: 400 });
  }
}
