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
  const selisihMenit = Math.max(0, jam * 60 + menit - 480);
  const jamTerlambat = Math.floor(selisihMenit / 60);
  const menitTerlambat = selisihMenit % 60;
  if (jamTerlambat && menitTerlambat) return `Terlambat ${jamTerlambat} jam ${menitTerlambat} menit`;
  if (jamTerlambat) return `Terlambat ${jamTerlambat} jam`;
  return `Terlambat ${menitTerlambat} menit`;
}
function TabelPegawai({ pegawai, absensi, pencarian, setPencarian, filterStatus, setFilterStatus, sedangMemuat, catatPulang, izinkanUbahStatus, perbarui, editPegawai, pilihUntukAbsen }: { pegawai: Pegawai[]; absensi: Catatan[]; pencarian: string; setPencarian: (value: string) => void; filterStatus: string; setFilterStatus: (value: string) => void; sedangMemuat: boolean; catatPulang?: (record: Catatan) => void; izinkanUbahStatus?: boolean; perbarui?: (record: Catatan, status: string, keterangan: string) => Promise<void>; editPegawai?: (pegawai: Pegawai) => void; pilihUntukAbsen?: (pegawai: Pegawai) => void }) {
  const catatanMap = useMemo(() => new Map(absensi.map((record) => [record.pegawaiId, record])), [absensi]);
  const [editId, setEditId] = useState("");
  const [editStatus, setEditStatus] = useState("");
  const [editKeterangan, setEditKeterangan] = useState("");
  const [simpanEdit, setSimpanEdit] = useState(false);
  const rows = useMemo(() => { const query = pencarian.trim().toLocaleLowerCase("id"); return pegawai.filter((person) => { const record = catatanMap.get(person.id); return (!query || `${person.nama} ${person.nipd} ${person.jabatan}`.toLocaleLowerCase("id").includes(query)) && (filterStatus === "Semua status" || (record?.status ?? "Belum Absen") === filterStatus); }); }, [catatanMap, filterStatus, pegawai, pencarian]);
  return <><div className="table-toolbar"><label className="search-control"><span className="visually-hidden">Cari nama, NIPD, atau jabatan pegawai</span><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg><input type="search" placeholder="Cari nama, NIPD, jabatan..." value={pencarian} onChange={(event) => setPencarian(event.target.value)} /></label><label className="status-filter"><span className="visually-hidden">Filter berdasarkan status</span><select value={filterStatus} onChange={(event) => setFilterStatus(event.target.value)}>{statuses.map((status) => <option key={status}>{status}</option>)}</select></label></div><div className="attendance-table-wrap">{sedangMemuat ? <div className="loading-state" role="status" aria-busy="true" aria-label="Memuat daftar kehadiran">{[1, 2, 3, 4].map((row) => <span key={row}/>)}</div> : <table className="attendance-table"><thead><tr><th scope="col">No.</th><th scope="col">Nama Pegawai</th><th scope="col">Jabatan</th><th scope="col">Status</th><th scope="col">Waktu Absensi</th><th scope="col">Keterangan</th></tr></thead><tbody>{rows.map((person, index) => { const record = catatanMap.get(person.id); const status = record?.status ?? "Belum Absen"; const tone = status === "Hadir" ? "hadir" : status === "Terlambat" ? "terlambat" : status === "Belum Absen" ? "belum" : status === "Alpha" ? "alpha" : "khusus"; const keterangan = status === "Terlambat" ? hitungKeterlambatan(record?.jamMasuk) : record?.keterangan || (record?.status === "Alpha" ? "Tidak hadir" : "—"); return <tr key={person.id}><td className="row-number">{String(index + 1).padStart(2, "0")}</td><td><div className="table-person">{izinkanUbahStatus && record ? <button type="button" className="table-person-select" aria-expanded={editId === record.id} onClick={() => { if (editId === record.id) { setEditId(""); return; } setEditId(record.id); setEditStatus(record.status); setEditKeterangan(record.keterangan); }}><span className="person-avatar">{person.nama.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}</span><span><strong>{person.nama}</strong><small>NIPD {person.nipd}</small></span></button> : <span className="table-person-static"><span className="person-avatar">{person.nama.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}</span><span><strong>{person.nama}</strong><small>NIPD {person.nipd}</small></span></span>}</div>{izinkanUbahStatus && record && editId === record.id && <div className="status-editor"><label>Status baru<select value={editStatus} onChange={(event) => setEditStatus(event.target.value)}>{STATUS_ABSENSI.map((item) => <option key={item}>{item}</option>)}</select></label>{["Izin", "Sakit", "Dinas Luar", "Alpha"].includes(editStatus) && <label>Keterangan<input value={editKeterangan} onChange={(event) => setEditKeterangan(event.target.value)} required placeholder="Isi alasan atau tujuan"/></label>}<div><button type="button" disabled={simpanEdit} onClick={async () => { if (!perbarui) return; setSimpanEdit(true); try { await perbarui(record, editStatus, editKeterangan); setEditId(""); } finally { setSimpanEdit(false); } }}>{simpanEdit ? "Menyimpan..." : "Simpan status"}</button><button type="button" className="status-edit-cancel" onClick={() => setEditId("")}>Batal</button></div></div>}</td><td className="job-title">{person.jabatan}<small>{person.kategori.startsWith("Kewilayahan") ? "Kewilayahan" : "Struktural"}</small></td><td><span className={`attendance-badge badge-${tone}`}><i/>{teksStatus[status]}</span></td><td className="table-time">{record?.jamMasuk ? <><strong>{record.jamMasuk}</strong><small>WIB</small>{catatPulang && !record.jamPulang && <button className="checkout-button" onClick={() => catatPulang(record)}>Catat pulang</button>}</> : <span className="time-empty">—</span>}</td><td className="table-note">{keterangan}</td></tr>; })}</tbody></table>}{!sedangMemuat && rows.length === 0 && <div className="empty-state" role="status"><strong>Belum ada hasil</strong><p>Tidak ada pegawai yang cocok dengan pencarian atau filter.</p></div>}</div><div className="attendance-mobile-list">{!sedangMemuat && rows.map((person, index) => { const record = catatanMap.get(person.id); const status = record?.status ?? "Belum Absen"; const tone = status === "Hadir" ? "hadir" : status === "Terlambat" ? "terlambat" : status === "Belum Absen" ? "belum" : status === "Alpha" ? "alpha" : "khusus"; const keterangan = status === "Terlambat" ? hitungKeterlambatan(record?.jamMasuk) : record?.keterangan || (status === "Alpha" ? "Tidak hadir" : ""); const nama = <><span className="person-avatar">{person.nama.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}</span><span><strong>{person.nama}</strong><small>{person.jabatan} · NIPD {person.nipd}</small></span></>; return <article className="attendance-mobile-card" key={person.id}><div className="mobile-card-person">{izinkanUbahStatus && record ? <button type="button" className="table-person-select" aria-expanded={editId === record.id} onClick={() => { if (editId === record.id) { setEditId(""); return; } setEditId(record.id); setEditStatus(record.status); setEditKeterangan(record.keterangan); }}>{nama}</button> : <div className="table-person-static">{nama}</div>}<span className={`attendance-badge badge-${tone}`}><i/>{teksStatus[status]}</span></div><div className="mobile-card-meta"><span>Jam masuk <strong>{record?.jamMasuk ? `${record.jamMasuk} WIB` : "—"}</strong></span>{record?.jamPulang && <span>Jam pulang <strong>{record.jamPulang} WIB</strong></span>}{catatPulang && record?.jamMasuk && !record.jamPulang && <button className="checkout-button" onClick={() => catatPulang(record)}>Catat pulang</button>}{keterangan && <span className="mobile-card-note">{keterangan}</span>}</div>{izinkanUbahStatus && record && editId === record.id && <div className="status-editor"><label>Status baru<select value={editStatus} onChange={(event) => setEditStatus(event.target.value)}>{STATUS_ABSENSI.map((item) => <option key={item}>{item}</option>)}</select></label>{["Izin", "Sakit", "Dinas Luar", "Alpha"].includes(editStatus) && <label>Keterangan<input value={editKeterangan} onChange={(event) => setEditKeterangan(event.target.value)} required placeholder="Isi alasan atau tujuan"/></label>}<div><button type="button" disabled={simpanEdit} onClick={async () => { if (!perbarui) return; setSimpanEdit(true); try { await perbarui(record, editStatus, editKeterangan); setEditId(""); } finally { setSimpanEdit(false); } }}>{simpanEdit ? "Menyimpan..." : "Simpan status"}</button><button type="button" className="status-edit-cancel" onClick={() => setEditId("")}>Batal</button></div></div>}</article>; })}{!sedangMemuat && rows.length === 0 && <div className="empty-state" role="status"><strong>Belum ada hasil</strong><p>Tidak ada pegawai yang cocok dengan pencarian atau filter.</p></div>}</div><footer className="table-footer"><span>Menampilkan {rows.length} dari pegawai terdaftar</span><span>Semua pegawai ditampilkan</span></footer></>;
}

