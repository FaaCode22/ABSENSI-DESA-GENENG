"use client";

import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";

function FormLogin() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);

  async function masuk(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setInfo(""); setLoading(true);
    try {
      const response = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username, password }) });
      const result = await response.json() as { error?: string; tujuan?: string };
      if (!response.ok) throw new Error(result.error ?? "Login tidak berhasil.");
      const next = searchParams.get("next");
      router.replace(result.tujuan ?? (next && next.startsWith("/") ? next : "/"));
      router.refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Login tidak berhasil."); }
    finally { setLoading(false); }
  }

  async function lupaPassword() {
    setError(""); setInfo("");
    if (!username.trim()) { setError("Isi nama pengguna terlebih dahulu untuk meminta reset."); return; }
    const response = await fetch("/api/auth/lupa-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username }) });
    const result = await response.json() as { pesan?: string; error?: string };
    if (!response.ok) { setError(result.error ?? "Permintaan tidak dapat diproses."); return; }
    setInfo(result.pesan ?? "Jika akun terdaftar, tautan reset akan dikirim. Hubungi administrator bila tidak menerimanya.");
  }

  return <main className="login-page"><section className="login-card"><div className="login-brand"><Image src="/images/logo.png" alt="Lambang Balai Desa Geneng" width={58} height={68} priority/><span><strong>Balai Desa Geneng</strong><small>Sistem Informasi Kehadiran</small></span></div><div className="login-heading"><p className="section-kicker">AKSES PENGGUNA</p><h1>Masuk ke sistem</h1><p>Gunakan akun yang diberikan administrator untuk mengelola kehadiran dan data pegawai.</p></div>{error && <div className="login-error" role="alert">{error}</div>}{info && <div className="login-info" role="status">{info}</div>}<form className="login-form" onSubmit={masuk}><label>Nama pengguna<input autoComplete="username" required value={username} onChange={(event) => setUsername(event.target.value)} placeholder="Nama pengguna"/></label><label>Kata sandi<input autoComplete="current-password" required type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Kata sandi"/></label><button type="submit" disabled={loading}>{loading ? "Memeriksa..." : "Masuk"}</button></form><button type="button" className="login-link" onClick={() => void lupaPassword()}>Lupa password?</button><p className="login-security">Akses hanya untuk pengguna yang berwenang.</p></section></main>;
}

export default function LoginForm() {
  return <Suspense fallback={<main className="login-page" />}><FormLogin /></Suspense>;
}
