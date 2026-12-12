import { NextRequest, NextResponse } from "next/server";
import { RepositoryAbsensi } from "@/repositories/RepositoryAbsensi";
import { LayananAbsensi } from "@/services/LayananAbsensi";
import { wajibAkses, KesalahanOtorisasi } from "@/lib/auth/pengguna";

export const runtime = "nodejs";
const layanan = new LayananAbsensi(new RepositoryAbsensi());

export async function GET(request: NextRequest) {
  try {
    await wajibAkses("api:rekap:baca");
    const params = request.nextUrl.searchParams;
    const filter = { tanggal: params.get("tanggal") || undefined, dari: params.get("dari") || undefined, sampai: params.get("sampai") || undefined };
    if (params.get("format") === "csv") {
      const csv = await layanan.eksporCSV(filter);
      return new NextResponse(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="laporan-absensi-${filter.tanggal ?? filter.dari ?? "semua"}.csv"` } });
    }
    return NextResponse.json(filter.tanggal ? await layanan.buatRingkasanHarian(filter.tanggal) : await layanan.ambilRiwayatAbsensi(filter));
  } catch (error) {
    if (error instanceof KesalahanOtorisasi) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Laporan absensi tidak dapat dibuat." }, { status: 500 });
  }
}
