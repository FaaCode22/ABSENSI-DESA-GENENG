import { createHash, randomInt, timingSafeEqual } from "node:crypto";

// PIN kiosk: 6 digit, disimpan sebagai hash SHA-256 bergaram statis aplikasi.
// PIN mentah tidak pernah disimpan, dicatat, atau dikirim balik ke klien.
function hashPin(nipd: string, pin: string): string {
  return createHash("sha256").update(`${nipd}:${pin}`).digest("hex");
}

const POLA_LEMAH = [/^(\d)\1{5}$/, /^012345$/, /^123456$/, /^654321$/, /^987654$/];

export function pinLemah(pin: string): boolean {
  if (!/^\d{6}$/.test(pin)) return true;
  return POLA_LEMAH.some((pola) => pola.test(pin));
}

export function pinAcak(): string {
  for (;;) {
    const pin = String(randomInt(0, 1_000_000)).padStart(6, "0");
    if (!pinLemah(pin)) return pin;
  }
}

export function buatHashPin(nipd: string, pin: string): string {
  if (pinLemah(pin)) throw new Error("PIN tidak boleh pola mudah (6 digit angka, bukan angka berulang/berurutan).");
  return hashPin(nipd, pin);
}

export function pinCocok(nipd: string, pin: string, hash: string): boolean {
  if (!/^\d{6}$/.test(pin)) return false;
  const dihitung = Buffer.from(hashPin(nipd, pin));
  const tersimpan = Buffer.from(hash);
  return dihitung.length === tersimpan.length && timingSafeEqual(dihitung, tersimpan);
}
