"use client";

import { useCallback, useEffect, useState } from "react";

interface BarisLog {
  id: string; waktu: string; username: string | null; peran: string | null; aksi: string;
  entitas: string | null; entitas_id: string | null; nilai_lama: unknown; nilai_baru: unknown; ip: string | null; user_agent: string | null;
}
const BATAS = 25;

function nilaiRingkas(nilai: unknown): string {
  if (nilai === null || nilai === undefined) return "—";
  const teks = JSON.stringify(nilai);
  return teks.length > 160 ? `${teks.slice(0, 160)}…` : teks;
}

export default function HalamanLog() {
  const [data, setData] = useState<BarisLog[]>([]);
  const [total, setTotal] = useState(0);
  const [halaman, setHalaman] = useState(1);
  const [memuat, setMemuat] = useState(true);
  const [error, setError] = useState("");
  const [dari, setDari] = useState("");
  const [sampai, setSampai] = useState("");
  const [pengguna, setPengguna] = useState("");
  const [aksi, setAksi] = useState("");
  const [entitas, setEntitas] = useState("");

  const muat = useCallback(async () => {
    setMemuat(true); setError("");
    try {
      const q = new URLSearchParams({ halaman: String(halaman) });
      if (dari) q.set("dari", dari);
      if (sampai) q.set("sampai", sampai);
      if (pengguna) q.set("pengguna", pengguna);
      if (aksi) q.set("aksi", aksi);
      if (entitas) q.set("entitas", entitas);
      const response = await fetch(`/api/log?${q.toString()}`, { cache: "no-store" });
      const body = await response.json() as { data?: BarisLog[]; total?: number; error?: string };
      if (!response.ok) throw new Error(body.error ?? "Log tidak dapat dimuat.");
      setData(body.data ?? []); setTotal(body.total ?? 0);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Log tidak dapat dimuat."); }
    finally { setMemuat(false); }
  }, [halaman, dari, sampai, pengguna, aksi, entitas]);

  useEffect(() => { void muat(); }, [muat]);

  const totalHalaman = Math.max(1, Math.ceil(total / BATAS));

  return <div className="records-page">
    <section className="page-intro"><div className="page-intro-copy"><p className="section-kicker">JEJAK AUDIT</p><h2>Log Aktivitas</h2><p>Riwayat tindakan pengguna. Log tidak dapat diubah atau dihapus.</p></div></section>
    <section className="surface">
      <div className="table-toolbar log-toolbar">
        <label className="log-filter">Dari<input type="date" value={dari} onChange={(e) => { setHalaman(1); setDari(e.target.value); }} /></label>
        <label className="log-filter">Sampai<input type="date" value={sampai} onChange={(e) => { setHalaman(1); setSampai(e.target.value); }} /></label>
        <label className="log-filter">Pengguna<input value={pengguna} onChange={(e) => { setHalaman(1); setPengguna(e.target.value); }} placeholder="username" /></label>
        <label className="log-filter">Aksi<input value={aksi} onChange={(e) => { setHalaman(1); setAksi(e.target.value.toUpperCase()); }} placeholder="mis. LOGIN_BERHASIL" /></label>
        <label className="log-filter">Entitas<input value={entitas} onChange={(e) => { setHalaman(1); setEntitas(e.target.value); }} placeholder="mis. profil" /></label>
      </div>
      {error && <div className="notice notice-error" role="alert">{error}</div>}
      {memuat ? <div className="loading-state" role="status" aria-busy="true" aria-label="Memuat log">{[1, 2, 3, 4].map((i) => <span key={i} />)}</div>
        : data.length === 0 ? <div className="empty-state" role="status"><strong>Tidak ada log</strong><p>Ubah filter atau lakukan aktivitas terlebih dahulu.</p></div>
        : <div className="attendance-table-wrap"><table className="attendance-table"><thead><tr><th>Waktu</th><th>Pengguna</th><th>Aksi</th><th>Entitas</th><th>Perubahan</th><th>IP</th></tr></thead>
          <tbody>{data.map((log) => <tr key={log.id}>
            <td className="table-time">{new Intl.DateTimeFormat("id-ID", { dateStyle: "short", timeStyle: "medium" }).format(new Date(log.waktu))}</td>
            <td>{log.username ?? "—"}{log.peran && <small>{log.peran}</small>}</td>
            <td><span className="log-aksi">{log.aksi}</span></td>
            <td>{log.entitas ?? "—"}{log.entitas_id && <small>{log.entitas_id}</small>}</td>
            <td className="log-perubahan"><span className="log-lama">{nilaiRingkas(log.nilai_lama)}</span><span aria-hidden="true">→</span><span className="log-baru">{nilaiRingkas(log.nilai_baru)}</span></td>
            <td>{log.ip ?? "—"}</td>
          </tr>)}</tbody></table></div>}
      <footer className="table-footer">
        <span>Total {total} log · Halaman {halaman} dari {totalHalaman}</span>
        <span className="aksi-pengguna">
          <button type="button" disabled={halaman <= 1} onClick={() => setHalaman((h) => Math.max(1, h - 1))}>Sebelumnya</button>
          <button type="button" disabled={halaman >= totalHalaman} onClick={() => setHalaman((h) => h + 1)}>Berikutnya</button>
        </span>
      </footer>
    </section>
  </div>;
}
