"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Image from "next/image";
import Icon, { type IconName } from "@/components/Icon";
import type { PenggunaSesi } from "@/lib/auth/sesi-ui";
import { LABEL_PERAN } from "@/lib/auth/matriks";

function IkonNavigasi({ nama, ukuran = 20 }: { nama: IconName; ukuran?: number }) {
  return <Icon name={nama} size={ukuran} />;
}

interface ItemNav { href: string; label: string; icon: IconName; mobileIcon: IconName; peran: readonly string[] }
interface Notifikasi { id: string; jenis: string; judul: string; isi: string; tautan: string | null; dibaca_pada: string | null; dibuat_pada: string }

const NAVIGASI: ItemNav[] = [
  { href: "/", label: "Dashboard", icon: "home", mobileIcon: "mobile-nav-home", peran: ["ADMIN", "OPERATOR", "PIMPINAN"] },
  { href: "/absen", label: "Absen Saya", icon: "check", mobileIcon: "mobile-nav-home", peran: ["ADMIN", "OPERATOR", "PIMPINAN", "PEGAWAI"] },
  { href: "/rekap", label: "Rekap Kehadiran", icon: "chart", mobileIcon: "mobile-nav-chart", peran: ["ADMIN", "OPERATOR", "PIMPINAN"] },
  { href: "/izin", label: "Izin", icon: "calendar", mobileIcon: "mobile-calendar", peran: ["ADMIN", "OPERATOR", "PIMPINAN", "PEGAWAI"] },
  { href: "/agenda", label: "Agenda Dinas", icon: "layout", mobileIcon: "mobile-nav-chart", peran: ["ADMIN", "OPERATOR", "PIMPINAN"] },
  { href: "/pegawai", label: "Daftar Pegawai", icon: "users", mobileIcon: "mobile-nav-users", peran: ["ADMIN", "OPERATOR", "PIMPINAN"] },
  { href: "/pengguna", label: "Kelola Pengguna", icon: "users", mobileIcon: "mobile-nav-users", peran: ["ADMIN"] },
  { href: "/log", label: "Log Aktivitas", icon: "layout", mobileIcon: "mobile-nav-chart", peran: ["ADMIN"] },
  { href: "/pengaturan", label: "Pengaturan", icon: "layers", mobileIcon: "mobile-nav-chart", peran: ["ADMIN", "OPERATOR", "PIMPINAN"] },
  { href: "/layar-qr", label: "Layar QR", icon: "calendar", mobileIcon: "mobile-calendar", peran: ["ADMIN", "OPERATOR"] },
  { href: "/kiosk", label: "Mode Kiosk", icon: "pin", mobileIcon: "mobile-pin", peran: ["ADMIN", "OPERATOR"] },
];

