"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export default function FormGantiPassword({ wajib }: { wajib: boolean }) {
  const router = useRouter();
  const [lama, setLama] = useState("");
  const [baru, setBaru] = useState("");
  const [ulang, setUlang] = useState("");
  const [pesan, setPesan] = useState("");
  const [error, setError] = useState("");
  const [memuat, setMemuat] = useState(false);

  async function kirim(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setPesan("");
    if (baru !== ulang) { setError("Konfirmasi kata sandi baru tidak cocok."); return; }
    setMemuat(true);
    try {
      const response = await fetch("/api/auth/ganti-password", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kataSandiLama: lama, kataSandiBaru: baru }),
      });
      const hasil = await response.json() as { error?: string };
      if (!response.ok) throw new Error(hasil.error ?? "Kata sandi tidak dapat diganti.");
      setPesan("Kata sandi berhasil diganti. Silakan masuk kembali.");
      setLama(""); setBaru(""); setUlang("");
      setTimeout(() => { router.replace("/login"); router.refresh(); }, 1200);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Kata sandi tidak dapat diganti.");
    } finally {
      setMemuat(false);
    }
  }

  return <section className="surface" id="ganti-password" aria-labelledby="judul-ganti-password">
    <div className="section-heading"><div><p className="section-kicker">KEAMANAN AKUN</p><h2 id="judul-ganti-password">Ganti Password</h2></div></div>
    {wajib && <div className="notice notice-warning" role="status">Anda wajib mengganti kata sandi sebelum memakai sistem.</div>}
    {error && <div className="notice notice-error" role="alert">{error}</div>}
    {pesan && <div className="notice notice-success" role="status">{pesan}</div>}
    <form className="pegawai-form" onSubmit={kirim}>
      <label>Password lama<input type="password" required autoComplete="current-password" value={lama} onChange={(e) => setLama(e.target.value)} /></label>
      <label>Password baru<input type="password" required minLength={10} autoComplete="new-password" value={baru} onChange={(e) => setBaru(e.target.value)} placeholder="Minimal 10 karakter" /></label>
      <label>Ulangi password baru<input type="password" required minLength={10} autoComplete="new-password" value={ulang} onChange={(e) => setUlang(e.target.value)} /></label>
      <div className="pegawai-form-actions"><button type="submit" disabled={memuat}>{memuat ? "Menyimpan..." : "Simpan Password Baru"}</button></div>
    </form>
  </section>;
}
