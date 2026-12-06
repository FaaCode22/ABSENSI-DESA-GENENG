import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const COOKIE_SESSION = "absensi_session";
const DURASI_SESI_DETIK = 60 * 60 * 12;

function secret(): string {
  const value = process.env.AUTH_SECRET;
  if (!value || value.length < 32) throw new Error("AUTH_SECRET wajib diisi dengan minimal 32 karakter.");
  return value;
}

function tanda(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function kredensialAdminValid(username: string, password: string): boolean {
  const usernameBenar = process.env.ADMIN_USERNAME;
  const passwordBenar = process.env.ADMIN_PASSWORD;
  if (!usernameBenar || !passwordBenar) throw new Error("ADMIN_USERNAME dan ADMIN_PASSWORD wajib dikonfigurasi di environment server.");
  const cocokUsername = Buffer.from(username).length === Buffer.from(usernameBenar).length
    && timingSafeEqual(Buffer.from(username), Buffer.from(usernameBenar));
  const cocokPassword = Buffer.from(password).length === Buffer.from(passwordBenar).length
    && timingSafeEqual(Buffer.from(password), Buffer.from(passwordBenar));
  return cocokUsername && cocokPassword;
}

export function buatTokenSesi(): string {
  const payload = Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + DURASI_SESI_DETIK })).toString("base64url");
  return `${payload}.${tanda(payload)}`;
}

export function tokenSesiValid(token: string | undefined): boolean {
  if (!token) return false;
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) return false;
  let provided: Buffer;
  let expected: Buffer;
  try {
    provided = Buffer.from(signature, "base64url");
    expected = Buffer.from(tanda(payload), "base64url");
  } catch {
    return false;
  }
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { exp?: unknown };
    return typeof data.exp === "number" && data.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

export async function sesiAktif(): Promise<boolean> {
  const store = await cookies();
  return tokenSesiValid(store.get(COOKIE_SESSION)?.value);
}
