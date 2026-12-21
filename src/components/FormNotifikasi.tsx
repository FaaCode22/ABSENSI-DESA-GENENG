"use client";

import { useEffect, useState, type FormEvent } from "react";

interface Preferensi { email_notifikasi: string | null; no_whatsapp: string | null; notif_eksternal_pengingat: boolean; notif_eksternal_pengajuan: boolean; terima_ringkasan: boolean }

export default function FormNotifikasi({ peran }: { peran: string }) {
  const [email, setEmail] = useState("");
  const [wa, setWa] = useState("");
  const [pengingat, setPengingat] = useState(false);
  const [pengajuan, setPengajuan] = useState(false);
  const [ringkasan, setRingkasan] = useState(false);
  const [pesan, setPesan] = useState("");
  const [error, setError] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);

  useEffect(() => {
    void fetch("/api/profil/notifikasi", { cache: "no-store" })
      .then(async (r) => { if (!r.ok) return; const b = await r.json() as { data: Preferensi | null }; if (!b.data) return; setEmail(b.data.email_notifikasi ?? ""); setWa(b.data.no_whatsapp ?? ""); setPengingat(b.data.notif_eksternal_pengingat); setPengajuan(b.data.notif_eksternal_pengajuan); setRingkasan(b.data.terima_ringkasan); })
      .catch(() => undefined);
  }, []);

  async function simpan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setPesan(""); setMenyimpan(true);
    try {
      const response = await fetch("/api/profil/notifikasi", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ emailNotifikasi: email, noWhatsapp: wa, notifEksternalPengingat: pengingat, notifEksternalPengajuan: pengajuan, terimaRingkasan: ringkasan }) });
      const hasil = await response.json() as { error?: string };
      if (!response.ok) throw new Error(hasil.error ?? "Preferensi tidak dapat disimpan.");
      setPesan("Preferensi notifikasi disimpan.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Preferensi tidak dapat disimpan.");
    } finally { setMenyimpan(false); }
  }

  return <section className="surface" aria-labelledby="judul-notifikasi-profil">
    <div className="section-heading"><div><p className="section-kicker">NOTIFIKASI</p><h2 id="judul-notifikasi-profil">Notifikasi</h2></div></div>
    <p className="panel-description">Notifikasi dalam aplikasi (lonceng) selalu aktif. Email/WhatsApp baru terkirim bila admin mengaktifkan salurannya dan kontak terisi.</p>
    {error && <div className="notice notice-error" role="alert">{error}</div>}
    {pesan && <div className="notice notice-success" role="status">{pesan}</div>}
    <form className="pegawai-form" onSubmit={simpan}>
      <label>Email notifikasi<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@contoh.id"/></label>
      <label>Nomor WhatsApp<input value={wa} onChange={(e) => setWa(e.target.value)} placeholder="+6281234567890"/></label>
      <label style={{ display: "flex", alignItems: "center", gap: "8px" }}><input type="checkbox" checked={pengingat} onChange={(e) => setPengingat(e.target.checked)} style={{ width: "20px", height: "20px" }}/> Kirim pengingat absen ke kontak di atas</label>
      <label style={{ display: "flex", alignItems: "center", gap: "8px" }}><input type="checkbox" checked={pengajuan} onChange={(e) => setPengajuan(e.target.checked)} style={{ width: "20px", height: "20px" }}/> Kirim kabar pengajuan ke kontak di atas</label>
      {peran === "ADMIN" || peran === "PIMPINAN" ? <label style={{ display: "flex", alignItems: "center", gap: "8px" }}><input type="checkbox" checked={ringkasan} onChange={(e) => setRingkasan(e.target.checked)} style={{ width: "20px", height: "20px" }}/> Terima ringkasan harian</label> : null}
      <div className="pegawai-form-actions"><button type="submit" disabled={menyimpan}>{menyimpan ? "Menyimpan..." : "Simpan preferensi"}</button></div>
    </form>
  </section>;
}
