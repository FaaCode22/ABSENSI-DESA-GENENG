import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { tanggalHariIniWIB } from "@/lib/waktu";

// Token QR harian tanpa simpan: HMAC(tanggal WIB + window). Hanya server yang tahu rahasianya.
export const INTERVAL_QR_DETIK_DEFAULT = 60;

function rahasia(): string {
  const nilai = process.env.QR_SECRET;
  if (!nilai || nilai.length < 32) throw new Error("QR_SECRET wajib diisi minimal 32 karakter acak.");
  return nilai;
}

function indexWindow(intervalDetik: number, waktu = Date.now()): number {
  return Math.floor(waktu / 1000 / intervalDetik);
}

function tanda(tanggal: string, window: number): string {
  return createHmac("sha256", rahasia()).update(`${tanggal}:${window}`).digest("base64url");
}

export function buatTokenQr(intervalDetik = INTERVAL_QR_DETIK_DEFAULT): { token: string; sisaDetik: number } {
  const window = indexWindow(intervalDetik);
  const sisaDetik = intervalDetik - (Math.floor(Date.now() / 1000) % intervalDetik);
  return { token: tanda(tanggalHariIniWIB(), window), sisaDetik };
}

// Terima window saat ini dan satu window sebelumnya (toleransi ±1).
export function tokenQrValid(token: string | undefined, intervalDetik = INTERVAL_QR_DETIK_DEFAULT): boolean {
  if (!token) return false;
  const tanggal = tanggalHariIniWIB();
  const sekarang = indexWindow(intervalDetik);
  for (const window of [sekarang, sekarang - 1]) {
    const diharapkan = Buffer.from(tanda(tanggal, window));
    const diberikan = Buffer.from(token);
    if (diberikan.length === diharapkan.length && timingSafeEqual(diberikan, diharapkan)) return true;
  }
  return false;
}
