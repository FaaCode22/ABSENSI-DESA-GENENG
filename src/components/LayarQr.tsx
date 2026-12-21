"use client";

import { useEffect, useState } from "react";

interface TokenQr { token: string; sisaDetik: number; intervalDetik: number; dataUrl: string; error?: string }

export default function LayarQr({ namaDesa, jamAwal }: { namaDesa: string; jamAwal: string }) {
  const [qr, setQr] = useState<TokenQr | null>(null);
  const [error, setError] = useState("");
  const [jam, setJam] = useState(jamAwal);

  useEffect(() => {
    const timer = setInterval(() => {
      setJam(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).format(new Date()));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let aktif = true;
    let timer: ReturnType<typeof setTimeout>;
    async function muat() {
      try {
        const response = await fetch("/api/qr", { cache: "no-store" });
        const body = await response.json() as TokenQr;
        if (!response.ok) throw new Error(body.error ?? "QR tidak dapat dibuat.");
        if (!aktif) return;
        setQr(body); setError("");
        timer = setTimeout(muat, Math.max(5, body.sisaDetik) * 1000);
      } catch (cause) {
        if (!aktif) return;
        setError(cause instanceof Error ? cause.message : "QR tidak dapat dibuat.");
        timer = setTimeout(muat, 5000);
      }
    }
    void muat();
    return () => { aktif = false; clearTimeout(timer); };
  }, []);

  return <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#0f2e1c", color: "#fff", padding: "24px", textAlign: "center" }}>
    <div>
      <p style={{ letterSpacing: "3px", fontSize: "14px", margin: 0 }}>PEMERINTAH DESA</p>
      <h1 style={{ fontSize: "44px", margin: "6px 0 4px" }}>{namaDesa}</h1>
      <p style={{ fontSize: "22px", margin: "0 0 20px", fontVariantNumeric: "tabular-nums" }}>{jam} WIB</p>
      {qr ? <img src={qr.dataUrl} alt="QR absen" width={420} height={420} style={{ background: "#fff", padding: "16px", borderRadius: "14px" }}/> : <div style={{ width: 452, height: 452, display: "grid", placeItems: "center", background: "#1b4630", borderRadius: "14px", fontSize: "18px" }}>{error || "Memuat QR..."}</div>}
      <p style={{ fontSize: "20px", marginTop: "18px" }}>Pindai QR dengan kamera HP untuk absen</p>
      {error && <p style={{ color: "#ffb4a8" }}>{error}</p>}
      <p style={{ fontSize: "13px", opacity: 0.7 }}>QR berganti otomatis setiap {qr?.intervalDetik ?? 60} detik</p>
    </div>
  </div>;
}
