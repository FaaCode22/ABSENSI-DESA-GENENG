"use client";

import { useState } from "react";

interface Hasil { nama: string; status?: string; jamMasuk?: string | null; jamPulang?: string | null; keterangan?: string }

export default function HalamanKiosk({ aktif }: { aktif: boolean }) {
  const [nipd, setNipd] = useState("");
  const [pin, setPin] = useState("");
  const [sedang, setSedang] = useState(false);
  const [hasil, setHasil] = useState<Hasil | null>(null);
  const [pesan, setPesan] = useState("");
  const [butuhKonfirmasi, setButuhKonfirmasi] = useState(false);

  function ketik(angka: string) {
    setPesan("");
    if (pin.length < 6) setPin((p) => (p + angka).slice(0, 6));
  }

  async function kirim(konfirmasi = false) {
    if (!nipd || pin.length !== 6 || sedang) return;
    setSedang(true); setPesan("");
    try {
      // Tentukan aksi: coba pulang bila sudah masuk tanpa pulang, selain itu masuk.
      const aksi = butuhKonfirmasi ? "pulang" : "masuk";
      const response = await fetch("/api/kiosk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aksi, nipd, pin, konfirmasiPulangAwal: konfirmasi }),
      });
      const body = await response.json() as Hasil & { error?: string; kode?: string };
      if (!response.ok) {
        if (body.kode === "20001" || body.kode === "20006") {
          setButuhKonfirmasi(true);
          setPesan(body.error ?? "Konfirmasi diperlukan.");
        } else {
          setPesan(body.error ?? "NIPD atau PIN salah.");
          setPin("");
        }
        return;
      }
      setHasil(body);
      setNipd(""); setPin(""); setButuhKonfirmasi(false);
      setTimeout(() => setHasil(null), 8000);
    } finally {
      setSedang(false);
    }
  }

  if (!aktif) return <div className="records-page"><section className="page-intro"><div className="page-intro-copy"><p className="section-kicker">KIOSK</p><h2>Mode Kiosk</h2><p>Mode kiosk belum diaktifkan. Aktifkan di Pengaturan → Absen Mandiri.</p></div></section></div>;

  return <div className="records-page" style={{ minHeight: "100vh" }}>
    <section className="page-intro"><div className="page-intro-copy"><p className="section-kicker">KIOSK BALAI DESA</p><h2>{hasil ? "Terima kasih" : "Absen Kiosk"}</h2><p>{hasil ? "" : "Masukkan NIPD dan PIN 6 digit."}</p></div></section>

    {hasil ? <section className="surface" style={{ padding: "28px", textAlign: "center" }}>
      <h2 style={{ fontSize: "26px", margin: 0 }}>Selamat datang, {hasil.nama}</h2>
      <p style={{ fontSize: "20px", margin: "10px 0 0" }}>{hasil.status ?? ""}{hasil.jamMasuk ? ` · masuk ${hasil.jamMasuk.slice(0, 5)}` : ""}{hasil.jamPulang ? ` · pulang ${hasil.jamPulang.slice(0, 5)}` : ""}</p>
      {hasil.keterangan && <p>{hasil.keterangan}</p>}
    </section> : <section className="surface" style={{ padding: "24px", maxWidth: "520px" }}>
      <label style={{ display: "grid", gap: "8px", fontSize: "16px", fontWeight: 700 }}>NIPD
        <input inputMode="numeric" value={nipd} onChange={(event) => setNipd(event.target.value.replace(/\D/g, ""))} disabled={butuhKonfirmasi} style={{ height: "52px", fontSize: "22px", padding: "0 14px", border: "1px solid #dfe6e1", borderRadius: "10px", letterSpacing: "2px" }}/>
      </label>
      <label style={{ display: "grid", gap: "8px", fontSize: "16px", fontWeight: 700, marginTop: "14px" }}>PIN
        <input inputMode="numeric" type="password" value={pin} readOnly style={{ height: "52px", fontSize: "22px", padding: "0 14px", border: "1px solid #dfe6e1", borderRadius: "10px", letterSpacing: "8px" }}/>
      </label>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "10px", marginTop: "16px" }}>
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((angka) => <button key={angka} type="button" onClick={() => ketik(angka)} style={{ height: "64px", fontSize: "24px", fontWeight: 700, borderRadius: "12px", border: "1px solid #dce5df", background: "#fff", cursor: "pointer" }}>{angka}</button>)}
        <button type="button" onClick={() => setPin("")} style={{ height: "64px", fontSize: "15px", borderRadius: "12px", border: "1px solid #dce5df", background: "#fff", cursor: "pointer" }}>Hapus</button>
        <button type="button" onClick={() => ketik("0")} style={{ height: "64px", fontSize: "24px", fontWeight: 700, borderRadius: "12px", border: "1px solid #dce5df", background: "#fff", cursor: "pointer" }}>0</button>
        <button type="button" onClick={() => void kirim()} disabled={sedang || !nipd || pin.length !== 6} style={{ height: "64px", fontSize: "16px", fontWeight: 700, borderRadius: "12px", border: "1px solid #16763c", background: "#178548", color: "#fff", cursor: "pointer" }}>{sedang ? "..." : butuhKonfirmasi ? "Pulang awal" : "Kirim"}</button>
      </div>
      {pesan && <div className="notice notice-error" role="alert" style={{ marginTop: "14px" }}>{pesan}{butuhKonfirmasi && <button type="button" onClick={() => void kirim(true)} style={{ marginLeft: "10px" }}>Ya, catat pulang</button>}</div>}
    </section>}
  </div>;
}
