export type JabatanDesa =
  | "Sekretaris Desa"
  | "Kaur Keuangan"
  | "Kaur Umum dan Perencanaan"
  | "Kasi Pemerintahan"
  | "Kasi Pelayanan"
  | "Kepala Dusun I"
  | "Kepala Dusun II"
  | "Kepala Dusun III";

const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export abstract class PegawaiDesa {
  private readonly _id: string;
  private readonly _nama: string;
  private readonly _nipd: string;
  private readonly _jabatan: JabatanDesa;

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

export class PerangkatStruktural extends PegawaiDesa {
  constructor(id: string, nama: string, nipd: string, jabatan: JabatanDesa) {
    super(id, nama, nipd, jabatan);
  }

  evaluasiJamMasuk(jamMasuk: string): "Hadir" | "Terlambat" {
    return this.nilaiKeterlambatan(jamMasuk, "08:00");
  }

  getKategoriTugas(): string { return "Struktural"; }
}

export class KepalaDusun extends PegawaiDesa {
  constructor(id: string, nama: string, nipd: string, jabatan: JabatanDesa) {
    super(id, nama, nipd, jabatan);
  }

  evaluasiJamMasuk(jamMasuk: string): "Hadir" | "Terlambat" {
    return this.nilaiKeterlambatan(jamMasuk, "08:00");
  }

  getKategoriTugas(): string { return `Kewilayahan · ${this.jabatan.replace("Kepala ", "").replace("Dusun ", "Dusun ")}`; }
}

export function buatPegawai(data: { id: string; nama: string; nipd: string; jabatan: JabatanDesa }): PegawaiDesa {
  return data.jabatan.startsWith("Kepala Dusun")
    ? new KepalaDusun(data.id, data.nama, data.nipd, data.jabatan)
    : new PerangkatStruktural(data.id, data.nama, data.nipd, data.jabatan);
}
