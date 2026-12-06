import { NextRequest, NextResponse } from "next/server";
import { STATUS_ABSENSI, type StatusAbsensi } from "@/domain/CatatanAbsensi";
import { RepositoryAbsensi } from "@/repositories/RepositoryAbsensi";
import { LayananAbsensi } from "@/services/LayananAbsensi";

export const runtime = "nodejs";
const layanan = new LayananAbsensi(new RepositoryAbsensi());
const repository = new RepositoryAbsensi();

export async function GET(request: NextRequest) {
  try {
    await layanan.pastikanSeedPegawai();
    const params = request.nextUrl.searchParams;
    const tanggal = params.get("tanggal");
    const status = params.get("status");
    const filter = { tanggal: tanggal || undefined, status: status || undefined, pencarian: params.get("q") || undefined };
    if (tanggal) await layanan.tandaiAlphaOtomatis(tanggal);
    const summary = tanggal ? await layanan.buatRingkasanHarian(tanggal) : null;
    const [employees, records] = await Promise.all([layanan.ambilSemuaPegawai(), layanan.ambilRiwayatAbsensi(filter)]);
    return NextResponse.json({ pegawai: employees.map((entry) => entry.toJSON()), absensi: records.map((entry) => entry.toJSON()), ringkasan: summary ? { jumlah: summary.jumlah, totalPegawai: summary.totalPegawai, belumAbsen: summary.belumAbsen } : null });
  } catch {
    return NextResponse.json({ error: "Data absensi tidak dapat dimuat." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as Record<string, unknown>;
    if (typeof body.pegawaiId !== "string" || typeof body.tanggal !== "string") throw new Error("Perangkat desa dan tanggal wajib dipilih.");
    if (body.aksi === "pulang") {
      if (typeof body.catatanId !== "string" || typeof body.jamPulang !== "string") throw new Error("ID catatan dan jam pulang wajib diisi.");
      return NextResponse.json({ data: (await layanan.catatPulang(body.catatanId, body.jamPulang)).toJSON() });
    }
    if (body.aksi === "ubah-status") {
      if (typeof body.catatanId !== "string" || typeof body.status !== "string" || !STATUS_ABSENSI.includes(body.status as StatusAbsensi)) {
        throw new Error("Catatan dan status baru wajib dipilih.");
      }
      return NextResponse.json({ data: (await layanan.perbaruiStatusAbsensi(body.catatanId, body.status as StatusAbsensi, typeof body.keterangan === "string" ? body.keterangan : "")).toJSON() });
    }
    if (body.status && STATUS_ABSENSI.includes(body.status as StatusAbsensi) && body.status !== "Hadir" && body.status !== "Terlambat") {
      return NextResponse.json({ data: (await layanan.catatStatusKhusus(body.pegawaiId, body.tanggal, body.status as StatusAbsensi, typeof body.keterangan === "string" ? body.keterangan : "")).toJSON() }, { status: 201 });
    }
    if (typeof body.jamMasuk !== "string") throw new Error("Jam masuk wajib diisi.");
    return NextResponse.json({ data: (await layanan.catatMasuk(body.pegawaiId, body.tanggal, body.jamMasuk)).toJSON() }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Permintaan tidak dapat diproses." }, { status: 400 });
  }
}
