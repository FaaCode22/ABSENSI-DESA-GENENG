import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { wajibAkses, KesalahanOtorisasi } from "@/lib/auth/pengguna";
import { ambilPengaturanAbsen } from "@/lib/absen/aturan";
import { buatTokenQr } from "@/lib/absen/qr";

export const runtime = "nodejs";

// Token QR berputar untuk layar balai desa. Hanya ADMIN/OPERATOR.
// QR dirender di server agar rahasia tidak pernah dikirim ke klien.
export async function GET(request: NextRequest) {
  try {
    await wajibAkses("api:absensi:tulis");
    const pengaturan = await ambilPengaturanAbsen();
    const { token, sisaDetik } = buatTokenQr(pengaturan.qrIntervalDetik);
    const asal = process.env.APP_URL ?? request.nextUrl.origin;
    const url = `${asal.replace(/\/$/, "")}/absen?t=${encodeURIComponent(token)}`;
    const dataUrl = await QRCode.toDataURL(url, { margin: 1, width: 480, errorCorrectionLevel: "M" });
    return NextResponse.json({ token, sisaDetik, intervalDetik: pengaturan.qrIntervalDetik, dataUrl }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof KesalahanOtorisasi) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Token QR tidak dapat dibuat." }, { status: 500 });
  }
}
