"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Icon from "@/components/Icon";

type Peran = "ADMIN" | "OPERATOR" | "PIMPINAN" | "PEGAWAI";
interface BarisProfil { id: string; username: string; nama: string; peran: Peran; pegawai_id: string | null; aktif: boolean; wajib_ganti_password: boolean; created_at: string; terakhirLogin: string | null }
interface BarisPegawai { id: string; nama: string; jabatan: string }

const LABEL: Record<Peran, string> = { ADMIN: "Administrator", OPERATOR: "Operator", PIMPINAN: "Pimpinan", PEGAWAI: "Pegawai" };

export default function HalamanPengguna() {
  const [data, setData] = useState<BarisProfil[]>([]);
  const [pegawai, setPegawai] = useState<BarisPegawai[]>([]);
  const [memuat, setMemuat] = useState(true);
  const [error, setError] = useState("");
  const [pesan, setPesan] = useState("");
  const [formTerbuka, setFormTerbuka] = useState(false);
  const [username, setUsername] = useState("");
  const [nama, setNama] = useState("");
  const [peran, setPeran] = useState<Peran>("OPERATOR");
  const [pegawaiId, setPegawaiId] = useState("");
  const [password, setPassword] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);
  const [passwordSementara, setPasswordSementara] = useState("");

  const muat = useCallback(async () => {
    setMemuat(true); setError("");
    try {
      const [penggunaRes, pegawaiRes] = await Promise.all([
        fetch("/api/pengguna", { cache: "no-store" }),
        fetch("/api/rekap", { cache: "no-store" }),
      ]);
      const penggunaBody = await penggunaRes.json() as { data?: BarisProfil[]; error?: string };
      if (!penggunaRes.ok) throw new Error(penggunaBody.error ?? "Data pengguna tidak dapat dimuat.");
      setData(penggunaBody.data ?? []);
      void pegawaiRes;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Data pengguna tidak dapat dimuat.");
    } finally { setMemuat(false); }
  }, []);

  useEffect(() => { void muat(); }, [muat]);

  useEffect(() => {
    // Daftar pegawai untuk menghubungkan peran PEGAWAI.
    void fetch("/api/absensi?tanggal=", { cache: "no-store" })
      .then(async (res) => { if (!res.ok) return; const body = await res.json() as { pegawai?: BarisPegawai[] }; setPegawai((body.pegawai ?? []).map((p) => ({ id: p.id, nama: p.nama, jabatan: p.jabatan }))); })
      .catch(() => undefined);
  }, []);

  async function simpan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setPesan(""); setMenyimpan(true);
    try {
      const response = await fetch("/api/pengguna", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, nama, peran, pegawaiId: peran === "PEGAWAI" ? pegawaiId : null, password }),
      });
      const hasil = await response.json() as { error?: string };
      if (!response.ok) throw new Error(hasil.error ?? "Pengguna tidak dapat dibuat.");
      setPesan(`Pengguna ${username} dibuat.`);
      setUsername(""); setNama(""); setPeran("OPERATOR"); setPegawaiId(""); setPassword(""); setFormTerbuka(false);
      await muat();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Pengguna tidak dapat dibuat."); }
    finally { setMenyimpan(false); }
  }

  async function ubah(id: string, perubahan: Record<string, unknown>) {
    setError(""); setPesan("");
    try {
      const response = await fetch("/api/pengguna", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, ...perubahan }) });
      const hasil = await response.json() as { error?: string };
      if (!response.ok) throw new Error(hasil.error ?? "Perubahan tidak dapat disimpan.");
      setPesan("Perubahan disimpan."); await muat();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Perubahan tidak dapat disimpan."); }
  }

  async function resetPassword(id: string, uname: string) {
    if (!window.confirm(`Reset password untuk ${uname}? Password sementara akan ditampilkan sekali.`)) return;
    setError(""); setPesan(""); setPasswordSementara("");
    try {
      const response = await fetch("/api/pengguna", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
      const hasil = await response.json() as { error?: string; passwordSementara?: string };
      if (!response.ok) throw new Error(hasil.error ?? "Password tidak dapat direset.");
      setPasswordSementara(hasil.passwordSementara ?? "");
      setPesan(`Password ${uname} direset. Salin password sementara di bawah, tidak akan ditampilkan lagi.`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Password tidak dapat direset."); }
  }

  return <div className="records-page">
    <section className="page-intro"><div className="page-intro-copy"><p className="section-kicker">MANAJEMEN AKUN</p><div className="page-title-row"><h2>Kelola Pengguna</h2><button className="add-pegawai-button" onClick={() => setFormTerbuka((b) => !b)}><Icon name="mobile-plus" size={18} strokeWidth={2.2} />{formTerbuka ? "Tutup" : "Tambah"}</button></div><p>Atur akun, peran, dan akses pengguna sistem.</p></div></section>
    {error && <div className="notice notice-error" role="alert">{error}</div>}
    {pesan && <div className="notice notice-success" role="status">{pesan}</div>}
    {passwordSementara && <div className="notice notice-warning" role="alert"><span>Password sementara: <strong className="password-sementara">{passwordSementara}</strong></span></div>}

    {formTerbuka && <section className="surface" aria-labelledby="judul-form-pengguna"><div className="section-heading"><div><p className="section-kicker">AKUN BARU</p><h2 id="judul-form-pengguna">Tambah Pengguna</h2></div></div>
      <form className="pegawai-form" onSubmit={simpan}>
        <label>Username<input required pattern="[a-z0-9._\-]{3,30}" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase())} placeholder="huruf kecil, angka, titik, garis" /></label>
        <label>Nama lengkap<input required value={nama} onChange={(e) => setNama(e.target.value)} /></label>
        <label>Peran<select value={peran} onChange={(e) => setPeran(e.target.value as Peran)}>{(Object.keys(LABEL) as Peran[]).map((p) => <option key={p} value={p}>{LABEL[p]}</option>)}</select></label>
        {peran === "PEGAWAI" && <label>Pegawai terhubung<select required value={pegawaiId} onChange={(e) => setPegawaiId(e.target.value)}><option value="">Pilih pegawai</option>{pegawai.map((p) => <option key={p.id} value={p.id}>{p.nama} · {p.jabatan}</option>)}</select></label>}
        <label>Password awal<input required minLength={10} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Minimal 10 karakter" /></label>
        <div className="pegawai-form-actions"><button type="button" className="status-edit-cancel" onClick={() => setFormTerbuka(false)}>Batal</button><button type="submit" disabled={menyimpan}>{menyimpan ? "Menyimpan..." : "Buat Pengguna"}</button></div>
      </form>
    </section>}

    <section className="surface">
      <div className="section-heading"><div><p className="section-kicker">DAFTAR AKUN</p><h2>Seluruh Pengguna</h2></div></div>
      {memuat ? <div className="loading-state" role="status" aria-busy="true" aria-label="Memuat pengguna">{[1, 2, 3, 4].map((i) => <span key={i} />)}</div>
        : data.length === 0 ? <div className="empty-state" role="status"><strong>Belum ada pengguna</strong><p>Tambahkan pengguna melalui tombol Tambah.</p></div>
        : <div className="attendance-table-wrap"><table className="attendance-table"><thead><tr><th>Username</th><th>Nama</th><th>Peran</th><th>Status</th><th>Pegawai</th><th>Login terakhir</th><th>Aksi</th></tr></thead>
          <tbody>{data.map((p) => <tr key={p.id}>
            <td><strong>{p.username}</strong>{p.wajib_ganti_password && <small className="wajib-ganti">Wajib ganti password</small>}</td>
            <td>{p.nama}</td>
            <td><select aria-label={`Peran ${p.username}`} value={p.peran} onChange={(e) => void ubah(p.id, { peran: e.target.value, pegawaiId: p.pegawai_id })}>{(Object.keys(LABEL) as Peran[]).map((r) => <option key={r} value={r}>{LABEL[r]}</option>)}</select></td>
            <td><span className={`attendance-badge badge-${p.aktif ? "hadir" : "alpha"}`}><i /><span>{p.aktif ? "Aktif" : "Nonaktif"}</span></span></td>
            <td>{p.pegawai_id ?? "—"}</td>
            <td>{p.terakhirLogin ? new Intl.DateTimeFormat("id-ID", { dateStyle: "short", timeStyle: "short" }).format(new Date(p.terakhirLogin)) : "Belum pernah"}</td>
            <td className="aksi-pengguna">
              <button type="button" onClick={() => void ubah(p.id, { aktif: !p.aktif })}>{p.aktif ? "Nonaktifkan" : "Aktifkan"}</button>
              <button type="button" onClick={() => void resetPassword(p.id, p.username)}>Reset password</button>
            </td>
          </tr>)}</tbody></table></div>}
    </section>
  </div>;
}
