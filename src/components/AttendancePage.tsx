"use client";

import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import Icon from "@/components/Icon";
import { STATUS_ABSENSI } from "@/domain/CatatanAbsensi";
import type { JabatanDesa } from "@/domain/PegawaiDesa";

type Pegawai = { id: string; nama: string; nipd: string; jabatan: string; kategori: string; dusun?: string };
type Catatan = { id: string; pegawaiId: string; tanggal: string; status: (typeof STATUS_ABSENSI)[number]; jamMasuk?: string; jamPulang?: string; keterangan: string };
type Aturan = { hariKerja: boolean; jamMasuk: string | null; jamPulang: string | null; batasTerlambat: string | null; namaPeriode: string | null };
type ResponApi = { pegawai: Pegawai[]; absensi: Catatan[]; aturan: Aturan | null; ringkasan: { jumlah: Record<string, number>; totalPegawai: number; belumAbsen: number } | null; error?: string };

const JABATAN: JabatanDesa[] = ["Kepala Desa", "Sekretaris Desa", "Kaur Tata Usaha dan Umum", "Kaur Keuangan", "Kaur Perencanaan", "Kasi Pemerintahan", "Kasi Kesejahteraan", "Kasi Pelayanan", "Kepala Dusun (Kasun)"];
const STATUSES = ["Semua status", ...STATUS_ABSENSI, "Belum Absen"];
const LABEL_STATUS: Record<string, string> = { Hadir: "Hadir", Terlambat: "Terlambat", "Dinas Luar": "Dinas luar", Izin: "Izin", Sakit: "Sakit", Alpha: "Alpha", "Belum Absen": "Belum absen" };
const STATUS_CHIPS = [["Semua status", "Semua"], ["Hadir", "Hadir"], ["Terlambat", "Terlambat"], ["Dinas Luar", "Dinas luar"], ["Izin", "Izin"], ["Sakit", "Sakit"], ["Alpha", "Alpha"], ["Belum Absen", "Belum absen"]] as const;

function hitungKeterlambatan(jamMasuk: string | undefined, batasTerlambat: string | null | undefined) {
  if (!jamMasuk || !batasTerlambat) return "Terlambat";
  const [jam, menit] = jamMasuk.split(":").map(Number);
  const [batasJam, batasMenit] = batasTerlambat.split(":").map(Number);
  const terlambatMenit = Math.max(0, jam * 60 + menit - (batasJam * 60 + batasMenit));
  const jamLebih = Math.floor(terlambatMenit / 60);
  const menitLebih = terlambatMenit % 60;
  if (jamLebih && menitLebih) return `Terlambat ${jamLebih} jam ${menitLebih} menit`;
  if (jamLebih) return `Terlambat ${jamLebih} jam`;
  return `Terlambat ${menitLebih} menit`;
}

function labelJabatan(person: Pegawai) {
  if (person.jabatan !== "Kepala Dusun (Kasun)") return person.jabatan;
  return person.dusun ? `${person.jabatan} · ${person.dusun}` : `${person.jabatan} · dusun belum diisi`;
}

function statusTone(status: string) {
  if (status === "Hadir") return "hadir";
  if (status === "Terlambat") return "terlambat";
  if (status === "Alpha") return "alpha";
  if (status === "Belum Absen") return "belum";
  return "khusus";
}

function DetailPegawai({ pegawai, record, tanggal, status, setStatus, jamMasuk, setJamMasuk, keterangan, setKeterangan, sedangMenyimpan, onSubmit, onClose }: {
  pegawai: Pegawai; record?: Catatan; tanggal: string; status: string; setStatus: (value: string) => void;
  jamMasuk: string; setJamMasuk: (value: string) => void; keterangan: string; setKeterangan: (value: string) => void;
  sedangMenyimpan: boolean; onSubmit: (event: FormEvent<HTMLFormElement>) => void; onClose: () => void;
}) {
  const initials = pegawai.nama.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  return <section className="surface employee-detail-card employee-detail-inline" aria-label={`Detail ${pegawai.nama}`} onClick={(event) => event.stopPropagation()}>
    <div className="employee-detail-header"><div className="employee-photo-placeholder" aria-label="Foto pegawai belum tersedia"><span>{initials}</span><small>Foto pegawai</small></div><div className="employee-detail-identity"><p className="section-kicker">DETAIL PEGAWAI</p><h2>{pegawai.nama}</h2><p>{pegawai.jabatan}{pegawai.dusun ? ` · ${pegawai.dusun}` : ""}</p><span className="employee-nipd">NIPD {pegawai.nipd}</span></div><button type="button" className="dialog-close employee-detail-close" aria-label="Tutup detail pegawai" onClick={onClose}>×</button></div>
    <div className="employee-detail-attendance"><div><span>Status · {tanggal}</span><strong>{record ? LABEL_STATUS[record.status] : "Belum absen"}</strong></div>{record?.jamMasuk && <div><span>Jam masuk</span><strong>{record.jamMasuk} WIB</strong></div>}{record?.jamPulang && <div><span>Jam pulang</span><strong>{record.jamPulang} WIB</strong></div>}</div>
    <form className="pegawai-form employee-status-form" onSubmit={onSubmit}><h3>{record ? "Ubah status kehadiran" : "Catat kehadiran"}</h3><label>Status kehadiran<select value={status} onChange={(event) => setStatus(event.target.value)}>{STATUS_ABSENSI.map((item) => <option key={item}>{item}</option>)}</select></label>{["Hadir", "Terlambat"].includes(status) && <label>Jam masuk<input type="time" required value={jamMasuk} onChange={(event) => setJamMasuk(event.target.value)}/></label>}{["Izin", "Sakit", "Dinas Luar", "Alpha"].includes(status) && <label>Keterangan<input required value={keterangan} onChange={(event) => setKeterangan(event.target.value)} placeholder="Isi alasan atau tujuan"/></label>}<div className="pegawai-form-actions"><button type="button" className="status-edit-cancel" onClick={onClose}>Tutup detail</button><button type="submit" disabled={sedangMenyimpan}>{sedangMenyimpan ? "Menyimpan..." : record ? "Simpan perubahan" : "Catat kehadiran"}</button></div></form>
  </section>;
}

