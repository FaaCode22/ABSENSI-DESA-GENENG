export const SEMUA_PERAN = ["ADMIN", "OPERATOR", "PIMPINAN", "PEGAWAI"] as const;
export type Peran = (typeof SEMUA_PERAN)[number];

export const LABEL_PERAN: Record<Peran, string> = {
  ADMIN: "Administrator",
  OPERATOR: "Operator",
  PIMPINAN: "Pimpinan",
  PEGAWAI: "Pegawai",
};

// Daftar sumber daya yang dilindungi. Satu entri = satu kelompok akses.
export type SumberDaya =
  | "halaman:dashboard"
  | "halaman:rekap"
  | "halaman:pegawai"
  | "halaman:pengguna"
  | "halaman:log"
  | "halaman:profil"
  | "api:absensi:baca"
  | "api:absensi:tulis"
  | "api:pegawai:kelola"
  | "api:rekap:baca"
  | "api:pengguna:kelola"
  | "api:log:baca";

// Matriks hak akses. PEGAWAI hanya /profil pada tahap ini.
const HAK: Record<SumberDaya, readonly Peran[]> = {
  "halaman:dashboard": ["ADMIN", "OPERATOR", "PIMPINAN"],
  "halaman:rekap": ["ADMIN", "OPERATOR", "PIMPINAN"],
  "halaman:pegawai": ["ADMIN", "OPERATOR", "PIMPINAN"],
  "halaman:pengguna": ["ADMIN"],
  "halaman:log": ["ADMIN"],
  "halaman:profil": ["ADMIN", "OPERATOR", "PIMPINAN", "PEGAWAI"],
  "api:absensi:baca": ["ADMIN", "OPERATOR", "PIMPINAN"],
  "api:absensi:tulis": ["ADMIN", "OPERATOR"],
  "api:pegawai:kelola": ["ADMIN", "OPERATOR"],
  "api:rekap:baca": ["ADMIN", "OPERATOR", "PIMPINAN"],
  "api:pengguna:kelola": ["ADMIN"],
  "api:log:baca": ["ADMIN"],
};

export function peranBoleh(peran: Peran, sumber: SumberDaya): boolean {
  return HAK[sumber].includes(peran);
}

export function peranDiizinkan(sumber: SumberDaya): readonly Peran[] {
  return HAK[sumber];
}

export class KesalahanOtorisasi extends Error {
  status: 401 | 403;
  constructor(status: 401 | 403, message: string) {
    super(message);
    this.name = "KesalahanOtorisasi";
    this.status = status;
  }
}

// Guard murni (tanpa I/O) agar mudah diuji: lempar 403 bila peran tidak berhak.
export function pastikanAkses(peran: Peran, sumber: SumberDaya): void {
  if (!peranBoleh(peran, sumber)) {
    throw new KesalahanOtorisasi(403, "Anda tidak memiliki izin untuk tindakan ini.");
  }
}
