"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export default function LoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function masuk(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setLoading(true);
    try {
      const response = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username, password }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Login tidak berhasil.");
      router.replace("/"); router.refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Login tidak berhasil."); }
    finally { setLoading(false); }
  }

  return <main className="login-page"><section className="login-card"><div className="login-brand"><Image src="/images/logo.png" alt="Lambang Balai Desa Geneng" width={58} height={68} priority/><span><strong>Balai Desa Geneng</strong><small>Sistem Informasi Kehadiran</small></span></div><div className="login-heading"><p className="section-kicker">AKSES ADMINISTRATOR</p><h1>Masuk ke sistem</h1><p>Gunakan akun administrator untuk mengelola kehadiran dan data pegawai.</p></div>{error && <div className="login-error" role="alert">{error}</div>}<form className="login-form" onSubmit={masuk}><label>Nama pengguna<input autoComplete="username" required value={username} onChange={(event) => setUsername(event.target.value)} placeholder="Nama pengguna"/></label><label>Kata sandi<input autoComplete="current-password" required type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Kata sandi"/></label><button type="submit" disabled={loading}>{loading ? "Memeriksa..." : "Masuk"}</button></form><p className="login-security">Akses hanya untuk administrator yang berwenang.</p></section></main>;
}
