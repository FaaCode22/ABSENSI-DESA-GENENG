import { NextRequest, NextResponse } from "next/server";
import { RepositoryAbsensi } from "@/repositories/RepositoryAbsensi";
import { LayananAbsensi } from "@/services/LayananAbsensi";
import { wajibAkses, KesalahanOtorisasi } from "@/lib/auth/pengguna";
import { catatAktivitas } from "@/lib/log/aktivitas";
import { validasiRentang } from "@/lib/laporan/rekap";
import { ambilIdentitasLaporan } from "@/lib/laporan/identitas";
import { buatPdfBulanan, buatPdfPegawai } from "@/lib/laporan/pdfLaporan";
import { sekarangWIB } from "@/lib/waktu";

export const runtime = "nodejs";

const layanan = new LayananAbsensi(new RepositoryAbsensi());

export async function GET(request: NextRequest) {
  try {
    const pengguna = await wajibAkses("api:rekap:baca");
    const params = request.nextUrl.searchParams;
    const jenis = params.get("jenis") || "bulanan";
    const dari = params.get("dari") || "";
    const sampai = params.get("sampai") || "";
    validasiRentang(dari, sampai);
    const jabatan = params.get("jabatan") ? params.get("jabatan")!.split(",").filter(Boolean) : undefined;
    const termasukNonaktif = params.get("termasukNonaktif") === "1";
    const pegawaiId = params.get("pegawaiId") || undefined;
    const waktuCetak = `${sekarangWIB().tanggal} ${sekarangWIB().jam}`;
    const tanggalFinal = await layanan.tanggalFinal();
    const identitas = await ambilIdentitasLaporan(pengguna.nama, dari, sampai, waktuCetak, tanggalFinal);

    let buffer: Buffer;
    let label = jenis;
    if (jenis === "pegawai" && pegawaiId) {
      const [ringkas, detail] = await Promise.all([
        layanan.rekapPegawai(dari, sampai, jabatan, pegawaiId, termasukNonaktif),
        layanan.rekapDetail(pegawaiId, dari, sampai),
      ]);
      const orang = ringkas[0];
      buffer = await buatPdfPegawai(identitas, (orang?.nama as string) ?? "Pegawai", (orang?.jabatan as string) ?? "", detail as unknown as { tanggal: string; kode: string; status: string | null; jam_masuk: string | null; jam_pulang: string | null; menit_terlambat: number | null; keterangan: string }[]);
      label = `pegawai-${pegawaiId}`;
    } else {
      const bulanDari = dari.slice(0, 7);
      const [tahunStr, bulanStr] = bulanDari.split("-");
      const [pegawai, matriks] = await Promise.all([
        layanan.rekapPegawai(dari, sampai, jabatan, pegawaiId, termasukNonaktif),
        layanan.rekapMatriks(Number(tahunStr), Number(bulanStr), jabatan),
      ]);
      buffer = await buatPdfBulanan(identitas, pegawai as unknown as Parameters<typeof buatPdfBulanan>[1], matriks as unknown as Parameters<typeof buatPdfBulanan>[2]);
    }

    await catatAktivitas({ aksi: "LAPORAN_DIUNDUH", entitas: "laporan", nilaiBaru: { format: "pdf", jenis, dari, sampai, jabatan } }, pengguna);
    const namaBerkas = `laporan-kehadiran-${label}-${dari}-${sampai}.pdf`.replace(/[^a-zA-Z0-9.-]/g, "-");
    const inline = params.get("inline") === "1";
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${namaBerkas}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    if (error instanceof KesalahanOtorisasi) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[laporan/pdf]", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Laporan PDF tidak dapat dibuat." }, { status: 400 });
  }
}
