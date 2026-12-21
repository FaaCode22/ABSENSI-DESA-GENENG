import "server-only";

// Sumber waktu tunggal untuk logika bisnis.
// Selalu pakai waktu server dalam zona Asia/Jakarta (WIB), bukan jam browser.

export const ZONA_WAKTU = "Asia/Jakarta";

function bagianWIB(waktu: Date): { tanggal: string; jam: string } {
  const formatTanggal = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA_WAKTU, year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(waktu);
  const nilai = (jenis: string) => formatTanggal.find((bagian) => bagian.type === jenis)?.value ?? "";
  const formatJam = new Intl.DateTimeFormat("en-GB", {
    timeZone: ZONA_WAKTU, hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(waktu);
  const nilaiJam = (jenis: string) => formatJam.find((bagian) => bagian.type === jenis)?.value ?? "00";
  return {
    tanggal: `${nilai("year")}-${nilai("month")}-${nilai("day")}`,
    jam: `${nilaiJam("hour")}:${nilaiJam("minute")}`,
  };
}

export function sekarangWIB(): { tanggal: string; jam: string } {
  return bagianWIB(new Date());
}

export function tanggalHariIniWIB(): string {
  return bagianWIB(new Date()).tanggal;
}

export function jamSekarangWIB(): string {
  return bagianWIB(new Date()).jam;
}

export function formatTanggalIndonesia(tanggal: string): string {
  return new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: ZONA_WAKTU })
    .format(new Date(`${tanggal}T12:00:00+07:00`));
}
