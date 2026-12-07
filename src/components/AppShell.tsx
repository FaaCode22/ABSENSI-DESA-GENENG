"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";
import { useRouter } from "next/navigation";

function IkonNavigasi({ nama, ukuran = 20 }: { nama: string; ukuran?: number }) {
  const props = { width: ukuran, height: ukuran, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true as const };
  if (nama === "home") return <svg {...props}><path d="m3 10 9-7 9 7"/><path d="M5 9v12h14V9M9 21v-7h6v7"/></svg>;
  if (nama === "chart") return <svg {...props}><path d="M4 19V9m5 10V5m5 14v-7m5 7V3"/></svg>;
  if (nama === "people") return <svg {...props}><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>;
  if (nama === "menu") return <svg {...props}><path d="M4 6h16M4 12h16M4 18h16"/></svg>;
  if (nama === "calendar") return <svg {...props}><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>;
  return <svg {...props}><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>;
}

const navigasi = [
  { href: "/", label: "Dashboard", icon: "home" },
  { href: "/rekap", label: "Rekap Kehadiran", icon: "chart" },
  { href: "/pegawai", label: "Daftar Pegawai", icon: "people" },
];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarTerbuka, setSidebarTerbuka] = useState(false);
  useEffect(() => {
    const tutup = (event: KeyboardEvent) => { if (event.key === "Escape") setSidebarTerbuka(false); };
    window.addEventListener("keydown", tutup);
    return () => window.removeEventListener("keydown", tutup);
  }, []);

  if (pathname === "/login") return <>{children}</>;

  const judul = navigasi.find((item) => item.href === pathname)?.label ?? "Dashboard";
  return <div className="dashboard-app">
    <a className="skip-link" href="#konten-halaman">Lewati ke konten utama</a>
    <button className={`drawer-scrim ${sidebarTerbuka ? "scrim-visible" : ""}`} aria-label="Tutup menu navigasi" onClick={() => setSidebarTerbuka(false)} tabIndex={sidebarTerbuka ? 0 : -1} />
    <aside className={`sidebar ${sidebarTerbuka ? "sidebar-open" : ""}`} aria-label="Navigasi utama">
      <Link className="sidebar-brand" href="/"><Image className="sidebar-logo" src="/images/logo.png" alt="Lambang Balai Desa" width={70} height={82} priority/><span className="brand-copy"><strong>Balai Desa</strong><small>GENENG</small></span></Link>
      <div className="sidebar-rule"/><p className="sidebar-section-label">MENU UTAMA</p>
      <nav>{navigasi.map((item) => <Link key={item.href} className={`sidebar-link ${pathname === item.href ? "sidebar-link-active" : ""}`} href={item.href} aria-current={pathname === item.href ? "page" : undefined} onClick={() => setSidebarTerbuka(false)}><IkonNavigasi nama={item.icon}/><span>{item.label}</span></Link>)}</nav>
      <div className="sidebar-bottom"><div className="system-note"><span className="system-indicator"/><span>Sistem absensi aktif</span></div><div className="sidebar-version"><span>INFORMASI SISTEM</span><strong>Balai Desa · v1.0.0</strong></div></div>
    </aside>
    <div className="dashboard-main">
      <header className="mobile-brand-header"><Image src="/images/logo.png" alt="" width={38} height={44}/><span><strong>Balai Desa Geneng</strong><small>Sistem Informasi Kehadiran</small></span><button className="logout-button logout-mobile" onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); router.replace("/login"); router.refresh(); }}>Keluar</button></header>
      <header className="topbar"><button className="icon-button menu-toggle" aria-label={sidebarTerbuka ? "Tutup menu" : "Buka menu"} aria-expanded={sidebarTerbuka} onClick={() => setSidebarTerbuka(!sidebarTerbuka)}><IkonNavigasi nama="menu" ukuran={22}/></button><div className="topbar-title"><h1>{judul}</h1><span>Balai Desa Geneng</span></div><div className="topbar-spacer"/><div className="today-display"><IkonNavigasi nama="calendar" ukuran={17}/><span>{new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date())}</span></div><div className="topbar-divider"/><div className="profile-menu"><button className="profile-summary-button" onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); router.replace("/login"); router.refresh(); }}><span className="profile-avatar"><IkonNavigasi nama="people" ukuran={19}/></span><span className="profile-name">Administrator</span><span className="profile-chevron">⌄</span></button></div></header>
      <main className="dashboard-content" id="konten-halaman">{children}<footer className="app-footer"><span>PEMERINTAH DESA GENENG <i>/</i> SISTEM KEHADIRAN</span><span>Data absensi aktual dari sistem desa</span></footer></main>
      <nav className="mobile-bottom-nav" aria-label="Navigasi bawah">{navigasi.map((item) => <Link key={item.href} href={item.href} className={`${item.href === "/rekap" ? "mobile-nav-center" : ""} ${pathname === item.href ? "mobile-nav-active" : ""}`} aria-current={pathname === item.href ? "page" : undefined}><span className="mobile-nav-icon"><IkonNavigasi nama={item.icon} ukuran={21}/></span><span>{item.href === "/rekap" ? "Rekap" : item.href === "/pegawai" ? "Pegawai" : "Dashboard"}</span></Link>)}</nav>
    </div>
  </div>;
}
