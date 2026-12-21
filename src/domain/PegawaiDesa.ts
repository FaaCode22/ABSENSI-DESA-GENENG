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
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export interface DataProfilPegawai {
  dusun?: string;
  tanggalMulai?: string;
  tanggalBerhenti?: string;
}

function validasiPeriodeTugas(tanggalMulai?: string, tanggalBerhenti?: string): void {
  if (tanggalMulai && (!DATE_PATTERN.test(tanggalMulai) || Number.isNaN(Date.parse(`${tanggalMulai}T00:00:00Z`)))) {
    throw new Error("Tanggal mulai tugas harus menggunakan format YYYY-MM-DD yang valid.");
  }
  if (tanggalBerhenti && (!DATE_PATTERN.test(tanggalBerhenti) || Number.isNaN(Date.parse(`${tanggalBerhenti}T00:00:00Z`)))) {
    throw new Error("Tanggal berhenti tugas harus menggunakan format YYYY-MM-DD yang valid.");
  }
  if (tanggalMulai && tanggalBerhenti && tanggalBerhenti < tanggalMulai) {
    throw new Error("Tanggal berhenti tidak boleh lebih awal dari tanggal mulai tugas.");
  }
}

// Abstraksi: kontrak umum seluruh perangkat desa, tidak dapat dibuat langsung.
export abstract class PegawaiDesa {
  // Enkapsulasi: identitas hanya dapat dibaca melalui getter.
  private readonly _id: string;
  private _nama: string;
  private _nipd: string;
  private _jabatan: JabatanDesa;
  private _dusun?: string;
  private _tanggalMulai?: string;
  private _tanggalBerhenti?: string;

  protected constructor(id: string, nama: string, nipd: string, jabatan: JabatanDesa, data: DataProfilPegawai = {}) {
    if (!id.trim()) throw new Error("ID perangkat desa wajib diisi.");
    if (!nama.trim()) throw new Error("Nama perangkat desa wajib diisi.");
    if (!/^\d{6,30}$/.test(nipd)) throw new Error("NIPD harus berisi 6 sampai 30 angka.");
    validasiPeriodeTugas(data.tanggalMulai, data.tanggalBerhenti);
    this._id = id.trim();
    this._nama = nama.trim();
    this._nipd = nipd;
    this._jabatan = jabatan;
    this._dusun = data.dusun?.trim() || undefined;
    this._tanggalMulai = data.tanggalMulai || undefined;
    this._tanggalBerhenti = data.tanggalBerhenti || undefined;
  }

  get id(): string { return this._id; }
  get nama(): string { return this._nama; }
  get nipd(): string { return this._nipd; }
  get jabatan(): JabatanDesa { return this._jabatan; }
  get dusun(): string | undefined { return this._dusun; }
  get tanggalMulai(): string | undefined { return this._tanggalMulai; }
  get tanggalBerhenti(): string | undefined { return this._tanggalBerhenti; }

  perbaruiProfil(nama: string, nipd: string, jabatan: JabatanDesa, data: DataProfilPegawai = {}): void {
    if (!nama.trim()) throw new Error("Nama perangkat desa wajib diisi.");
    if (!/^\d{6,30}$/.test(nipd)) throw new Error("NIPD harus berisi 6 sampai 30 angka.");
    validasiPeriodeTugas(data.tanggalMulai ?? this._tanggalMulai, data.tanggalBerhenti ?? this._tanggalBerhenti);
    this._nama = nama.trim();
    this._nipd = nipd;
    this._jabatan = jabatan;
    if (data.dusun !== undefined) this._dusun = data.dusun.trim() || undefined;
    if (data.tanggalMulai !== undefined) this._tanggalMulai = data.tanggalMulai || undefined;
    if (data.tanggalBerhenti !== undefined) this._tanggalBerhenti = data.tanggalBerhenti || undefined;
  }
  // Polimorfisme: setiap turunan menentukan evaluasi jam masuknya sendiri.
  // Batas masuk berasal dari aturan jam kerja (jangan ada jam tetap di sini).
  abstract evaluasiJamMasuk(jamMasuk: string, batasTerlambat: string): "Hadir" | "Terlambat";
  abstract getKategoriTugas(): string;

  protected nilaiKeterlambatan(jamMasuk: string, batas: string): "Hadir" | "Terlambat" {
    if (!TIME_PATTERN.test(jamMasuk)) throw new Error("Jam masuk harus menggunakan format HH:mm yang valid.");
    return jamMasuk <= batas ? "Hadir" : "Terlambat";
  }

  toJSON(): Record<string, string> {
    const hasil: Record<string, string> = { id: this.id, nama: this.nama, nipd: this.nipd, jabatan: this.jabatan, kategori: this.getKategoriTugas() };
    if (this._dusun) hasil.dusun = this._dusun;
    if (this._tanggalMulai) hasil.tanggalMulai = this._tanggalMulai;
    if (this._tanggalBerhenti) hasil.tanggalBerhenti = this._tanggalBerhenti;
    return hasil;
  }
}

// Inheritance: perangkat struktural mewarisi identitas dan validasi pegawai desa.
export class PerangkatStruktural extends PegawaiDesa {
  constructor(id: string, nama: string, nipd: string, jabatan: JabatanDesa, data: DataProfilPegawai = {}) {
    super(id, nama, nipd, jabatan, data);
  }

  // Implementasi polimorfik; batas masuk diberikan oleh aturan jam kerja.
  evaluasiJamMasuk(jamMasuk: string, batasTerlambat: string): "Hadir" | "Terlambat" {
    return this.nilaiKeterlambatan(jamMasuk, batasTerlambat);
  }

  getKategoriTugas(): string { return "Struktural"; }
}

// Inheritance dan polymorphism untuk aturan serta kategori tugas kewilayahan.
export class KepalaDusun extends PegawaiDesa {
  constructor(id: string, nama: string, nipd: string, jabatan: JabatanDesa, data: DataProfilPegawai = {}) {
    super(id, nama, nipd, jabatan, data);
  }

  // Kepala Dusun wajib diketahui dusunnya (selaras pegawai_desa_dusun_kasun_check).
  // Tidak divalidasi di constructor agar data lama tanpa dusun tetap dapat ditampilkan.
  validasiDusun(): void {
    if (!this.dusun) throw new Error("Dusun wajib diisi untuk Kepala Dusun (Kasun).");
  }

  evaluasiJamMasuk(jamMasuk: string, batasTerlambat: string): "Hadir" | "Terlambat" {
    return this.nilaiKeterlambatan(jamMasuk, batasTerlambat);
  }

  getKategoriTugas(): string { return "Kewilayahan"; }
}

// Factory mengabstraksikan pemilihan subclass dari jabatan pegawai.
export function buatPegawai(data: { id: string; nama: string; nipd: string; jabatan: JabatanDesa } & DataProfilPegawai): PegawaiDesa {
  const profil: DataProfilPegawai = { dusun: data.dusun, tanggalMulai: data.tanggalMulai, tanggalBerhenti: data.tanggalBerhenti };
  return data.jabatan === "Kepala Dusun (Kasun)"
    ? new KepalaDusun(data.id, data.nama, data.nipd, data.jabatan, profil)
    : new PerangkatStruktural(data.id, data.nama, data.nipd, data.jabatan, profil);
}
