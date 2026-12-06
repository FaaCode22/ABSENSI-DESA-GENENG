export type JabatanDesa =
  | "Kepala Desa"
  | "Sekretaris Desa"
  | "Kaur Tata Usaha dan Umum"
  | "Kaur Keuangan"
  | "Kaur Perencanaan"
  | "Kasi Pemerintahan"
  | "Kasi Kesejahteraan"
  | "Kasi Pelayanan"
  | "Kepala Dusun (Kasun)";

const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

// Abstraksi: kontrak umum seluruh perangkat desa, tidak dapat dibuat langsung.
export abstract class PegawaiDesa {
  // Enkapsulasi: identitas hanya dapat dibaca melalui getter.
  private readonly _id: string;
  private _nama: string;
  private _nipd: string;
  private _jabatan: JabatanDesa;

  protected constructor(id: string, nama: string, nipd: string, jabatan: JabatanDesa) {
    if (!id.trim()) throw new Error("ID perangkat desa wajib diisi.");
    if (!nama.trim()) throw new Error("Nama perangkat desa wajib diisi.");
    if (!/^\d{6,30}$/.test(nipd)) throw new Error("NIPD harus berisi 6 sampai 30 angka.");
    this._id = id.trim();
    this._nama = nama.trim();
    this._nipd = nipd;
    this._jabatan = jabatan;
  }

  get id(): string { return this._id; }
  get nama(): string { return this._nama; }
  get nipd(): string { return this._nipd; }
  get jabatan(): JabatanDesa { return this._jabatan; }

  perbaruiProfil(nama: string, nipd: string, jabatan: JabatanDesa): void {
    if (!nama.trim()) throw new Error("Nama perangkat desa wajib diisi.");
    if (!/^\d{6,30}$/.test(nipd)) throw new Error("NIPD harus berisi 6 sampai 30 angka.");
    this._nama = nama.trim();
    this._nipd = nipd;
    this._jabatan = jabatan;
  }
  // Polimorfisme: setiap turunan menentukan evaluasi jam masuknya sendiri.
  abstract evaluasiJamMasuk(jamMasuk: string): "Hadir" | "Terlambat";
  abstract getKategoriTugas(): string;

  protected nilaiKeterlambatan(jamMasuk: string, batas: string): "Hadir" | "Terlambat" {
    if (!TIME_PATTERN.test(jamMasuk)) throw new Error("Jam masuk harus menggunakan format HH:mm yang valid.");
    return jamMasuk <= batas ? "Hadir" : "Terlambat";
  }

  toJSON(): Record<string, string> {
    return { id: this.id, nama: this.nama, nipd: this.nipd, jabatan: this.jabatan, kategori: this.getKategoriTugas() };
  }
}

// Inheritance: perangkat struktural mewarisi identitas dan validasi pegawai desa.
export class PerangkatStruktural extends PegawaiDesa {
  constructor(id: string, nama: string, nipd: string, jabatan: JabatanDesa) {
    super(id, nama, nipd, jabatan);
  }

  // Implementasi polimorfik dengan batas masuk pukul 08.00.
  evaluasiJamMasuk(jamMasuk: string): "Hadir" | "Terlambat" {
    return this.nilaiKeterlambatan(jamMasuk, "08:00");
  }

  getKategoriTugas(): string { return "Struktural"; }
}

// Inheritance dan polymorphism untuk aturan serta kategori tugas kewilayahan.
export class KepalaDusun extends PegawaiDesa {
  constructor(id: string, nama: string, nipd: string, jabatan: JabatanDesa) {
    super(id, nama, nipd, jabatan);
  }

  evaluasiJamMasuk(jamMasuk: string): "Hadir" | "Terlambat" {
    return this.nilaiKeterlambatan(jamMasuk, "08:00");
  }

  getKategoriTugas(): string { return "Kewilayahan"; }
}

// Factory mengabstraksikan pemilihan subclass dari jabatan pegawai.
export function buatPegawai(data: { id: string; nama: string; nipd: string; jabatan: JabatanDesa }): PegawaiDesa {
  return data.jabatan === "Kepala Dusun (Kasun)"
    ? new KepalaDusun(data.id, data.nama, data.nipd, data.jabatan)
    : new PerangkatStruktural(data.id, data.nama, data.nipd, data.jabatan);
}
