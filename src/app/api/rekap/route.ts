import { NextRequest, NextResponse } from "next/server";
import { RepositoryAbsensi } from "@/repositories/RepositoryAbsensi";
import { LayananAbsensi } from "@/services/LayananAbsensi";
import { wajibAkses, KesalahanOtorisasi } from "@/lib/auth/pengguna";
import { tanggalHariIniWIB } from "@/lib/waktu";
import { validasiRentang } from "@/lib/laporan/rekap";

export const runtime = "nodejs";
const layanan = new LayananAbsensi(new RepositoryAbsensi());

export async function GET(request: NextRequest) {
  try {
    await wajibAkses("api:rekap:baca");
    const params = request.nextUrl.searchParams;
    const dari = params.get("dari") || "";
    const sampai = params.get("sampai") || "";
    const jenis = params.get("jenis") || "pegawai";
    const pegawaiId = params.get("pegawaiId") || undefined;
    const jabatan = params.get("jabatan") ? params.get("jabatan")!.split(",").filter(Boolean) : undefined;
    const termasukNonaktif = params.get("termasukNonaktif") === "1";

    if (jenis === "ringkasan-harian") {
      validasiRentang(dari, sampai);
      const jabatanFilter = jabatan;
      return NextResponse.json(await layanan.rekapHarian(dari, sampai, jabatanFilter));
    }
    if (jenis === "tahunan") {
      const tahun = Number(params.get("tahun") || tanggalHariIniWIB().slice(0, 4));
      if (!Number.isInteger(tahun) || tahun < 2000 || tahun > 2100) throw new Error("Tahun tidak valid.");
      return NextResponse.json(await layanan.rekapTahunan(tahun, jabatan));
    }
    if (jenis === "matriks") {
      const bulan = params.get("bulan") || tanggalHariIniWIB().slice(0, 7);
      const [tahunStr, bulanStr] = bulan.split("-");
      const tahun = Number(tahunStr), bulanNum = Number(bulanStr);
      if (!Number.isInteger(tahun) || !Number.isInteger(bulanNum) || bulanNum < 1 || bulanNum > 12) throw new Error("Bulan tidak valid.");
      return NextResponse.json(await layanan.rekapMatriks(tahun, bulanNum, jabatan));
    }
    if (jenis === "detail") {
      if (!pegawaiId) throw new Error("Pilih pegawai untuk detail.");
      validasiRentang(dari, sampai);
      return NextResponse.json(await layanan.rekapDetail(pegawaiId, dari, sampai));
    }

    validasiRentang(dari, sampai);
    const [pegawai, harian] = await Promise.all([
      layanan.rekapPegawai(dari, sampai, jabatan, pegawaiId, termasukNonaktif),
      layanan.rekapHarian(dari, sampai, jabatan),
    ]);
    return NextResponse.json({ pegawai, harian, dari, sampai });
  } catch (error) {
    if (error instanceof KesalahanOtorisasi) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[api/rekap]", request.nextUrl.search, error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Laporan absensi tidak dapat dibuat." }, { status: 400 });
  }
}