export default function AttendancePage({ mode }: { mode: "rekap" | "pegawai" }) {
  const [tanggal, setTanggal] = useState(tanggalLokal);
  const [data, setData] = useState<ResponApi>({ pegawai: [], absensi: [], ringkasan: null });
  const [pencarian, setPencarian] = useState("");
  const [filterStatus, setFilterStatus] = useState("Semua status");
  const [sedangMemuat, setSedangMemuat] = useState(true);
  const [pesan, setPesan] = useState("");
  const [error, setError] = useState("");
  const [pegawaiDiedit, setPegawaiDiedit] = useState<Pegawai | null>(null);
  const [formPegawaiTerbuka, setFormPegawaiTerbuka] = useState(false);
  const [namaForm, setNamaForm] = useState("");
  const [nipdForm, setNipdForm] = useState("");
  const [jabatanForm, setJabatanForm] = useState<JabatanDesa>("Sekretaris Desa");
  const [menyimpanPegawai, setMenyimpanPegawai] = useState(false);
  const [menghapusPegawai, setMenghapusPegawai] = useState("");
  const [pegawaiAksiId, setPegawaiAksiId] = useState("");
  const [pegawaiAbsenId, setPegawaiAbsenId] = useState("");
  const [statusAbsenForm, setStatusAbsenForm] = useState("Hadir");
  const [jamMasukForm, setJamMasukForm] = useState(() => new Date().toTimeString().slice(0, 5));
  const [keteranganAbsenForm, setKeteranganAbsenForm] = useState("");
  const [menyimpanAbsen, setMenyimpanAbsen] = useState(false);

  useEffect(() => { setSedangMemuat(true); void fetch(`/api/absensi?tanggal=${encodeURIComponent(tanggal)}`, { cache: "no-store" }).then(async (response) => { if (!response.ok) throw new Error("Data absensi tidak dapat dimuat."); setData(await response.json() as ResponApi); }).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Terjadi kesalahan saat memuat data.")).finally(() => setSedangMemuat(false)); }, [tanggal]);

  function bukaFormPegawai(pegawai?: Pegawai) {
    setPegawaiDiedit(pegawai ?? null);
    setNamaForm(pegawai?.nama ?? "");
    setNipdForm(pegawai?.nipd ?? "");
    setJabatanForm((pegawai?.jabatan as JabatanDesa | undefined) ?? "Sekretaris Desa");
    setError(""); setPesan(""); setFormPegawaiTerbuka(true);
  }

  async function simpanPegawai(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setPesan(""); setMenyimpanPegawai(true);
    try {
      const response = await fetch("/api/pegawai", {
        method: pegawaiDiedit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: pegawaiDiedit?.id, nama: namaForm, nipd: nipdForm, jabatan: jabatanForm }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Data pegawai tidak dapat disimpan.");
      const updated = await fetch(`/api/absensi?tanggal=${encodeURIComponent(tanggal)}`, { cache: "no-store" });
      if (!updated.ok) throw new Error("Data tersimpan, tetapi daftar belum berhasil diperbarui.");
      setData(await updated.json() as ResponApi);
      setFormPegawaiTerbuka(false);
      setPesan(pegawaiDiedit ? "Data pegawai berhasil diperbarui." : "Pegawai berhasil ditambahkan.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Data pegawai tidak dapat disimpan."); }
    finally { setMenyimpanPegawai(false); }
  }

  async function hapusPegawai(pegawai: Pegawai) {
    const setuju = window.confirm(`Hapus ${pegawai.nama} (${pegawai.jabatan})? Jika memiliki riwayat absensi, pegawai akan dinonaktifkan agar riwayat tetap tersimpan.`);
    if (!setuju) return;
    setError(""); setPesan(""); setMenghapusPegawai(pegawai.id);
    try {
      const response = await fetch(`/api/pegawai?id=${encodeURIComponent(pegawai.id)}`, { method: "DELETE" });
      const result = await response.json() as { error?: string; dinonaktifkan?: boolean };
      if (!response.ok) throw new Error(result.error ?? "Pegawai tidak dapat dihapus.");
      const updated = await fetch(`/api/absensi?tanggal=${encodeURIComponent(tanggal)}`, { cache: "no-store" });
      if (!updated.ok) throw new Error("Perubahan tersimpan, tetapi daftar belum berhasil diperbarui.");
      setData(await updated.json() as ResponApi);
      setPesan(result.dinonaktifkan ? "Pegawai dinonaktifkan. Riwayat absensinya tetap tersimpan." : "Pegawai berhasil dihapus.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Pegawai tidak dapat dihapus."); }
    finally { setMenghapusPegawai(""); }
  }

  async function simpanKehadiranPegawai(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const pegawai = data.pegawai.find((item) => item.id === pegawaiAbsenId);
    if (!pegawai) return;
    const catatan = data.absensi.find((item) => item.pegawaiId === pegawai.id);
    setError(""); setPesan(""); setMenyimpanAbsen(true);
    try {
      const body = catatan
        ? { aksi: "ubah-status", catatanId: catatan.id, pegawaiId: pegawai.id, tanggal, status: statusAbsenForm, keterangan: keteranganAbsenForm }
        : statusAbsenForm === "Hadir" || statusAbsenForm === "Terlambat"
          ? { pegawaiId: pegawai.id, tanggal, jamMasuk: jamMasukForm }
          : { pegawaiId: pegawai.id, tanggal, status: statusAbsenForm, keterangan: keteranganAbsenForm };
      const response = await fetch("/api/absensi", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Kehadiran tidak dapat disimpan.");
      const updated = await fetch(`/api/absensi?tanggal=${encodeURIComponent(tanggal)}`, { cache: "no-store" });
      if (!updated.ok) throw new Error("Kehadiran tersimpan, tetapi daftar belum berhasil diperbarui.");
      setData(await updated.json() as ResponApi);
      setPesan(catatan ? `Status ${pegawai.nama} berhasil diperbarui.` : `Kehadiran ${pegawai.nama} berhasil dicatat.`);
      setPegawaiAbsenId(""); setKeteranganAbsenForm("");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Kehadiran tidak dapat disimpan."); }
    finally { setMenyimpanAbsen(false); }
  }

  async function catatPulang(record: Catatan) {
    const jamPulang = window.prompt(`Masukkan jam pulang untuk ${data.pegawai.find((person) => person.id === record.pegawaiId)?.nama ?? "pegawai"} (HH:mm):`);
    if (!jamPulang) return;
    setError(""); setPesan("");
    try { const response = await fetch("/api/absensi", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ aksi: "pulang", catatanId: record.id, pegawaiId: record.pegawaiId, tanggal, jamPulang }) }); const result = await response.json() as { error?: string }; if (!response.ok) throw new Error(result.error ?? "Jam pulang tidak dapat dicatat."); setPesan("Jam pulang berhasil dicatat."); const updated = await fetch(`/api/absensi?tanggal=${encodeURIComponent(tanggal)}`, { cache: "no-store" }); setData(await updated.json() as ResponApi); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Jam pulang tidak dapat dicatat."); }
  }

  async function perbaruiStatus(record: Catatan, status: string, keteranganBaru: string) {
    setError(""); setPesan("");
    try {
      const response = await fetch("/api/absensi", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ aksi: "ubah-status", catatanId: record.id, pegawaiId: record.pegawaiId, tanggal, status, keterangan: keteranganBaru }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Status kehadiran tidak dapat diperbarui.");
      const updated = await fetch(`/api/absensi?tanggal=${encodeURIComponent(tanggal)}`, { cache: "no-store" });
      if (!updated.ok) throw new Error("Status tersimpan, tetapi daftar belum berhasil diperbarui.");
      setData(await updated.json() as ResponApi); setPesan("Status kehadiran berhasil diperbarui.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Status kehadiran tidak dapat diperbarui."); throw cause; }
  }

  const jumlah = data.ringkasan?.jumlah;
  const hadir = jumlah?.Hadir ?? 0;
  const terlambat = jumlah?.Terlambat ?? 0;
  const totalHadir = hadir + terlambat;
  const total = data.ringkasan?.totalPegawai ?? data.pegawai.length;
  const persentase = total ? Math.round(totalHadir / total * 100) : 0;
  const judul = mode === "rekap" ? "Rekap Kehadiran" : "Daftar Pegawai";

  return <div className="records-page"><section className="page-intro"><div><p className="section-kicker">ADMINISTRASI BALAI DESA / {mode === "rekap" ? "LAPORAN" : "DATA PEGAWAI"}</p><h2>{judul}</h2><p>{mode === "rekap" ? "Pantau pencatatan kehadiran berdasarkan tanggal dan status." : "Daftar perangkat desa dan status kehadiran harian."}</p></div><label className="date-filter"><span className="visually-hidden">Pilih tanggal kehadiran</span><span aria-hidden="true">▦</span><input type="date" value={tanggal} onChange={(event) => setTanggal(event.target.value)} /></label></section>
      {(error || pesan) && <div className={`notice ${error ? "notice-error" : "notice-success"}`} role={error ? "alert" : "status"} aria-live={error ? "assertive" : "polite"}>{error || pesan}</div>}
    {mode === "rekap" && <section className="stat-grid report-stat-grid" aria-label="Ringkasan tanggal terpilih">{[{ label: "Total Pegawai", value: total, tone: "neutral" }, { label: "Sudah Absen", value: totalHadir, tone: "success" }, { label: "Belum Absen", value: data.ringkasan?.belumAbsen ?? 0, tone: "warning" }, { label: "Terlambat", value: terlambat, tone: "danger" }].map((item, index) => <article className={`stat-card stat-${item.tone}`} key={item.label}><span className="stat-icon stat-symbol">{["♙", "✓", "◷", "!"][index]}</span><div className="stat-copy"><span className="stat-label">{item.label}</span><strong className="stat-value">{sedangMemuat ? "—" : item.value}</strong><span className="stat-foot">{index === 1 ? `${persentase}% dari total pegawai` : "Tanggal terpilih"}</span></div><span className="stat-index">0{index + 1}</span></article>)}</section>}
    <section className="surface attendance-card records-table-card"><div className="section-heading attendance-heading"><div className="section-heading-title"><span className="heading-icon">{mode === "rekap" ? "▥" : "♙"}</span><div><p className="section-kicker">{mode === "rekap" ? "RINGKASAN HARIAN" : "DATA PERANGKAT DESA"}</p><h3>{mode === "rekap" ? `Kehadiran · ${tanggal}` : "Seluruh Pegawai"}</h3></div></div>{mode === "pegawai" ? <button className="add-pegawai-button" onClick={() => bukaFormPegawai()}>+ Tambah Pegawai</button> : <a className="export-link" href={`/api/rekap?tanggal=${encodeURIComponent(tanggal)}&format=csv`}>Ekspor CSV <span>↓</span></a>}</div>
        {mode === "pegawai" && <div className="pegawai-management"><label>Pilih pegawai<select value={pegawaiAksiId} onChange={(event) => setPegawaiAksiId(event.target.value)}><option value="">Pilih pegawai untuk dikelola</option>{data.pegawai.map((pegawai) => <option key={pegawai.id} value={pegawai.id}>{pegawai.nama} · {pegawai.jabatan}</option>)}</select></label><button type="button" disabled={!pegawaiAksiId} onClick={() => { const pegawai = data.pegawai.find((entry) => entry.id === pegawaiAksiId); if (pegawai) bukaFormPegawai(pegawai); }}>Ubah data</button><button type="button" className="delete-pegawai-button" disabled={!pegawaiAksiId || menghapusPegawai === pegawaiAksiId} onClick={() => { const pegawai = data.pegawai.find((entry) => entry.id === pegawaiAksiId); if (pegawai) void hapusPegawai(pegawai); }}>{menghapusPegawai === pegawaiAksiId ? "Memproses..." : "Hapus pegawai"}</button></div>}
        {mode === "pegawai" && <div className="pegawai-absen-picker"><p>Pilih nama pegawai untuk melihat detail dan mengelola kehadiran:</p><div>{data.pegawai.map((pegawai) => { const catatan = data.absensi.find((item) => item.pegawaiId === pegawai.id); return <button type="button" key={pegawai.id} className={pegawaiAbsenId === pegawai.id ? "pegawai-pick-active" : ""} onClick={() => { setPegawaiAbsenId(pegawai.id); setStatusAbsenForm(catatan?.status ?? "Hadir"); setKeteranganAbsenForm(catatan?.keterangan ?? ""); }}><span>{pegawai.nama}</span><small>{catatan ? teksStatus[catatan.status] : "Belum absen"}</small></button>; })}</div></div>}
         <TabelPegawai pegawai={data.pegawai} absensi={data.absensi} pencarian={pencarian} setPencarian={setPencarian} filterStatus={filterStatus} setFilterStatus={setFilterStatus} sedangMemuat={sedangMemuat} catatPulang={catatPulang} izinkanUbahStatus={mode === "rekap"} perbarui={perbaruiStatus} editPegawai={mode === "pegawai" ? (pegawai) => bukaFormPegawai(pegawai) : undefined}/>
        {mode === "pegawai" && pegawaiAbsenId && (() => { const pegawai = data.pegawai.find((item) => item.id === pegawaiAbsenId); const catatan = data.absensi.find((item) => item.pegawaiId === pegawaiAbsenId); if (!pegawai) return null; return <section className="surface employee-detail-card"><div className="employee-detail-header"><div className="employee-photo-placeholder" aria-label="Foto pegawai belum tersedia"><span>{pegawai.nama.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}</span><small>Foto pegawai</small></div><div className="employee-detail-identity"><p className="section-kicker">DETAIL PEGAWAI</p><h2>{pegawai.nama}</h2><p>{pegawai.jabatan}</p><span className="employee-nipd">NIPD {pegawai.nipd}</span></div><button className="dialog-close employee-detail-close" aria-label="Tutup detail pegawai" onClick={() => setPegawaiAbsenId("")}>×</button></div><div className="employee-detail-attendance"><div><span>Status tanggal {tanggal}</span><strong>{catatan ? teksStatus[catatan.status] : "Belum absen"}</strong></div>{catatan?.jamMasuk && <div><span>Jam masuk</span><strong>{catatan.jamMasuk} WIB</strong></div>}{catatan?.jamPulang && <div><span>Jam pulang</span><strong>{catatan.jamPulang} WIB</strong></div>}</div><form className="pegawai-form employee-status-form" onSubmit={simpanKehadiranPegawai}><h3>{catatan ? "Ubah status kehadiran" : "Catat kehadiran"}</h3><label>Status kehadiran<select value={statusAbsenForm} onChange={(event) => setStatusAbsenForm(event.target.value)}>{STATUS_ABSENSI.map((status) => <option key={status}>{status}</option>)}</select></label>{["Hadir", "Terlambat"].includes(statusAbsenForm) && <label>Jam masuk<input type="time" required value={jamMasukForm} onChange={(event) => setJamMasukForm(event.target.value)}/></label>}{["Izin", "Sakit", "Dinas Luar", "Alpha"].includes(statusAbsenForm) && <label>Keterangan<input required value={keteranganAbsenForm} onChange={(event) => setKeteranganAbsenForm(event.target.value)} placeholder="Isi alasan atau tujuan"/></label>}<div className="pegawai-form-actions"><button type="button" className="status-edit-cancel" onClick={() => setPegawaiAbsenId("")}>Tutup detail</button><button type="submit" disabled={menyimpanAbsen}>{menyimpanAbsen ? "Menyimpan..." : catatan ? "Simpan Perubahan Status" : "Catat Kehadiran"}</button></div></form></section>; })()}
    </section>
     {mode === "rekap" && <section className="surface history-note"><strong>Ringkasan kehadiran tanggal terpilih</strong><p>Gunakan filter tanggal untuk melihat catatan harian. Tren 7 hari terakhir dan rekap bulanan tersedia pada Dashboard.</p></section>}
     {formPegawaiTerbuka && <div className="pegawai-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setFormPegawaiTerbuka(false); }}><section className="pegawai-dialog" role="dialog" aria-modal="true" aria-labelledby="pegawai-dialog-title"><div className="section-heading"><div><p className="section-kicker">DATA PERANGKAT DESA</p><h2 id="pegawai-dialog-title">{pegawaiDiedit ? "Ubah Pegawai" : "Tambah Pegawai"}</h2></div><button className="dialog-close" aria-label="Tutup form" onClick={() => setFormPegawaiTerbuka(false)}>×</button></div><form className="pegawai-form" onSubmit={simpanPegawai}><label>Nama lengkap<input autoFocus required value={namaForm} onChange={(event) => setNamaForm(event.target.value)} placeholder="Nama pegawai"/></label><label>NIPD<input required inputMode="numeric" pattern="[0-9]{6,30}" value={nipdForm} onChange={(event) => setNipdForm(event.target.value)} placeholder="6–30 angka"/></label><label>Jabatan<select required value={jabatanForm} onChange={(event) => setJabatanForm(event.target.value as JabatanDesa)}>{JABATAN.map((jabatan) => <option key={jabatan}>{jabatan}</option>)}</select></label><div className="pegawai-form-actions"><button type="button" className="status-edit-cancel" onClick={() => setFormPegawaiTerbuka(false)}>Batal</button><button type="submit" disabled={menyimpanPegawai}>{menyimpanPegawai ? "Menyimpan..." : pegawaiDiedit ? "Simpan Perubahan" : "Tambah Pegawai"}</button></div></form></section></div>}
  </div>;
}