export default function AppShell({ children, pengguna }: { children: React.ReactNode; pengguna: PenggunaSesi | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarTerbuka, setSidebarTerbuka] = useState(false);
  const [menuTerbuka, setMenuTerbuka] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [loncengTerbuka, setLoncengTerbuka] = useState(false);
  const loncengRef = useRef<HTMLDivElement | null>(null);
  const [notifikasi, setNotifikasi] = useState<Notifikasi[]>([]);
  const [belumDibaca, setBelumDibaca] = useState(0);

  // Polling 60 detik, hanya saat tab aktif.
  useEffect(() => {
    if (!pengguna) return;
    let aktif = true;
    async function muat() {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch("/api/notifikasi?limit=20", { cache: "no-store" });
        if (!response.ok) return;
        const body = await response.json() as { data: Notifikasi[]; belumDibaca: number };
        if (!aktif) return;
        setNotifikasi(body.data);
        setBelumDibaca(body.belumDibaca);
      } catch { /* abaikan, coba lagi di interval berikutnya */ }
    }
    void muat();
    const timer = setInterval(muat, 60_000);
    return () => { aktif = false; clearInterval(timer); };
  }, [pengguna]);

  async function tandaiSemuaDibaca() {
    await fetch("/api/notifikasi", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ aksi: "baca-semua" }) });
    setNotifikasi((daftar) => daftar.map((n) => ({ ...n, dibaca_pada: n.dibaca_pada ?? new Date().toISOString() })));
    setBelumDibaca(0);
  }

  useEffect(() => {
    const tutup = (event: KeyboardEvent) => { if (event.key === "Escape") { setSidebarTerbuka(false); setMenuTerbuka(false); setLoncengTerbuka(false); } };
    const klikLuar = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setMenuTerbuka(false);
      if (loncengRef.current && !loncengRef.current.contains(event.target as Node)) setLoncengTerbuka(false);
    };
    window.addEventListener("keydown", tutup);
    document.addEventListener("mousedown", klikLuar);
    return () => { window.removeEventListener("keydown", tutup); document.removeEventListener("mousedown", klikLuar); };
  }, []);

  useEffect(() => { setMenuTerbuka(false); setSidebarTerbuka(false); }, [pathname]);

  if (pathname === "/login") return <>{children}</>;

  const navigasi = pengguna ? NAVIGASI.filter((item) => item.peran.includes(pengguna.peran)) : [];
  const judul = navigasi.find((item) => item.href === pathname)?.label ?? (pathname === "/profil" ? "Profil" : "Dashboard");
  const tanggalHariIni = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date());
  const inisial = pengguna?.nama.split(/\s+/).slice(0, 2).map((bagian) => bagian[0]).join("").toUpperCase() ?? "?";
  const labelPeranPengguna = pengguna ? LABEL_PERAN[pengguna.peran] : "";

  async function keluar() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  const menuProfil = pengguna && (
    <div className="profile-menu" ref={menuRef}>
      <button type="button" className="profile-summary-button" aria-haspopup="menu" aria-expanded={menuTerbuka} onClick={() => setMenuTerbuka((buka) => !buka)}>
        <span className="profile-avatar" aria-hidden="true">{inisial}</span>
        <span className="profile-name">{pengguna.nama}<small className="profile-role">{labelPeranPengguna}</small></span>
        <Icon name="chevron-down" size={14} />
      </button>
      {menuTerbuka && (
        <div className="profile-dropdown" role="menu" aria-label="Menu profil">
          <div className="profile-dropdown-head"><strong>{pengguna.nama}</strong><span>{pengguna.username} · {labelPeranPengguna}</span></div>
          <Link role="menuitem" href="/profil" onClick={() => setMenuTerbuka(false)}><Icon name="users" size={16} /> Profil</Link>
          <Link role="menuitem" href="/profil#ganti-password" onClick={() => setMenuTerbuka(false)}><Icon name="warning" size={16} /> Ganti Password</Link>
          <button role="menuitem" type="button" onClick={keluar}><Icon name="logout" size={16} /> Keluar</button>
        </div>
      )}
    </div>
  );

  const menuLonceng = pengguna && (
    <div className="profile-menu" ref={loncengRef}>
      <button type="button" className="profile-summary-button" aria-haspopup="true" aria-expanded={loncengTerbuka} aria-label={`Notifikasi${belumDibaca ? `, ${belumDibaca} belum dibaca` : ""}`} onClick={() => setLoncengTerbuka((buka) => !buka)}>
        <Icon name="bell" size={18} />
        {belumDibaca > 0 && <span aria-live="polite" style={{ background: "#c0392b", color: "#fff", borderRadius: "999px", fontSize: "10px", padding: "1px 5px", marginLeft: "-6px" }}>{belumDibaca}</span>}
      </button>
      {loncengTerbuka && (
        <div className="profile-dropdown" role="menu" aria-label="Notifikasi" style={{ minWidth: "280px" }}>
          <div className="profile-dropdown-head"><strong>Notifikasi</strong>{belumDibaca > 0 && <button type="button" onClick={() => void tandaiSemuaDibaca()} style={{ background: "none", border: 0, color: "#16763c", cursor: "pointer", fontSize: "12px" }}>Tandai semua dibaca</button>}</div>
          {notifikasi.length === 0 ? <p style={{ padding: "10px 14px", margin: 0, fontSize: "13px" }}>Belum ada notifikasi.</p> : notifikasi.slice(0, 5).map((n) => <Link key={n.id} role="menuitem" href={n.tautan ?? "/notifikasi"} onClick={() => setLoncengTerbuka(false)} style={{ opacity: n.dibaca_pada ? 0.65 : 1 }}><strong style={{ display: "block", fontSize: "13px" }}>{n.judul}</strong><span style={{ fontSize: "12px" }}>{n.isi}</span></Link>)}
          <Link role="menuitem" href="/notifikasi" onClick={() => setLoncengTerbuka(false)}><Icon name="bell" size={16} /> Lihat semua</Link>
        </div>
      )}
    </div>
  );

  return <div className={`dashboard-app ${pathname === "/" ? "dashboard-route" : "records-route"}`}>
    <a className="skip-link" href="#konten-halaman">Lewati ke konten utama</a>
    <button className={`drawer-scrim ${sidebarTerbuka ? "scrim-visible" : ""}`} aria-label="Tutup menu navigasi" onClick={() => setSidebarTerbuka(false)} tabIndex={sidebarTerbuka ? 0 : -1} />
    <aside className={`sidebar ${sidebarTerbuka ? "sidebar-open" : ""}`} aria-label="Navigasi utama">
      <a className="sidebar-brand" href="/"><Image src="/images/logo.png" alt="Lambang Balai Desa" width={56} height={64} priority /><span className="brand-copy"><strong>Balai Desa</strong><small>Geneng</small></span></a>
      <div className="sidebar-rule" />
      <p className="sidebar-section-label">MENU UTAMA</p>
      <nav>{navigasi.map((item) => <Link key={item.href} className={`sidebar-link ${pathname === item.href ? "sidebar-link-active" : ""}`} href={item.href} aria-current={pathname === item.href ? "page" : undefined} onClick={() => setSidebarTerbuka(false)}><Icon name={item.icon} size={21} /><span>{item.label}</span></Link>)}</nav>
      <div className="sidebar-bottom"><div className="system-note"><span className="system-indicator" /><span>Sistem absensi aktif</span></div><div className="sidebar-version"><span>INFORMASI SISTEM</span><strong>Balai Desa · v1.0.0</strong></div></div>
    </aside>
    <div className="dashboard-main">
      <header className="mobile-brand-header"><span className="mobile-header-home"><Icon name="home" size={24} /></span><span className="mobile-header-copy"><strong>Balai Desa Geneng</strong><small>Sistem Kehadiran</small></span><time className="mobile-header-date">{tanggalHariIni}</time>{menuLonceng}{menuProfil}</header>
      <header className="topbar"><div className="topbar-title"><h1>{judul}</h1><span>Balai Desa Geneng</span></div><div className="topbar-spacer" /><div className="today-display"><Icon name="calendar" size={17} /><span>{new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date())}</span></div><div className="topbar-divider" />{menuLonceng}{menuProfil}</header>
      <main className="dashboard-content" id="konten-halaman">{children}<footer className="app-footer"><span>PEMERINTAH DESA GENENG <i>/</i> SISTEM KEHADIRAN</span><span>Data absensi aktual dari sistem desa</span></footer></main>
      <nav className="mobile-bottom-nav" aria-label="Navigasi bawah">{navigasi.slice(0, 3).map((item) => <Link key={item.href} href={item.href} className={pathname === item.href ? "mobile-nav-active" : ""} aria-current={pathname === item.href ? "page" : undefined}><span className="mobile-nav-icon"><Icon name={item.mobileIcon} size={22} strokeWidth={1.9} /></span><span>{item.href === "/rekap" ? "Rekap" : item.href === "/pegawai" ? "Pegawai" : "Dashboard"}</span></Link>)}{pengguna && <Link href="/profil" className={pathname === "/profil" ? "mobile-nav-active" : ""} aria-current={pathname === "/profil" ? "page" : undefined}><span className="mobile-nav-icon"><Icon name="users" size={22} strokeWidth={1.9} /></span><span>Profil</span></Link>}</nav>
    </div>
  </div>;
}
