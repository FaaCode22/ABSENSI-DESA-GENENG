"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";
import { useRouter } from "next/navigation";
import Icon, { type IconName } from "@/components/Icon";

function IkonNavigasi({ nama, ukuran = 20 }: { nama: IconName; ukuran?: number }) {
  return <Icon name={nama} size={ukuran} />;
}

const navigasi: Array<{ href: string; label: string; icon: IconName; mobileIcon: IconName }> = [
  { href: "/", label: "Dashboard", icon: "home", mobileIcon: "mobile-nav-home" },
  { href: "/rekap", label: "Rekap Kehadiran", icon: "chart", mobileIcon: "mobile-nav-chart" },
  { href: "/pegawai", label: "Daftar Pegawai", icon: "users", mobileIcon: "mobile-nav-users" },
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
  const tanggalHariIni = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date());
  return <div className={`dashboard-app ${pathname === "/" ? "dashboard-route" : "records-route"}`}>
    <a className="skip-link" href="#konten-halaman">Lewati ke konten utama</a>
    <button className={`drawer-scrim ${sidebarTerbuka ? "scrim-visible" : ""}`} aria-label="Tutup menu navigasi" onClick={() => setSidebarTerbuka(false)} tabIndex={sidebarTerbuka ? 0 : -1} />
    <aside className={`sidebar ${sidebarTerbuka ? "sidebar-open" : ""}`} aria-label="Navigasi utama">
      <a className="sidebar-brand" href="/"><Image src="/images/logo.png" alt="Lambang Balai Desa" width={56} height={64} priority/><span className="brand-copy"><strong>Balai Desa</strong><small>Geneng</small></span></a>
      <div className="sidebar-rule" />
      <p className="sidebar-section-label">MENU UTAMA</p>
      <nav>{navigasi.map((item) => <Link key={item.href} className={`sidebar-link ${pathname === item.href ? "sidebar-link-active" : ""}`} href={item.href} aria-current={pathname === item.href ? "page" : undefined} onClick={() => setSidebarTerbuka(false)}><Icon name={item.icon as IconName} size={21} /><span>{item.label}</span></Link>)}</nav>
      <div className="sidebar-bottom"><div className="system-note"><span className="system-indicator"/><span>Sistem absensi aktif</span></div><div className="sidebar-version"><span>INFORMASI SISTEM</span><strong>Balai Desa · v1.0.0</strong></div></div>
    </aside>
    <div className="dashboard-main">
      <header className="mobile-brand-header"><span className="mobile-header-home"><Icon name="home" size={24}/></span><span className="mobile-header-copy"><strong>Balai Desa Geneng</strong><small>Sistem Kehadiran</small></span><time className="mobile-header-date">{tanggalHariIni}</time><button className="logout-button logout-mobile" aria-label="Keluar" onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); router.replace("/login"); router.refresh(); }}><Icon name="logout" size={21}/></button></header>
      <header className="topbar"><div className="topbar-title"><h1>{judul}</h1><span>Balai Desa Geneng</span></div><div className="topbar-spacer"/><div className="today-display"><Icon name="calendar" size={17}/><span>{new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date())}</span></div><div className="topbar-divider"/><div className="profile-menu"><button className="profile-summary-button" onClick={async () => { await fetch("/api/auth/logout", { method: "POST" }); router.replace("/login"); router.refresh(); }}><span className="profile-avatar"><Icon name="users" size={19}/></span><span className="profile-name">Administrator</span></button></div></header>
      <main className="dashboard-content" id="konten-halaman">{children}<footer className="app-footer"><span>PEMERINTAH DESA GENENG <i>/</i> SISTEM KEHADIRAN</span><span>Data absensi aktual dari sistem desa</span></footer></main>
      <nav className="mobile-bottom-nav" aria-label="Navigasi bawah">{navigasi.map((item) => <Link key={item.href} href={item.href} className={pathname === item.href ? "mobile-nav-active" : ""} aria-current={pathname === item.href ? "page" : undefined}><span className="mobile-nav-icon"><Icon name={item.mobileIcon} size={22} strokeWidth={1.9} /></span><span>{item.href === "/rekap" ? "Rekap" : item.href === "/pegawai" ? "Pegawai" : "Dashboard"}</span></Link>)}</nav>
    </div>
  </div>
}