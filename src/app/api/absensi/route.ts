import { NextRequest, NextResponse } from "next/server";
import { STATUS_ABSENSI, type StatusAbsensi } from "@/domain/CatatanAbsensi";
import { RepositoryAbsensi } from "@/repositories/RepositoryAbsensi";
import { LayananAbsensi } from "@/services/LayananAbsensi";
import { wajibAkses, KesalahanOtorisasi } from "@/lib/auth/pengguna";
import { pastikanAsalSah } from "@/lib/auth/csrf";
import { catatAktivitas } from "@/lib/log/aktivitas";

export const runtime = "nodejs";
const layanan = new LayananAbsensi(new RepositoryAbsensi());

function ringkasCatatan(catatan: { id: string; tanggal: string; status: string }) {
  return { id: catatan.id, tanggal: catatan.tanggal, status: catatan.status };
}

export async function GET(request: NextRequest) {
  try {
    await wajibAkses("api:absensi:baca");
    await layanan.pastikanSeedPegawai();
    const params = request.nextUrl.searchParams;
    const tanggal = params.get("tanggal");
    const status = params.get("status");
    const filter = { tanggal: tanggal || undefined, status: status || undefined, pencarian: params.get("q") || undefined };
    if (tanggal) await layanan.tandaiAlphaOtomatis(tanggal);
    const summary = tanggal ? await layanan.buatRingkasanHarian(tanggal) : null;
    const [employees, records] = await Promise.all([layanan.ambilSemuaPegawai(), layanan.ambilRiwayatAbsensi(filter)]);
    return NextResponse.json({ pegawai: employees.map((entry) => entry.toJSON()), absensi: records.map((entry) => entry.toJSON()), ringkasan: summary ? { jumlah: summary.jumlah, totalPegawai: summary.totalPegawai, belumAbsen: summary.belumAbsen } : null });
  } catch (error) {
    if (error instanceof KesalahanOtorisasi) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Data absensi tidak dapat dimuat." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await pastikanAsalSah(request);
    const pengguna = await wajibAkses("api:absensi:tulis");
    const body = await request.json() as Record<string, unknown>;
    if (typeof body.pegawaiId !== "string" || typeof body.tanggal !== "string") throw new Error("Perangkat desa dan tanggal wajib dipilih.");
    if (body.aksi === "pulang") {
      if (typeof body.catatanId !== "string" || typeof body.jamPulang !== "string") throw new Error("ID catatan dan jam pulang wajib diisi.");
      const lama = (await layanan.ambilRiwayatAbsensi()).find((entry) => entry.id === body.catatanId);
      const hasil = await layanan.catatPulang(body.catatanId, body.jamPulang, pengguna.userId);
      await catatAktivitas({ aksi: "ABSENSI_DIUBAH", entitas: "absensi_harian", entitasId: body.catatanId, nilaiLama: lama?.toJSON(), nilaiBaru: hasil.toJSON() }, pengguna);
      return NextResponse.json({ data: hasil.toJSON() });
    }
    if (body.aksi === "ubah-status") {
      if (typeof body.catatanId !== "string" || typeof body.status !== "string" || !STATUS_ABSENSI.includes(body.status as StatusAbsensi)) {
        throw new Error("Catatan dan status baru wajib dipilih.");
      }
      const lama = (await layanan.ambilRiwayatAbsensi()).find((entry) => entry.id === body.catatanId);
      const hasil = await layanan.perbaruiStatusAbsensi(body.catatanId, body.status as StatusAbsensi, typeof body.keterangan === "string" ? body.keterangan : "", pengguna.userId);
      await catatAktivitas({ aksi: "ABSENSI_DIUBAH", entitas: "absensi_harian", entitasId: body.catatanId, nilaiLama: lama?.toJSON(), nilaiBaru: hasil.toJSON() }, pengguna);
      return NextResponse.json({ data: hasil.toJSON() });
    }
    if (body.status && STATUS_ABSENSI.includes(body.status as StatusAbsensi) && body.status !== "Hadir" && body.status !== "Terlambat") {
      const hasil = await layanan.catatStatusKhusus(body.pegawaiId, body.tanggal, body.status as StatusAbsensi, typeof body.keterangan === "string" ? body.keterangan : "", pengguna.userId);
      await catatAktivitas({ aksi: "ABSENSI_DIBUAT", entitas: "absensi_harian", entitasId: hasil.id, nilaiBaru: hasil.toJSON() }, pengguna);
      return NextResponse.json({ data: hasil.toJSON() }, { status: 201 });
    }
    if (typeof body.jamMasuk !== "string") throw new Error("Jam masuk wajib diisi.");
    const hasil = await layanan.catatMasuk(body.pegawaiId, body.tanggal, body.jamMasuk, pengguna.userId);
    await catatAktivitas({ aksi: "ABSENSI_DIBUAT", entitas: "absensi_harian", entitasId: hasil.id, nilaiBaru: hasil.toJSON() }, pengguna);
    return NextResponse.json({ data: hasil.toJSON() }, { status: 201 });
  } catch (error) {
    if (error instanceof KesalahanOtorisasi) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: error instanceof Error ? error.message : "Permintaan tidak dapat diproses." }, { status: 400 });
  }
}
