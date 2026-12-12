import { NextRequest, NextResponse } from "next/server";
import { LayananAbsensi } from "@/services/LayananAbsensi";
import { RepositoryAbsensi, isJabatanDesa } from "@/repositories/RepositoryAbsensi";
import type { JabatanDesa } from "@/domain/PegawaiDesa";
import { wajibAkses, KesalahanOtorisasi } from "@/lib/auth/pengguna";
import { pastikanAsalSah } from "@/lib/auth/csrf";
import { catatAktivitas } from "@/lib/log/aktivitas";

export const runtime = "nodejs";
const layanan = new LayananAbsensi(new RepositoryAbsensi());

function gagal(error: unknown): NextResponse {
  if (error instanceof KesalahanOtorisasi) return NextResponse.json({ error: error.message }, { status: error.status });
  return NextResponse.json({ error: error instanceof Error ? error.message : "Permintaan tidak dapat diproses." }, { status: 400 });
}

export async function GET() {
  try {
    await wajibAkses("api:pegawai:kelola");
    const pegawai = await layanan.ambilSemuaPegawai();
    return NextResponse.json({ data: pegawai.map((entry) => entry.toJSON()) });
  } catch (error) {
    return gagal(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await pastikanAsalSah(request);
    const pengguna = await wajibAkses("api:pegawai:kelola");
    const body = await request.json() as Record<string, unknown>;
    if (typeof body.nama !== "string" || typeof body.nipd !== "string" || !isJabatanDesa(body.jabatan)) {
      throw new Error("Nama, NIPD, dan jabatan pegawai wajib diisi dengan benar.");
    }
    const pegawai = await layanan.tambahPegawai({ nama: body.nama, nipd: body.nipd, jabatan: body.jabatan as JabatanDesa });
    await catatAktivitas({ aksi: "PEGAWAI_DIBUAT", entitas: "pegawai_desa", entitasId: pegawai.id, nilaiBaru: pegawai.toJSON() }, pengguna);
    return NextResponse.json({ data: pegawai.toJSON() }, { status: 201 });
  } catch (error) {
    return gagal(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    await pastikanAsalSah(request);
    const pengguna = await wajibAkses("api:pegawai:kelola");
    const body = await request.json() as Record<string, unknown>;
    if (typeof body.id !== "string" || typeof body.nama !== "string" || typeof body.nipd !== "string" || !isJabatanDesa(body.jabatan)) {
      throw new Error("ID, nama, NIPD, dan jabatan pegawai wajib diisi dengan benar.");
    }
    const lama = (await layanan.ambilSemuaPegawai()).find((entry) => entry.id === body.id)?.toJSON();
    const pegawai = await layanan.perbaruiPegawai(body.id, { nama: body.nama, nipd: body.nipd, jabatan: body.jabatan as JabatanDesa });
    await catatAktivitas({ aksi: "PEGAWAI_DIUBAH", entitas: "pegawai_desa", entitasId: pegawai.id, nilaiLama: lama, nilaiBaru: pegawai.toJSON() }, pengguna);
    return NextResponse.json({ data: pegawai.toJSON() });
  } catch (error) {
    return gagal(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await pastikanAsalSah(request);
    const pengguna = await wajibAkses("api:pegawai:kelola");
    const id = request.nextUrl.searchParams.get("id");
    if (!id) throw new Error("ID pegawai wajib disertakan.");
    const lama = (await layanan.ambilSemuaPegawai()).find((entry) => entry.id === id)?.toJSON();
    const hasil = await layanan.hapusPegawai(id);
    await catatAktivitas({ aksi: lambangAksiHapus(hasil.dinonaktifkan), entitas: "pegawai_desa", entitasId: id, nilaiLama: lama, nilaiBaru: hasil }, pengguna);
    return NextResponse.json({ ok: true, ...hasil });
  } catch (error) {
    return gagal(error);
  }
}

function lambangAksiHapus(dinonaktifkan: boolean): string {
  return dinonaktifkan ? "PEGAWAI_DINONAKTIFKAN" : "PEGAWAI_DIHAPUS";
}
