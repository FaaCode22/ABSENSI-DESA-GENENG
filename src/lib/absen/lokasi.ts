// Perhitungan jarak & validasi koordinat (murni, bisa diuji tanpa server).

export interface Koordinat { lat: number; lng: number; akurasi: number }

export function validKoordinat(lat: unknown, lng: unknown, akurasi: unknown): Koordinat | null {
  const latN = typeof lat === "number" ? lat : Number(lat);
  const lngN = typeof lng === "number" ? lng : Number(lng);
  const akurasiN = typeof akurasi === "number" ? akurasi : Number(akurasi);
  if (!Number.isFinite(latN) || !Number.isFinite(lngN) || !Number.isFinite(akurasiN)) return null;
  if (latN < -90 || latN > 90 || lngN < -180 || lngN > 180 || akurasiN < 0) return null;
  return { lat: latN, lng: lngN, akurasi: akurasiN };
}

// Jarak lingkaran besar (haversine) dalam meter.
export function jarakMeter(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
