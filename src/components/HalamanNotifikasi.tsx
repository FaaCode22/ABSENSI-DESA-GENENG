"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

interface Notifikasi { id: string; jenis: string; judul: string; isi: string; tautan: string | null; dibaca_pada: string | null; dibuat_pada: string }

export default function HalamanNotifikasi() {
  const [daftar, setDaftar] = useState<Notifikasi[]>([]);
  const [belumDibaca, setBelumDibaca] = useState(0);
  const [hanyaBelum, setHanyaBelum] = useState(false);
  const [memuat, setMemuat] = useState(true);
  const [error, setError] = useState("");

  const muat = useCallback(async () => {
    setMemuat(true); setError("");
    try {
      const response = await fetch(`/api/notifikasi?limit=50${hanyaBelum ? "&belumDibaca=1" : ""}`, { cache: "no-store" });
      const body = await response.json() as { data?: Notifikasi[]; belumDibaca?: number; error?: string };
      if (!response.ok) throw new Error(body.error ?? "Notifikasi tidak dapat dimuat.");
      setDaftar(body.data ?? []); setBelumDibaca(body.belumDibaca ?? 0);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Notifikasi tidak dapat dimuat."); }
    finally { setMemuat(false); }
  }, [hanyaBelum]);

  useEffect(() => { void muat(); }, [muat]);

  async function tandaiDibaca(id: string) {
    await fetch("/api/notifikasi", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ aksi: "baca", id }) });
    await muat();
  }
  async function tandaiSemua() {
    await fetch("/api/notifikasi", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ aksi: "baca-semua" }) });
    await muat();
  }

  return <div className="records-page">
    <section className="page-intro"><div className="page-intro-copy"><p className="section-kicker">KOTAK MASUK</p><h2>Notifikasi</h2><p>{belumDibaca} belum dibaca.</p></div>
      <div className="report-date-actions">
        <label style={{ display: "flex", alignItems: "center", gap: "6px" }}><input type="checkbox" checked={hanyaBelum} onChange={(e) => setHanyaBelum(e.target.checked)} style={{ width: "18px", height: "18px" }} /> Belum dibaca saja</label>
        <button type="button" className="export-link" onClick={() => void tandaiSemua()}>Tandai semua dibaca</button>
      </div>
    </section>
    {error && <div className="notice notice-error" role="alert">{error}</div>}
    <section className="surface checkin-card" style={{ padding: "10px 18px" }}>
      {memuat ? <p className="panel-description">Memuat notifikasi...</p> : daftar.length === 0 ? <p className="panel-description">Tidak ada notifikasi.</p> : <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {daftar.map((n) => <li key={n.id} style={{ borderBottom: "1px solid #eef2ef", padding: "12px 0", opacity: n.dibaca_pada ? 0.7 : 1 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" }}>
            <div>
              <strong>{n.judul}</strong>
              <p style={{ margin: "4px 0", fontSize: "13px" }}>{n.isi}</p>
              <small>{new Date(n.dibuat_pada).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB</small>
            </div>
            <div style={{ display: "flex", gap: "8px", alignItems: "flex-start" }}>
              {n.tautan && <Link className="edit-pegawai-button" href={n.tautan}>Buka</Link>}
              {!n.dibaca_pada && <button type="button" className="edit-pegawai-button" onClick={() => void tandaiDibaca(n.id)}>Tandai dibaca</button>}
            </div>
          </div>
        </li>)}
      </ul>}
    </section>
  </div>;
}