function TabelPegawai({ mode, pegawai, absensi, batasTerlambat, pencarian, setPencarian, filterStatus, setFilterStatus, sedangMemuat, error, catatPulang, izinkanUbahStatus, perbarui, editPegawai, pegawaiTerpilih, bukaDetail, renderDetail, renderMobileDetail }: {
  mode: "rekap" | "pegawai";
  pegawai: Pegawai[]; absensi: Catatan[]; batasTerlambat?: string | null; pencarian: string; setPencarian: (value: string) => void; filterStatus: string; setFilterStatus: (value: string) => void;
  sedangMemuat: boolean; error?: string; catatPulang?: (record: Catatan) => void; izinkanUbahStatus?: boolean;
  perbarui?: (record: Catatan, status: string, keterangan: string) => Promise<void>; editPegawai?: (pegawai: Pegawai) => void;
  pegawaiTerpilih?: string; bukaDetail?: (pegawai: Pegawai) => void; renderDetail?: (pegawai: Pegawai) => ReactNode; renderMobileDetail?: (pegawai: Pegawai) => ReactNode;
}) {
  const records = useMemo(() => new Map(absensi.map((record) => [record.pegawaiId, record])), [absensi]);
  const [editRecordId, setEditRecordId] = useState("");
  const [statusEdit, setStatusEdit] = useState("");
  const [keteranganEdit, setKeteranganEdit] = useState("");
  const [menyimpanEdit, setMenyimpanEdit] = useState(false);
  const rows = useMemo(() => {
    const query = pencarian.trim().toLocaleLowerCase("id");
    return pegawai.filter((person) => {
      const record = records.get(person.id);
      return (!query || `${person.nama} ${person.nipd} ${person.jabatan}`.toLocaleLowerCase("id").includes(query))
        && (filterStatus === "Semua status" || (record?.status ?? "Belum Absen") === filterStatus);
    });
  }, [filterStatus, pegawai, pencarian, records]);

  const getStatus = (record?: Catatan) => record?.status ?? "Belum Absen";
  const getKeterangan = (record?: Catatan) => !record ? "—" : record.status === "Terlambat" ? hitungKeterlambatan(record.jamMasuk, batasTerlambat) : record.keterangan || (record.status === "Alpha" ? "Tidak hadir" : "—");
  const statusBadge = (status: string) => <span className={`attendance-badge badge-${statusTone(status)}`}><i/><span>{LABEL_STATUS[status] ?? status}</span></span>;
  const identitas = (person: Pegawai, record?: Catatan) => {
    const initials = person.nama.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
    const label = labelJabatan(person);
    const content = <><span className="person-avatar">{initials}</span><span><strong>{person.nama}</strong><small>NIPD {person.nipd}</small><small className="mobile-person-description">{bukaDetail ? `${label} · NIPD ${person.nipd}` : label}</small></span>{bukaDetail && <Icon className="person-chevron" name="chevron-down" size={18}/>}</>;
    if (bukaDetail) return <button type="button" className="table-person-select" aria-expanded={pegawaiTerpilih === person.id} onClick={(event) => { event.stopPropagation(); bukaDetail(person); }}>{content}</button>;
    if (izinkanUbahStatus && record) return <button type="button" className="table-person-select" aria-expanded={editRecordId === record.id} onClick={(event) => { event.stopPropagation(); setEditRecordId((current) => current === record.id ? "" : record.id); setStatusEdit(record.status); setKeteranganEdit(record.keterangan); }}>{content}</button>;
    return <span className="table-person-static">{content}</span>;
  };

  async function simpanStatus(record: Catatan) {
    if (!perbarui) return;
    setMenyimpanEdit(true);
    try { await perbarui(record, statusEdit, keteranganEdit); setEditRecordId(""); }
    finally { setMenyimpanEdit(false); }
  }

  function editor(record?: Catatan, includePulang = false) {
    if (!izinkanUbahStatus || !record || editRecordId !== record.id) return null;
    return <div className="status-editor" onClick={(event) => event.stopPropagation()}><label>Status baru<select value={statusEdit} onChange={(event) => setStatusEdit(event.target.value)}>{STATUS_ABSENSI.map((item) => <option key={item}>{item}</option>)}</select></label>{["Izin", "Sakit", "Dinas Luar", "Alpha"].includes(statusEdit) && <label>Keterangan<input required value={keteranganEdit} onChange={(event) => setKeteranganEdit(event.target.value)} placeholder="Isi alasan atau tujuan"/></label>}<div><button type="button" disabled={menyimpanEdit} onClick={() => void simpanStatus(record)}>{menyimpanEdit ? "Menyimpan..." : "Simpan status"}</button><button type="button" className="status-edit-cancel" onClick={() => setEditRecordId("")}>Batal</button></div>{includePulang && (record.jamPulang || (catatPulang && record.jamMasuk)) && <div className="mobile-editor-pulang">{record.jamPulang && <span>Pulang <strong>{record.jamPulang} WIB</strong></span>}{catatPulang && record.jamMasuk && !record.jamPulang && <button type="button" className="checkout-button" onClick={() => catatPulang(record)}>Catat pulang</button>}</div>}</div>;
  }

  function barisDetail(person: Pegawai) { return pegawaiTerpilih === person.id ? renderDetail?.(person) : null; }

  return <><div className="table-toolbar"><label className="search-control"><span className="visually-hidden">Cari nama, NIPD, atau jabatan pegawai</span><svg className="desktop-search-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg><Icon className="mobile-search-icon" name="mobile-search" size={18} strokeWidth={1.9} /><input type="search" placeholder="Cari nama, NIPD, jabatan..." value={pencarian} onChange={(event) => setPencarian(event.target.value)}/></label><label className="status-filter"><span className="visually-hidden">Filter berdasarkan status</span><select value={filterStatus} onChange={(event) => setFilterStatus(event.target.value)}>{STATUSES.map((item) => <option key={item}>{item}</option>)}</select></label><div className="status-chips" role="group" aria-label="Filter status kehadiran">{STATUS_CHIPS.map(([value, label]) => <button key={value} type="button" className={filterStatus === value ? "status-chip-active" : ""} aria-pressed={filterStatus === value} onClick={() => setFilterStatus(value)}>{label}</button>)}</div></div>
    {sedangMemuat ? <div className="loading-state" role="status" aria-busy="true" aria-label="Memuat daftar pegawai">{[1, 2, 3, 4].map((item) => <span key={item}/>)}</div> : rows.length === 0 ? <div className="empty-state" role="status"><strong>{error ? "Daftar pegawai gagal dimuat" : pegawai.length ? "Tidak ada hasil" : "Belum ada pegawai terdaftar"}</strong><p>{error ?? (pegawai.length ? (mode === "rekap" ? "Tidak ada pegawai dengan status ini." : "Ubah kata kunci pencarian.") : "Gunakan tombol Tambah untuk menambahkan pegawai.")}</p></div> : <>
      <div className="attendance-table-wrap"><table className="attendance-table"><thead><tr><th>No.</th><th>Nama Pegawai</th><th>Jabatan</th><th>Status</th><th>Waktu Absensi</th><th>Keterangan</th>{editPegawai && <th>Aksi</th>}</tr></thead><tbody>{rows.map((person, index) => { const record = records.get(person.id); const status = getStatus(record); return <tr key={person.id}><td className="row-number">{String(index + 1).padStart(2, "0")}</td><td><div className="table-person">{identitas(person, record)}</div>{editor(record)}{barisDetail(person)}</td><td className="job-title">{labelJabatan(person)}<small>{person.kategori}</small></td><td>{statusBadge(status)}</td><td className="table-time">{record?.jamMasuk ? <><strong>{record.jamMasuk}</strong><small> WIB</small>{record.jamPulang && <small className="pulang-time">Pulang {record.jamPulang}</small>}{catatPulang && !record.jamPulang && <button className="checkout-button" onClick={() => catatPulang(record)}>Catat pulang</button>}</> : "—"}</td><td className="table-note">{getKeterangan(record)}</td>{editPegawai && <td><button className="edit-pegawai-button" onClick={() => editPegawai(person)}>Edit</button></td>}</tr>; })}</tbody></table></div>
      <div className="attendance-mobile-list">{rows.map((person) => {
        const record = records.get(person.id);
        const status = getStatus(record);
        const tone = statusTone(status);
        const initials = person.nama.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
        if (mode === "pegawai") {
          const isOpen = pegawaiTerpilih === person.id;
          return <article className="attendance-mobile-card mobile-pegawai-card" key={person.id}>
            <button type="button" className="mobile-pegawai-trigger" aria-expanded={isOpen} onClick={() => bukaDetail?.(person)}>
              <span className="person-avatar">{initials}</span>
              <span className="mobile-pegawai-info">
                <strong>{person.nama}</strong>
                <span>{labelJabatan(person)} · NIPD {person.nipd}</span>
              </span>
              <span className={`mobile-status-dot dot-${tone}`} aria-hidden="true" />
              <Icon className="mobile-pegawai-chevron" name="chevron-down" size={18} strokeWidth={2} />
            </button>
            {isOpen && renderMobileDetail?.(person)}
          </article>;
        }
        const topContent = <>
          <span className="person-avatar">{initials}</span>
          <span className="mobile-rekap-info">
            <strong>{person.nama}</strong>
            <span>{labelJabatan(person)}</span>
          </span>
          <span className={`mobile-pill badge-${tone}`}>{LABEL_STATUS[status] ?? status}</span>
        </>;
        return <article className="attendance-mobile-card mobile-rekap-card" key={person.id}>
          {izinkanUbahStatus && record ? (
            <button type="button" className="mobile-rekap-top mobile-rekap-trigger" aria-expanded={editRecordId === record.id} onClick={() => { setEditRecordId((current) => current === record.id ? "" : record.id); setStatusEdit(record.status); setKeteranganEdit(record.keterangan); }}>
              {topContent}
            </button>
          ) : (
            <div className="mobile-rekap-top">{topContent}</div>
          )}
          <div className="mobile-rekap-bottom">
            <span>Masuk <strong>{record?.jamMasuk ? `${record.jamMasuk} WIB` : "—"}</strong></span>
            <span>{getKeterangan(record)}</span>
          </div>
          {editor(record, true)}
        </article>;
      })}</div>
    </>}
    <footer className="table-footer"><span>Menampilkan {rows.length} dari {pegawai.length} pegawai</span><span className="desktop-footer-hint">{bukaDetail ? "Klik nama untuk melihat detail" : "Data kehadiran tanggal terpilih"}</span></footer>
  </>;
}

