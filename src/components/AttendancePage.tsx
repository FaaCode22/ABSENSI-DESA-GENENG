"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { STATUS_ABSENSI } from "@/domain/CatatanAbsensi";
import type { JabatanDesa } from "@/domain/PegawaiDesa";

type Pegawai = { id: string; nama: string; nipd: string; jabatan: string; kategori: string };
type Catatan = { id: string; pegawaiId: string; tanggal: string; status: (typeof STATUS_ABSENSI)[number]; jamMasuk?: string; jamPulang?: string; keterangan: string };
type ResponApi = { pegawai: Pegawai[]; absensi: Catatan[]; ringkasan: { jumlah: Record<string, number>; totalPegawai: number; belumAbsen: number } | null; error?: string };

const JABATAN: JabatanDesa[] = ["Kepala Desa", "Sekretaris Desa", "Kaur Tata Usaha dan Umum", "Kaur Keuangan", "Kaur Perencanaan", "Kasi Pemerintahan", "Kasi Kesejahteraan", "Kasi Pelayanan", "Kepala Dusun (Kasun)"];
const statuses = ["Semua status", "Hadir", "Terlambat", "Dinas Luar", "Izin", "Sakit", "Alpha", "Belum Absen"];
const teksStatus: Record<string, string> = { Hadir: "Hadir", Terlambat: "Terlambat", "Dinas Luar": "Dinas luar", Izin: "Izin", Sakit: "Sakit", Alpha: "Alpha", "Belum Absen": "Belum absen" };
function tanggalLokal() { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`; }
function hitungKeterlambatan(jamMasuk?: string) {
  if (!jamMasuk) return "Terlambat";
  const [jam, menit] = jamMasuk.split(":").map(Number);
  const selisih = Math.max(0, jam * 60 + menit - 480);
  const jamTerlambat = Math.floor(selisih / 60);
  const menitTerlambat = selisih % 60;
  if (jamTerlambat && menitTerlambat) return `Terlambat ${jamTerlambat} jam ${menitTerlambat} menit`;
  if (jamTerlambat) return `Terlambat ${jamTerlambat} jam`;
  return `Terlambat ${menitTerlambat} menit`;
}

function TabelPegawai({ pegawai, absensi, pencarian, setPencarian, filterStatus, setFilterStatus, sedangMemuat, catatPulang, izinkanUbahStatus, perbarui, editPegawai, lihatDetail }: {
  pegawai: Pegawai[]; absensi: Catatan[]; pencarian: string; setPencarian: (value: string) => void;
  filterStatus: string; setFilterStatus: (value: string) => void; sedangMemuat: boolean;
  catatPulang?: (record: Catatan) => void; izinkanUbahStatus?: boolean;
  perbarui?: (record: Catatan, status: string, keterangan: string) => Promise<void>;
  editPegawai?: (pegawai: Pegawai) => void; lihatDetail?: (pegawai: Pegawai) => void;
}) {
  const catatanMap = useMemo(() => new Map(absensi.map((record) => [record.pegawaiId, record])), [absensi]);
  const [editId, setEditId] = useState("");
  const [editStatus, setEditStatus] = useState("");
  const [editKeterangan, setEditKeterangan] = useState("");
  const [sedangMengubah, setSedangMengubah] = useState(false);
  const rows = useMemo(() => {
    const query = pencarian.trim().toLocaleLowerCase("id");
    return pegawai.filter((person) => {
      const record = catatanMap.get(person.id);
      return (!query || `${person.nama} ${person.nipd} ${person.jabatan}`.toLocaleLowerCase("id").includes(query))
        && (filterStatus === "Semua status" || (record?.status ?? "Belum Absen") === filterStatus);
    });
  }, [catatanMap, filterStatus, pegawai, pencarian]);

  function statusTone(status: string) {
    if (status === "Hadir") return "hadir";
    if (status === "Terlambat") return "terlambat";
    if (status === "Alpha") return "alpha";
    if (status === "Belum Absen") return "belum";
    return "khusus";
  }

  function keterangan(record?: Catatan) {
    if (!record) return "—";
    if (record.status === "Terlambat") return hitungKeterlambatan(record.jamMasuk);
    return record.keterangan || (record.status === "Alpha" ? "Tidak hadir" : "—");
  }

  function bukaEditor(record: Catatan) {
    setEditId((current) => current === record.id ? "" : record.id);
    setEditStatus(record.status);
    setEditKeterangan(record.keterangan);
  }

  async function simpanEditor(record: Catatan) {
    if (!perbarui) return;
    setSedangMengubah(true);
    try { await perbarui(record, editStatus, editKeterangan); setEditId(""); }
    finally { setSedangMengubah(false); }
  }

  function editorStatus(record: Catatan) {
    if (!izinkanUbahStatus || editId !== record.id) return null;
    return <div className="status-editor" onClick={(event) => event.stopPropagation()}><label>Status baru<select value={editStatus} onChange={(event) => setEditStatus(event.target.value)}>{STATUS_ABSENSI.map((status) => <option key={status}>{status}</option>)}</select></label>{["Izin", "Sakit", "Dinas Luar", "Alpha"].includes(editStatus) && <label>Keterangan<input required value={editKeterangan} onChange={(event) => setEditKeterangan(event.target.value)} placeholder="Isi alasan atau tujuan"/></label>}<div><button type="button" disabled={sedangMengubah} onClick={() => void simpanEditor(record)}>{sedangMengubah ? "Menyimpan..." : "Simpan status"}</button><button type="button" className="status-edit-cancel" onClick={() => setEditId("")}>Batal</button></div></div>;
  }

  function namaPegawai(person: Pegawai, record?: Catatan) {
    const isi = <><span className="person-avatar">{person.nama.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}</span><span><strong>{person.nama}</strong><small>NIPD {person.nipd}</small></span></>;
    if (lihatDetail) return <button type="button" className="table-person-select" aria-label={`Lihat detail ${person.nama}`} onClick={(event) => { event.stopPropagation(); lihatDetail(person); }}>{isi}</button>;
    if (izinkanUbahStatus && record) return <button type="button" className="table-person-select" aria-expanded={editId === record.id} onClick={(event) => { event.stopPropagation(); bukaEditor(record); }}>{isi}</button>;
    return <span className="table-person-static">{isi}</span>;
  }

  return <>
    <div className="table-toolbar"><label className="search-control"><span className="visually-hidden">Cari nama, NIPD, atau jabatan pegawai</span><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg><input type="search" placeholder="Cari nama, NIPD, jabatan..." value={pencarian} onChange={(event) => setPencarian(event.target.value)}/></label><label className="status-filter"><span className="visually-hidden">Filter berdasarkan status</span><select value={filterStatus} onChange={(event) => setFilterStatus(event.target.value)}>{statuses.map((status) => <option key={status}>{status}</option>)}</select></label></div>
    {sedangMemuat ? <div className="loading-state" role="status" aria-busy="true" aria-label="Memuat daftar pegawai">{[1, 2, 3, 4].map((item) => <span key={item}/>)}</div> : rows.length === 0 ? <div className="empty-state" role="status"><strong>{pegawai.length ? "Tidak ada hasil" : "Data pegawai belum tersedia"}</strong><p>{pegawai.length ? "Ubah pencarian atau filter status." : "Pastikan database Supabase sudah terhubung dan berisi data pegawai."}</p></div> : <>
      <div className="attendance-table-wrap"><table className="attendance-table"><thead><tr><th scope="col">No.</th><th scope="col">Nama Pegawai</th><th scope="col">Jabatan</th><th scope="col">Status</th><th scope="col">Waktu Absensi</th><th scope="col">Keterangan</th>{editPegawai && <th scope="col">Aksi</th>}</tr></thead><tbody>{rows.map((person, index) => {
        const record = catatanMap.get(person.id); const status = record?.status ?? "Belum Absen";
        return <tr key={person.id}><td className="row-number">{String(index + 1).padStart(2, "0")}</td><td><div className="table-person">{namaPegawai(person, record)}</div>{editorStatus(record ?? { id: "", pegawaiId: person.id, tanggal: "", status: "Hadir", keterangan: "" })}</td><td className="job-title">{person.jabatan}<small>{person.kategori}</small></td><td><span className={`attendance-badge badge-${statusTone(status)}`}><i/>{teksStatus[status] ?? status}</span></td><td className="table-time">{record?.jamMasuk ? <><strong>{record.jamMasuk}</strong><small>WIB</small>{record.jamPulang && <small className="pulang-time">Pulang {record.jamPulang}</small>}{catatPulang && !record.jamPulang && <button className="checkout-button" onClick={() => catatPulang(record)}>Catat pulang</button>}</> : <span className="time-empty">—</span>}</td><td className="table-note">{keterangan(record)}</td>{editPegawai && <td><button className="edit-pegawai-button" onClick={() => editPegawai(person)}>Edit</button></td>}</tr>;
      })}</tbody></table></div>
      <div className="attendance-mobile-list">{rows.map((person) => { const record = catatanMap.get(person.id); const status = record?.status ?? "Belum Absen"; return <article className="attendance-mobile-card" key={person.id}><div className="mobile-card-person"><div className="table-person">{namaPegawai(person, record)}</div>{!lihatDetail && <span className={`attendance-badge badge-${statusTone(status)}`}><i/>{teksStatus[status] ?? status}</span>}</div>{editPegawai && <button className="edit-pegawai-button" onClick={() => editPegawai(person)}>Ubah data pegawai</button>}{editorStatus(record ?? { id: "", pegawaiId: person.id, tanggal: "", status: "Hadir", keterangan: "" })}{!lihatDetail && <div className="mobile-card-meta"><span>Jabatan <strong>{person.jabatan}</strong></span><span>NIPD <strong>{person.nipd}</strong></span><span>Masuk <strong>{record?.jamMasuk ? `${record.jamMasuk} WIB` : "—"}</strong></span>{record?.jamPulang && <span>Pulang <strong>{record.jamPulang} WIB</strong></span>}<span>{keterangan(record)}</span>{catatPulang && record?.jamMasuk && !record.jamPulang && <button className="checkout-button" onClick={() => catatPulang(record)}>Catat pulang</button>}</div>}</article>; })}</div>
    </>}
    <footer className="table-footer"><span>Menampilkan {rows.length} dari {pegawai.length} pegawai</span><span>{lihatDetail ? "Pilih nama untuk melihat detail" : "Data kehadiran tanggal terpilih"}</span></footer>
  </>;
}

export default function AttendancePage({ mode }: { mode: "rekap" | "pegawai" }) {
  const [tanggal, setTanggal] = useState(tanggalLokal);
  const [data, setData] = useState<ResponApi>({ pegawai: [], absensi: [], ringkasan: null });
  const [pencarian, setPencarian] = useState("");
  const [filterStatus, setFilterStatus] = useState("Semua status");
  const [sedangMemuat, setSedangMemuat] = useState(true);
  const [error, setError] = useState("");
  const [pesan, setPesan] = useState("");
  const [pegawaiDipilih, setPegawaiDipilih] = useState<Pegawai | null>(null);
  const [pegawaiDiedit, setPegawaiDiedit] = useState<Pegawai | null>(null);
  const [formPegawaiTerbuka, setFormPegawaiTerbuka] = useState(false);
  const [namaForm, setNamaForm] = useState("");
  const [nipdForm, setNipdForm] = useState("");
  const [jabatanForm, setJabatanForm] = useState<JabatanDesa>("Sekretaris Desa");
  const [menyimpanPegawai, setMenyimpanPegawai] = useState(false);
  const [menghapusPegawai, setMenghapusPegawai] = useState(false);
  const [pegawaiAksiId, setPegawaiAksiId] = useState("");
  const [statusForm, setStatusForm] = useState("Hadir");
  const [jamMasukForm, setJamMasukForm] = useState(() => new Date().toTimeString().slice(0, 5));
  const [keteranganForm, setKeteranganForm] = useState("");
  const [menyimpanStatus, setMenyimpanStatus] = useState(false);

  async function muatData() {
    const response = await fetch(`/api/absensi?tanggal=${encodeURIComponent(tanggal)}`, { cache: "no-store" });
    const body = await response.json() as ResponApi;
    if (!response.ok) throw new Error(body.error ?? "Data kehadiran tidak dapat dimuat.");
    setData(body);
  }
  useEffect(() => {
    let aktif = true;
    setSedangMemuat(true);
    void fetch(`/api/absensi?tanggal=${encodeURIComponent(tanggal)}`, { cache: "no-store" })
      .then(async (response) => { const body = await response.json() as ResponApi; if (!response.ok) throw new Error(body.error ?? "Data kehadiran tidak dapat dimuat."); if (aktif) setData(body); })
      .catch((cause: unknown) => { if (aktif) setError(cause instanceof Error ? cause.message : "Data kehadiran tidak dapat dimuat."); })
      .finally(() => { if (aktif) setSedangMemuat(false); });
    return () => { aktif = false; };
  }, [tanggal]);

  function bukaFormPegawai(pegawai?: Pegawai) {
    setPegawaiDiedit(pegawai ?? null);
    setNamaForm(pegawai?.nama ?? ""); setNipdForm(pegawai?.nipd ?? "");
    setJabatanForm((pegawai?.jabatan as JabatanDesa | undefined) ?? "Sekretaris Desa");
    setError(""); setPesan(""); setFormPegawaiTerbuka(true);
  }

  async function simpanPegawai(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setPesan(""); setMenyimpanPegawai(true);
    try {
      const response = await fetch("/api/pegawai", { method: pegawaiDiedit ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: pegawaiDiedit?.id, nama: namaForm, nipd: nipdForm, jabatan: jabatanForm }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Data pegawai tidak dapat disimpan.");
      await muatData(); setFormPegawaiTerbuka(false); setPesan(pegawaiDiedit ? "Data pegawai diperbarui." : "Pegawai ditambahkan.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Data pegawai tidak dapat disimpan."); }
    finally { setMenyimpanPegawai(false); }
  }

  async function hapusPegawai(pegawai: Pegawai) {
    if (!window.confirm(`Hapus ${pegawai.nama}? Jika memiliki riwayat, pegawai akan dinonaktifkan agar riwayat tetap tersimpan.`)) return;
    setError(""); setPesan(""); setMenghapusPegawai(true);
    try {
      const response = await fetch(`/api/pegawai?id=${encodeURIComponent(pegawai.id)}`, { method: "DELETE" });
      const result = await response.json() as { error?: string; dinonaktifkan?: boolean };
      if (!response.ok) throw new Error(result.error ?? "Pegawai tidak dapat dihapus.");
      setPegawaiDipilih(null); await muatData();
      setPesan(result.dinonaktifkan ? "Pegawai dinonaktifkan; riwayat absensi tetap tersimpan." : "Pegawai berhasil dihapus.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Pegawai tidak dapat dihapus."); }
    finally { setMenghapusPegawai(false); }
  }

  async function simpanStatus(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!pegawaiDipilih) return;
    const record = data.absensi.find((item) => item.pegawaiId === pegawaiDipilih.id);
    setError(""); setPesan(""); setMenyimpanStatus(true);
    try {
      const body = record
        ? { aksi: "ubah-status", catatanId: record.id, pegawaiId: pegawaiDipilih.id, tanggal, status: statusForm, keterangan: keteranganForm }
        : statusForm === "Hadir" || statusForm === "Terlambat"
          ? { pegawaiId: pegawaiDipilih.id, tanggal, jamMasuk: jamMasukForm }
          : { pegawaiId: pegawaiDipilih.id, tanggal, status: statusForm, keterangan: keteranganForm };
      const response = await fetch("/api/absensi", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Status kehadiran tidak dapat disimpan.");
      await muatData(); setPesan(record ? "Status kehadiran diperbarui." : "Kehadiran berhasil dicatat.");
      setPegawaiDipilih(null); setKeteranganForm("");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Status kehadiran tidak dapat disimpan."); }
    finally { setMenyimpanStatus(false); }
  }

  async function perbaruiStatus(record: Catatan, status: string, keterangan: string) {
    setError(""); setPesan("");
    const response = await fetch("/api/absensi", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ aksi: "ubah-status", catatanId: record.id, pegawaiId: record.pegawaiId, tanggal, status, keterangan }) });
    const result = await response.json() as { error?: string };
    if (!response.ok) { setError(result.error ?? "Status tidak dapat diperbarui."); throw new Error(result.error); }
    await muatData(); setPesan("Status kehadiran diperbarui.");
  }

  async function catatPulang(record: Catatan) {
    const jamPulang = window.prompt("Masukkan jam pulang (HH:mm):");
    if (!jamPulang) return;
    try {
      const response = await fetch("/api/absensi", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ aksi: "pulang", catatanId: record.id, pegawaiId: record.pegawaiId, tanggal, jamPulang }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Jam pulang tidak dapat dicatat.");
      await muatData(); setPesan("Jam pulang berhasil dicatat.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Jam pulang tidak dapat dicatat."); }
  }

  const hadir = data.ringkasan?.jumlah.Hadir ?? 0;
  const terlambat = data.ringkasan?.jumlah.Terlambat ?? 0;
  const total = data.ringkasan?.totalPegawai ?? data.pegawai.length;
  const hadirTotal = hadir + terlambat;
  const persentase = total ? Math.round(hadirTotal / total * 100) : 0;
  const judul = mode === "rekap" ? "Rekap Kehadiran" : "Daftar Pegawai";

  return <div className="records-page"><section className="page-intro"><div><p className="section-kicker">ADMINISTRASI BALAI DESA / {mode === "rekap" ? "LAPORAN" : "DATA PEGAWAI"}</p><h2>{judul}</h2><p>{mode === "rekap" ? "Pantau pencatatan kehadiran berdasarkan tanggal dan status." : "Pilih nama pegawai pada daftar untuk melihat detail."}</p></div><label className="date-filter"><span className="visually-hidden">Pilih tanggal kehadiran</span><span aria-hidden="true">▦</span><input type="date" value={tanggal} onChange={(event) => setTanggal(event.target.value)}/></label></section>
    {(error || pesan) && <div className={`notice ${error ? "notice-error" : "notice-success"}`} role={error ? "alert" : "status"} aria-live={error ? "assertive" : "polite"}>{error || pesan}</div>}
    {mode === "rekap" && <section className="stat-grid report-stat-grid" aria-label="Ringkasan tanggal terpilih">{[{ label: "Total Pegawai", value: total, tone: "neutral" }, { label: "Sudah Absen", value: hadirTotal, tone: "success" }, { label: "Belum Absen", value: data.ringkasan?.belumAbsen ?? 0, tone: "warning" }, { label: "Terlambat", value: terlambat, tone: "danger" }].map((item, index) => <article className={`stat-card stat-${item.tone}`} key={item.label}><span className="stat-icon stat-symbol">{["♙", "✓", "◷", "!"][index]}</span><div className="stat-copy"><span className="stat-label">{item.label}</span><strong className="stat-value">{sedangMemuat ? "—" : item.value}</strong><span className="stat-foot">{index === 1 ? `${persentase}% dari total pegawai` : "Tanggal terpilih"}</span></div><span className="stat-index">0{index + 1}</span></article>)}</section>}
    <section className="surface attendance-card records-table-card"><div className="section-heading attendance-heading"><div className="section-heading-title"><span className="heading-icon">{mode === "rekap" ? "▥" : "♙"}</span><div><p className="section-kicker">{mode === "rekap" ? "RINGKASAN HARIAN" : "DATA PERANGKAT DESA"}</p><h3>{mode === "rekap" ? `Kehadiran · ${tanggal}` : "Seluruh Pegawai"}</h3></div></div>{mode === "pegawai" ? <button className="add-pegawai-button" onClick={() => bukaFormPegawai()}>+ Tambah Pegawai</button> : <a className="export-link" href={`/api/rekap?tanggal=${encodeURIComponent(tanggal)}&format=csv`}>Ekspor CSV <span>↓</span></a>}</div>
      {mode === "pegawai" && <div className="pegawai-management"><label>Pilih pegawai untuk dikelola<select value={pegawaiAksiId} onChange={(event) => setPegawaiAksiId(event.target.value)}><option value="">Pilih pegawai</option>{data.pegawai.map((person) => <option key={person.id} value={person.id}>{person.nama} · {person.jabatan}</option>)}</select></label><button type="button" disabled={!pegawaiAksiId} onClick={() => { const person = data.pegawai.find((item) => item.id === pegawaiAksiId); if (person) bukaFormPegawai(person); }}>Ubah data</button><button type="button" className="delete-pegawai-button" disabled={!pegawaiAksiId || menghapusPegawai} onClick={() => { const person = data.pegawai.find((item) => item.id === pegawaiAksiId); if (person) void hapusPegawai(person); }}>{menghapusPegawai ? "Memproses..." : "Hapus pegawai"}</button></div>}
      <TabelPegawai pegawai={data.pegawai} absensi={data.absensi} pencarian={pencarian} setPencarian={setPencarian} filterStatus={filterStatus} setFilterStatus={setFilterStatus} sedangMemuat={sedangMemuat} catatPulang={catatPulang} izinkanUbahStatus={mode === "rekap"} perbarui={perbaruiStatus} editPegawai={mode === "pegawai" ? bukaFormPegawai : undefined} lihatDetail={mode === "pegawai" ? (person) => { const record = data.absensi.find((item) => item.pegawaiId === person.id); setPegawaiDipilih((current) => current?.id === person.id ? null : person); setStatusForm(record?.status ?? "Hadir"); setKeteranganForm(record?.keterangan ?? ""); } : undefined}/>
    </section>
    {mode === "pegawai" && pegawaiDipilih && (() => { const person = pegawaiDipilih; const record = data.absensi.find((item) => item.pegawaiId === person.id); return <section className="surface employee-detail-card"><div className="employee-detail-header"><div className="employee-photo-placeholder" aria-label="Foto pegawai belum tersedia"><span>{person.nama.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}</span><small>Foto pegawai</small></div><div className="employee-detail-identity"><p className="section-kicker">DETAIL PEGAWAI</p><h2>{person.nama}</h2><p>{person.jabatan}</p><span className="employee-nipd">NIPD {person.nipd}</span></div><button className="dialog-close employee-detail-close" aria-label="Tutup detail pegawai" onClick={() => setPegawaiDipilih(null)}>×</button></div><div className="employee-detail-attendance"><div><span>Status · {tanggal}</span><strong>{record ? teksStatus[record.status] : "Belum absen"}</strong></div>{record?.jamMasuk && <div><span>Jam masuk</span><strong>{record.jamMasuk} WIB</strong></div>}{record?.jamPulang && <div><span>Jam pulang</span><strong>{record.jamPulang} WIB</strong></div>}</div><form className="pegawai-form employee-status-form" onSubmit={simpanStatus}><h3>{record ? "Ubah status kehadiran" : "Catat kehadiran"}</h3><label>Status kehadiran<select value={statusForm} onChange={(event) => setStatusForm(event.target.value)}>{STATUS_ABSENSI.map((status) => <option key={status}>{status}</option>)}</select></label>{["Hadir", "Terlambat"].includes(statusForm) && <label>Jam masuk<input type="time" required value={jamMasukForm} onChange={(event) => setJamMasukForm(event.target.value)}/></label>}{["Izin", "Sakit", "Dinas Luar", "Alpha"].includes(statusForm) && <label>Keterangan<input required value={keteranganForm} onChange={(event) => setKeteranganForm(event.target.value)} placeholder="Isi alasan atau tujuan"/></label>}<div className="pegawai-form-actions"><button type="button" className="status-edit-cancel" onClick={() => setPegawaiDipilih(null)}>Tutup detail</button><button type="submit" disabled={menyimpanStatus}>{menyimpanStatus ? "Menyimpan..." : record ? "Simpan perubahan" : "Catat kehadiran"}</button></div></form></section>; })()}
    {mode === "rekap" && <section className="surface history-note"><strong>Ringkasan kehadiran tanggal terpilih</strong><p>Gunakan filter tanggal untuk melihat catatan harian. Tren 7 hari terakhir dan rekap bulanan tersedia pada Dashboard.</p></section>}
    {formPegawaiTerbuka && <div className="pegawai-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setFormPegawaiTerbuka(false); }}><section className="pegawai-dialog" role="dialog" aria-modal="true" aria-labelledby="pegawai-dialog-title"><div className="section-heading"><div><p className="section-kicker">DATA PERANGKAT DESA</p><h2 id="pegawai-dialog-title">{pegawaiDiedit ? "Ubah Pegawai" : "Tambah Pegawai"}</h2></div><button className="dialog-close" aria-label="Tutup form" onClick={() => setFormPegawaiTerbuka(false)}>×</button></div><form className="pegawai-form" onSubmit={simpanPegawai}><label>Nama lengkap<input autoFocus required value={namaForm} onChange={(event) => setNamaForm(event.target.value)} placeholder="Nama pegawai"/></label><label>NIPD<input required inputMode="numeric" pattern="[0-9]{6,30}" value={nipdForm} onChange={(event) => setNipdForm(event.target.value)} placeholder="6–30 angka"/></label><label>Jabatan<select required value={jabatanForm} onChange={(event) => setJabatanForm(event.target.value as JabatanDesa)}>{JABATAN.map((jabatan) => <option key={jabatan}>{jabatan}</option>)}</select></label><div className="pegawai-form-actions"><button type="button" className="status-edit-cancel" onClick={() => setFormPegawaiTerbuka(false)}>Batal</button><button type="submit" disabled={menyimpanPegawai}>{menyimpanPegawai ? "Menyimpan..." : pegawaiDiedit ? "Simpan Perubahan" : "Tambah Pegawai"}</button></div></form></section></div>}
  </div>;
}