export default function AttendancePage({ mode }: { mode: "rekap" | "pegawai" }) {
  const [tanggal, setTanggal] = useState("");
  const [data, setData] = useState<ResponApi>({ pegawai: [], absensi: [], aturan: null, ringkasan: null });
  const [pencarian, setPencarian] = useState("");
  const [filterStatus, setFilterStatus] = useState("Semua status");
  const [sedangMemuat, setSedangMemuat] = useState(true);
  const [error, setError] = useState("");
  const [pesan, setPesan] = useState("");
  const [pegawaiTerpilih, setPegawaiTerpilih] = useState<Pegawai | null>(null);
  const [formKehadiranTerbuka, setFormKehadiranTerbuka] = useState(false);
  const [pegawaiDiedit, setPegawaiDiedit] = useState<Pegawai | null>(null);
  const [formPegawaiTerbuka, setFormPegawaiTerbuka] = useState(false);
  const [namaForm, setNamaForm] = useState("");
  const [nipdForm, setNipdForm] = useState("");
  const [jabatanForm, setJabatanForm] = useState<JabatanDesa>("Sekretaris Desa");
  const [dusunForm, setDusunForm] = useState("");
  const [tanggalMulaiForm, setTanggalMulaiForm] = useState("");
  const [tanggalBerhentiForm, setTanggalBerhentiForm] = useState("");
  const [menyimpanPegawai, setMenyimpanPegawai] = useState(false);
  const [menghapusPegawai, setMenghapusPegawai] = useState(false);
  const [pegawaiAksiId, setPegawaiAksiId] = useState("");
  const [pinKiosk, setPinKiosk] = useState<{ pin: string; nama: string } | null>(null);
  const [statusForm, setStatusForm] = useState("Hadir");
  const [jamMasukForm, setJamMasukForm] = useState("");
  const [keteranganForm, setKeteranganForm] = useState("");
  const [menyimpanStatus, setMenyimpanStatus] = useState(false);

  async function muatData() {
    const response = await fetch(`/api/absensi?tanggal=${encodeURIComponent(tanggal)}`, { cache: "no-store" });
    const body = await response.json() as ResponApi;
    if (!response.ok) throw new Error(body.error ?? "Data kehadiran tidak dapat dimuat.");
    setData(body);
  }

  useEffect(() => {
    // Tanggal & jam awal dari server (WIB), bukan jam browser.
    let aktif = true;
    void fetch("/api/waktu", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Waktu server tidak dapat diambil.");
        const waktu = await response.json() as { tanggal: string; jam: string };
        if (!aktif) return;
        setTanggal(waktu.tanggal);
        setJamMasukForm(waktu.jam);
      })
      .catch((cause: unknown) => { if (aktif) setError(cause instanceof Error ? cause.message : "Waktu server tidak dapat diambil."); });
    return () => { aktif = false; };
  }, []);

  useEffect(() => {
    if (!tanggal) return;
    let aktif = true;
    setSedangMemuat(true);
    void fetch(`/api/absensi?tanggal=${encodeURIComponent(tanggal)}`, { cache: "no-store" })
      .then(async (response) => { const body = await response.json() as ResponApi; if (!response.ok) throw new Error(body.error ?? "Data kehadiran tidak dapat dimuat."); if (aktif) setData(body); })
      .catch((cause: unknown) => { if (aktif) setError(cause instanceof Error ? cause.message : "Data kehadiran tidak dapat dimuat."); })
      .finally(() => { if (aktif) setSedangMemuat(false); });
    return () => { aktif = false; };
  }, [tanggal]);

  function bukaFormPegawai(pegawai?: Pegawai) {
    setPegawaiDiedit(pegawai ?? null); setNamaForm(pegawai?.nama ?? ""); setNipdForm(pegawai?.nipd ?? "");
    setJabatanForm((pegawai?.jabatan as JabatanDesa | undefined) ?? "Sekretaris Desa"); setDusunForm(pegawai?.dusun ?? ""); setTanggalMulaiForm(""); setTanggalBerhentiForm(""); setError(""); setPesan(""); setFormPegawaiTerbuka(true);
  }

  async function simpanPegawai(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setPesan(""); setMenyimpanPegawai(true);
    try {
      const response = await fetch("/api/pegawai", { method: pegawaiDiedit ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: pegawaiDiedit?.id, nama: namaForm, nipd: nipdForm, jabatan: jabatanForm, dusun: dusunForm, tanggalMulai: tanggalMulaiForm || null, tanggalBerhenti: tanggalBerhentiForm || null }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Data pegawai tidak dapat disimpan.");
      await muatData(); setFormPegawaiTerbuka(false); setPesan(pegawaiDiedit ? "Data pegawai diperbarui." : "Pegawai ditambahkan.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Data pegawai tidak dapat disimpan."); }
    finally { setMenyimpanPegawai(false); }
  }

  async function hapusPegawai(pegawai: Pegawai) {
    if (!window.confirm(`Hapus ${pegawai.nama}? Jika memiliki riwayat, pegawai dinonaktifkan agar riwayat tetap tersimpan.`)) return;
    setError(""); setPesan(""); setMenghapusPegawai(true);
    try {
      const response = await fetch(`/api/pegawai?id=${encodeURIComponent(pegawai.id)}`, { method: "DELETE" });
      const result = await response.json() as { error?: string; dinonaktifkan?: boolean };
      if (!response.ok) throw new Error(result.error ?? "Pegawai tidak dapat dihapus.");
      setPegawaiTerpilih(null); await muatData(); setPesan(result.dinonaktifkan ? "Pegawai dinonaktifkan; riwayat absensi tetap tersimpan." : "Pegawai berhasil dihapus.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Pegawai tidak dapat dihapus."); }
    finally { setMenghapusPegawai(false); }
  }

  async function simpanKehadiran(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!pegawaiTerpilih) return;
    const record = data.absensi.find((item) => item.pegawaiId === pegawaiTerpilih.id);
    setError(""); setPesan(""); setMenyimpanStatus(true);
    try {
      const payload = record
        ? { aksi: "ubah-status", catatanId: record.id, pegawaiId: pegawaiTerpilih.id, tanggal, status: statusForm, keterangan: keteranganForm }
        : statusForm === "Hadir" || statusForm === "Terlambat"
          ? { pegawaiId: pegawaiTerpilih.id, tanggal, jamMasuk: jamMasukForm }
          : { pegawaiId: pegawaiTerpilih.id, tanggal, status: statusForm, keterangan: keteranganForm };
      const response = await fetch("/api/absensi", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Kehadiran tidak dapat disimpan.");
      await muatData(); setPesan(record ? "Status kehadiran diperbarui." : "Kehadiran berhasil dicatat."); setPegawaiTerpilih(null); setKeteranganForm("");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Status kehadiran tidak dapat disimpan."); }
    finally { setMenyimpanStatus(false); }
  }

  async function perbaruiStatus(record: Catatan, status: string, keterangan: string) {
    const response = await fetch("/api/absensi", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ aksi: "ubah-status", catatanId: record.id, pegawaiId: record.pegawaiId, tanggal, status, keterangan }) });
    const result = await response.json() as { error?: string };
    if (!response.ok) { setError(result.error ?? "Status tidak dapat diperbarui."); throw new Error(result.error ?? "Status tidak dapat diperbarui."); }
    await muatData(); setPesan("Status kehadiran diperbarui.");
  }

  async function catatPulang(record: Catatan) {
    const jamPulang = window.prompt("Masukkan jam pulang (HH:mm):"); if (!jamPulang) return;
    try {
      const response = await fetch("/api/absensi", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ aksi: "pulang", catatanId: record.id, pegawaiId: record.pegawaiId, tanggal, jamPulang }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Jam pulang tidak dapat dicatat.");
      await muatData(); setPesan("Jam pulang berhasil dicatat.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Jam pulang tidak dapat dicatat."); }
  }

  function detailPegawai(person: Pegawai): ReactNode {
    const record = data.absensi.find((item) => item.pegawaiId === person.id);
    const initials = person.nama.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
    return <section className={`surface employee-detail-card employee-detail-inline ${formKehadiranTerbuka ? "employee-detail-form-open" : ""}`} aria-label={`Detail ${person.nama}`} onClick={(event) => event.stopPropagation()}><div className="employee-detail-header"><div className="employee-photo-placeholder" aria-label="Foto pegawai belum tersedia"><span>{initials}</span><small>Foto pegawai</small></div><div className="employee-detail-identity"><p className="section-kicker">DETAIL PEGAWAI</p><h2>{person.nama}</h2><p>{labelJabatan(person)}</p><span className="employee-nipd">NIPD {person.nipd}</span></div><button type="button" className="dialog-close employee-detail-close" aria-label="Tutup detail pegawai" onClick={() => setPegawaiTerpilih(null)}>×</button></div><div className="employee-detail-attendance"><div><span>Status · {new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" }).format(new Date(`${tanggal}T12:00:00`))}</span><strong>{record ? LABEL_STATUS[record.status] : "Belum absen"}</strong></div><div><span>Jam masuk</span><strong>{record?.jamMasuk ? `${record.jamMasuk} WIB` : "—"}</strong></div></div><div className="employee-inline-actions"><button type="button" className="employee-edit-action" onClick={() => { setPegawaiTerpilih(null); bukaFormPegawai(person); }}>Ubah data</button><button type="button" onClick={() => setFormKehadiranTerbuka((open) => !open)}>{formKehadiranTerbuka ? "Tutup form" : "Ubah kehadiran"}</button></div><form className="pegawai-form employee-status-form" onSubmit={simpanKehadiran}><h3>{record ? "Ubah status kehadiran" : "Catat kehadiran"}</h3><label>Status kehadiran<select value={statusForm} onChange={(event) => setStatusForm(event.target.value)}>{STATUS_ABSENSI.map((status) => <option key={status}>{status}</option>)}</select></label>{["Hadir", "Terlambat"].includes(statusForm) && <label>Jam masuk<input type="time" required value={jamMasukForm} onChange={(event) => setJamMasukForm(event.target.value)}/></label>}{["Izin", "Sakit", "Dinas Luar", "Alpha"].includes(statusForm) && <label>Keterangan<input required value={keteranganForm} onChange={(event) => setKeteranganForm(event.target.value)} placeholder="Isi alasan atau tujuan"/></label>}<div className="pegawai-form-actions"><button type="button" className="status-edit-cancel" onClick={() => setPegawaiTerpilih(null)}>Tutup detail</button><button type="submit" disabled={menyimpanStatus}>{menyimpanStatus ? "Menyimpan..." : record ? "Simpan perubahan" : "Catat kehadiran"}</button></div></form></section>;
  }

  function detailPegawaiMobile(person: Pegawai): ReactNode {
    const record = data.absensi.find((item) => item.pegawaiId === person.id);
    const status = record?.status ?? "Belum Absen";
    const tone = statusTone(status);
    const shortDate = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" }).format(new Date(`${tanggal}T12:00:00`));
    return (
      <div className="mobile-pegawai-detail">
        <div className="mobile-pegawai-summary">
          <div>
            <span className="mobile-detail-label">Status · {shortDate}</span>
            <span className={`mobile-pill badge-${tone}`}>{LABEL_STATUS[status] ?? status}</span>
          </div>
          <div>
            <span className="mobile-detail-label">Jam masuk</span>
            <strong className="mobile-detail-time">{record?.jamMasuk ? `${record.jamMasuk} WIB` : "—"}</strong>
          </div>
        </div>
        <div className="mobile-pegawai-actions">
          <button type="button" className="mobile-btn-secondary" onClick={() => { setPegawaiTerpilih(null); bukaFormPegawai(person); }}>
            Ubah data
          </button>
          <button type="button" className="mobile-btn-primary" onClick={() => setFormKehadiranTerbuka((open) => !open)}>
            {formKehadiranTerbuka ? "Tutup form" : "Ubah kehadiran"}
          </button>
        </div>
        {formKehadiranTerbuka && (
          <form className="pegawai-form employee-status-form mobile-inline-status-form" onSubmit={simpanKehadiran}>
            <h3>{record ? "Ubah status kehadiran" : "Catat kehadiran"}</h3>
            <label>Status kehadiran<select value={statusForm} onChange={(event) => setStatusForm(event.target.value)}>{STATUS_ABSENSI.map((statusItem) => <option key={statusItem}>{statusItem}</option>)}</select></label>
            {["Hadir", "Terlambat"].includes(statusForm) && <label>Jam masuk<input type="time" required value={jamMasukForm} onChange={(event) => setJamMasukForm(event.target.value)}/></label>}
            {["Izin", "Sakit", "Dinas Luar", "Alpha"].includes(statusForm) && <label>Keterangan<input required value={keteranganForm} onChange={(event) => setKeteranganForm(event.target.value)} placeholder="Isi alasan atau tujuan"/></label>}
            <div className="pegawai-form-actions">
              <button type="button" className="status-edit-cancel" onClick={() => setFormKehadiranTerbuka(false)}>Batal</button>
              <button type="submit" disabled={menyimpanStatus}>{menyimpanStatus ? "Menyimpan..." : record ? "Simpan perubahan" : "Catat kehadiran"}</button>
            </div>
          </form>
        )}
      </div>
    );
  }

  const hadir = data.ringkasan?.jumlah.Hadir ?? 0;
  const terlambat = data.ringkasan?.jumlah.Terlambat ?? 0;
  const total = data.ringkasan?.totalPegawai ?? data.pegawai.length;
  const hadirTotal = hadir + terlambat;
  const persentase = total ? Math.round(hadirTotal / total * 100) : 0;
  const judul = mode === "rekap" ? "Rekap Kehadiran" : "Daftar Pegawai";
  const kasunTanpaDusun = data.pegawai.filter((person) => person.jabatan === "Kepala Dusun (Kasun)" && !person.dusun).length;

  return <div className={`records-page records-page-${mode}`}><section className="page-intro"><div className="page-intro-copy"><p className="section-kicker">{mode === "rekap" ? "LAPORAN" : "DATA PERANGKAT DESA"}</p><div className="page-title-row"><h2>{judul}</h2>{mode === "pegawai" && <button className="add-pegawai-button" onClick={() => bukaFormPegawai()}><Icon className="mobile-only-icon" name="mobile-plus" size={18} strokeWidth={2.2} /><span className="desktop-only-plus">{"+\u00A0"}</span>Tambah</button>}</div><p>{mode === "rekap" ? "Pantau pencatatan kehadiran berdasarkan tanggal dan status." : "Ketuk nama pegawai untuk melihat detail dan mengubah kehadiran."}</p></div>{mode === "rekap" && <div className="report-date-actions"><label className="date-filter"><span className="visually-hidden">Pilih tanggal kehadiran</span><span aria-hidden="true">▦</span><Icon className="mobile-calendar-icon" name="mobile-calendar" size={18} strokeWidth={1.8} /><input type="date" value={tanggal} onChange={(event) => setTanggal(event.target.value)}/></label><a className="export-link" aria-label="Ekspor CSV" href={`/api/rekap?tanggal=${encodeURIComponent(tanggal)}&format=csv`}><span className="desktop-export-copy">Ekspor CSV <span>↓</span></span><Icon className="mobile-only-icon" name="mobile-download" size={20} strokeWidth={1.9} /></a></div>}</section>
    {data.aturan && !data.aturan.hariKerja && <div className="notice" role="status" aria-live="polite">Tanggal ini bukan hari kerja ({data.aturan.namaPeriode ?? "akhir pekan"}){data.aturan.namaPeriode ? "" : " atau hari libur"} — pegawai tidak dihitung belum absen.</div>}
    {(error || pesan) && <div className={`notice ${error ? "notice-error" : "notice-success"}`} role={error ? "alert" : "status"} aria-live={error ? "assertive" : "polite"}>{error || pesan}<button aria-label="Tutup pesan" onClick={() => { setError(""); setPesan(""); }}>×</button></div>}
    {mode === "pegawai" && kasunTanpaDusun > 0 && <div className="notice notice-warning" role="status" aria-live="polite"><Icon name="warning" size={18} /><span>{kasunTanpaDusun} Kepala Dusun belum diisi dusunnya. Lengkapi data dusun agar identitas kewilayahan akurat.</span></div>}
    {mode === "rekap" && <section className="stat-grid report-stat-grid" aria-label="Ringkasan tanggal terpilih">{[{ label: "Total Pegawai", value: total, tone: "neutral" }, { label: "Sudah Absen", value: hadirTotal, tone: "success" }, { label: "Belum Absen", value: data.ringkasan?.belumAbsen ?? 0, tone: "warning" }, { label: "Terlambat", value: terlambat, tone: "danger" }].map((item, index) => <article className={`stat-card stat-${item.tone}`} key={item.label}><span className="stat-icon stat-symbol"><Icon name={(["users", "check", "clock", "warning"] as const)[index]} size={24} /></span><div className="stat-copy"><span className="stat-label">{item.label}</span><strong className="stat-value">{sedangMemuat ? "—" : item.value}</strong><span className="stat-foot">{index === 1 ? `${persentase}% dari total pegawai` : "Tanggal terpilih"}</span></div><span className="stat-index">0{index + 1}</span></article>)}</section>}
    {mode === "rekap" && <section className="mobile-rekap-stats" aria-label="Ringkasan tanggal terpilih">{[
      { label: "Total pegawai", value: total, hint: "Terdaftar", color: "#94a3b8" },
      { label: "Sudah absen", value: hadirTotal, hint: `${persentase}% dari total`, color: "#16a34a" },
      { label: "Belum absen", value: data.ringkasan?.belumAbsen ?? 0, hint: "Tanggal terpilih", color: "#cbd5e1" },
      { label: "Terlambat", value: terlambat, hint: "Tanggal terpilih", color: "#f59e0b" },
    ].map((item) => <div className="mobile-rekap-stat-card" key={item.label}><div className="mobile-rekap-stat-label"><i style={{ background: item.color }} aria-hidden="true" />{item.label}</div><div className="mobile-rekap-stat-value">{sedangMemuat ? "—" : item.value}</div><div className="mobile-rekap-stat-hint">{item.hint}</div></div>)}</section>}
    <section className="surface attendance-card records-table-card"><div className="section-heading attendance-heading"><div className="section-heading-title"><span className="heading-icon"><Icon name={mode === "rekap" ? "layout" : "users"} size={22} /></span><div><p className="section-kicker">{mode === "rekap" ? "RINGKASAN HARIAN" : "DATA PERANGKAT DESA"}</p><h3>{mode === "rekap" ? `Kehadiran · ${tanggal}` : "Seluruh Pegawai"}</h3></div></div></div>
      {mode === "pegawai" && <div className="pegawai-management"><label>Pilih pegawai untuk dikelola<select value={pegawaiAksiId} onChange={(event) => setPegawaiAksiId(event.target.value)}><option value="">Pilih pegawai</option>{data.pegawai.map((person) => <option key={person.id} value={person.id}>{person.nama} · {person.jabatan}</option>)}</select></label><button type="button" disabled={!pegawaiAksiId} onClick={() => { const person = data.pegawai.find((item) => item.id === pegawaiAksiId); if (person) bukaFormPegawai(person); }}>Ubah data</button><button type="button" disabled={!pegawaiAksiId} onClick={async () => { const response = await fetch("/api/kiosk", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ aksi: "atur-pin", pegawaiId: pegawaiAksiId }) }); const body = await response.json() as { pin?: string; nama?: string; error?: string }; if (!response.ok) { setError(body.error ?? "PIN tidak dapat dibuat."); return; } setPinKiosk({ pin: body.pin ?? "", nama: body.nama ?? "" }); }}>Atur PIN kiosk</button><button type="button" className="delete-pegawai-button" disabled={!pegawaiAksiId || menghapusPegawai} onClick={() => { const person = data.pegawai.find((item) => item.id === pegawaiAksiId); if (person) void hapusPegawai(person); }}>{menghapusPegawai ? "Memproses..." : "Hapus pegawai"}</button></div>}
      {pinKiosk && <div className="notice notice-success" role="status" aria-live="polite"><strong>PIN kiosk untuk {pinKiosk.nama}: {pinKiosk.pin}</strong> Catat sekarang, PIN hanya ditampilkan sekali.<button aria-label="Tutup" onClick={() => setPinKiosk(null)}>×</button></div>}
      <TabelPegawai mode={mode} pegawai={data.pegawai} absensi={data.absensi} batasTerlambat={data.aturan?.batasTerlambat} pencarian={pencarian} setPencarian={setPencarian} filterStatus={filterStatus} setFilterStatus={setFilterStatus} sedangMemuat={sedangMemuat} error={error} catatPulang={catatPulang} izinkanUbahStatus={mode === "rekap"} perbarui={perbaruiStatus} editPegawai={mode === "pegawai" ? bukaFormPegawai : undefined} pegawaiTerpilih={pegawaiTerpilih?.id} bukaDetail={mode === "pegawai" ? (person) => { setPegawaiTerpilih((current) => current?.id === person.id ? null : person); setFormKehadiranTerbuka(false); const record = data.absensi.find((item) => item.pegawaiId === person.id); setStatusForm(record?.status ?? "Hadir"); setKeteranganForm(record?.keterangan ?? ""); } : undefined} renderDetail={mode === "pegawai" ? detailPegawai : undefined} renderMobileDetail={mode === "pegawai" ? detailPegawaiMobile : undefined}/>
    </section>
    {mode === "rekap" && <section className="surface history-note"><strong>Ringkasan kehadiran tanggal terpilih</strong><p>Gunakan filter tanggal untuk melihat catatan harian. Tren 7 hari terakhir dan rekap bulanan tersedia pada Dashboard.</p></section>}
    {formPegawaiTerbuka && <div className="pegawai-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setFormPegawaiTerbuka(false); }}><section className="pegawai-dialog" role="dialog" aria-modal="true" aria-labelledby="pegawai-dialog-title"><div className="section-heading"><div><p className="section-kicker">DATA PERANGKAT DESA</p><h2 id="pegawai-dialog-title">{pegawaiDiedit ? "Ubah Pegawai" : "Tambah Pegawai"}</h2></div><button className="dialog-close" aria-label="Tutup form" onClick={() => setFormPegawaiTerbuka(false)}>×</button></div><form className="pegawai-form" onSubmit={simpanPegawai}><label>Nama lengkap<input autoFocus required value={namaForm} onChange={(event) => setNamaForm(event.target.value)} placeholder="Nama pegawai"/></label><label>NIPD<input required inputMode="numeric" pattern="[0-9]{6,30}" value={nipdForm} onChange={(event) => setNipdForm(event.target.value)} placeholder="6–30 angka"/></label><label>Jabatan<select required value={jabatanForm} onChange={(event) => setJabatanForm(event.target.value as JabatanDesa)}>{JABATAN.map((jabatan) => <option key={jabatan}>{jabatan}</option>)}</select></label>{jabatanForm === "Kepala Dusun (Kasun)" && <label>Dusun<input required value={dusunForm} onChange={(event) => setDusunForm(event.target.value)} placeholder="Contoh: Dusun I"/></label>}<label>Tanggal mulai tugas (opsional)<input type="date" value={tanggalMulaiForm} onChange={(event) => setTanggalMulaiForm(event.target.value)}/></label><label>Tanggal berhenti tugas (opsional)<input type="date" value={tanggalBerhentiForm} onChange={(event) => setTanggalBerhentiForm(event.target.value)}/></label><div className="pegawai-form-actions"><button type="button" className="status-edit-cancel" onClick={() => setFormPegawaiTerbuka(false)}>Batal</button><button type="submit" disabled={menyimpanPegawai}>{menyimpanPegawai ? "Menyimpan..." : pegawaiDiedit ? "Simpan Perubahan" : "Tambah Pegawai"}</button></div>{pegawaiDiedit && <button type="button" className="mobile-delete-pegawai-button" disabled={menghapusPegawai} onClick={async () => { await hapusPegawai(pegawaiDiedit); setFormPegawaiTerbuka(false); }}>{menghapusPegawai ? "Menghapus..." : "Hapus pegawai"}</button>}</form></section></div>}
  </div>;
}
