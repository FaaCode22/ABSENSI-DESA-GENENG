"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import RevealText from "@/components/RevealText";
import Icon from "@/components/Icon";
import { ringkasHarian } from "@/lib/laporan/rekap";

type Ringkasan = { jumlah: Record<string, number>; totalPegawai: number; belumAbsen: number };
type Aturan = { hariKerja: boolean; jamMasuk: string | null; jamPulang: string | null; batasTerlambat: string | null; namaPeriode: string | null };
type Pegawai = { id: string; nama: string; nipd: string; jabatan: string; kategori: string };
type Catatan = { pegawaiId: string; status: string; jamMasuk?: string; keterangan: string };
type DataDashboard = { pegawai: Pegawai[]; absensi: Catatan[]; ringkasan: Ringkasan | null; aturan: Aturan | null };
type HariTren = { tanggal: string; label: string; shortLabel: string; persentase: number };
type RekapHari = { tanggal: string; jumlah_wajib: number; hadir: number; terlambat: number; izin: number; sakit: number; dinas_luar: number; alpha: number; tanpa_catatan: number; persen: number | null };

const NAMA_HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const bulanLokal = (tanggal: string) => tanggal.slice(0, 7);

function keteranganTerlambat(jamMasuk: string | undefined, batasTerlambat: string | null | undefined) {
  if (!jamMasuk || !batasTerlambat) return "Terlambat";
  const [jam, menit] = jamMasuk.split(":").map(Number);
  const [batasJam, batasMenit] = batasTerlambat.split(":").map(Number);
  const selisihMenit = Math.max(0, jam * 60 + menit - (batasJam * 60 + batasMenit));
  const jamTerlambat = Math.floor(selisihMenit / 60);
  const sisaMenit = selisihMenit % 60;
  if (jamTerlambat && sisaMenit) return `Terlambat ${jamTerlambat} jam ${sisaMenit} menit`;
  if (jamTerlambat) return `Terlambat ${jamTerlambat} jam`;
  return `Terlambat ${sisaMenit} menit`;
}

function statusTone(status: string) {
  if (status === "Hadir") return "hadir";
  if (status === "Terlambat") return "terlambat";
  if (status === "Alpha") return "alpha";
  if (status === "Belum Absen") return "belum";
  return "khusus";
}

export default function Dashboard() {
  const router = useRouter();
  // Tanggal hari ini datang dari server (WIB), bukan jam browser.
  const [tanggal, setTanggal] = useState("");
  const [data, setData] = useState<DataDashboard>({ pegawai: [], absensi: [], ringkasan: null, aturan: null });
  const [trenMingguan, setTrenMingguan] = useState<HariTren[]>([]);
  const [bulanDipilih, setBulanDipilih] = useState("");
  // Angka Rekap Bulan Ini memakai fungsi DB yang SAMA dengan halaman /rekap.
  const [rekapBulan, setRekapBulan] = useState<RekapHari[]>([]);
  const [error, setError] = useState("");
  const [pesan, setPesan] = useState("");
  const [mode, setMode] = useState<"masuk" | "khusus">("masuk");
  const [pegawaiId, setPegawaiId] = useState("");
  const [jamMasuk, setJamMasuk] = useState("");
  const [statusKhusus, setStatusKhusus] = useState("Dinas Luar");
  const [keterangan, setKeterangan] = useState("");
  const [sedangMenyimpan, setSedangMenyimpan] = useState(false);

  useEffect(() => {
    let aktif = true;
    void fetch("/api/waktu", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Waktu server tidak dapat diambil.");
        const waktu = await response.json() as { tanggal: string; jam: string };
        if (!aktif) return;
        setTanggal(waktu.tanggal);
        setJamMasuk(waktu.jam);
        setBulanDipilih(bulanLokal(waktu.tanggal));
      })
      .catch((cause: unknown) => { if (aktif) setError(cause instanceof Error ? cause.message : "Waktu server tidak dapat diambil."); });
    return () => { aktif = false; };
  }, []);

  async function muatData() {
    if (!tanggal) return;
    const response = await fetch(`/api/absensi?tanggal=${encodeURIComponent(tanggal)}`, { cache: "no-store" });
    if (!response.ok) throw new Error("Data kehadiran tidak dapat dimuat.");
    setData(await response.json() as DataDashboard);
  }
  useEffect(() => { void muatData().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Terjadi kesalahan.")); }, [tanggal]);

  useEffect(() => {
    if (!tanggal) return;
    let aktif = true;
    const anchor = new Date(`${tanggal}T12:00:00`);
    const hari = Array.from({ length: 7 }, (_, index) => {
      const day = new Date(anchor);
      day.setDate(anchor.getDate() - (6 - index));
      return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
    });
    void Promise.all(hari.map(async (date) => {
      const dayDate = new Date(`${date}T12:00:00`);
      const shortLabel = NAMA_HARI[dayDate.getDay()];
      const response = await fetch(`/api/absensi?tanggal=${encodeURIComponent(date)}`, { cache: "no-store" });
      if (!response.ok) return { tanggal: date, label: date.slice(8), shortLabel, persentase: 0 };
      const result = await response.json() as DataDashboard;
      const totalHarian = result.ringkasan?.totalPegawai ?? result.pegawai.length;
      const masuk = (result.ringkasan?.jumlah.Hadir ?? 0) + (result.ringkasan?.jumlah.Terlambat ?? 0);
      return { tanggal: date, label: new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "2-digit" }).format(dayDate), shortLabel, persentase: totalHarian ? Math.round(masuk / totalHarian * 100) : 0 };
    })).then((result) => { if (aktif) setTrenMingguan(result); }).catch(() => { if (aktif) setTrenMingguan([]); });
    return () => { aktif = false; };
  }, [tanggal]);

  useEffect(() => {
    if (!bulanDipilih) return;
    let aktif = true;
    const [year, month] = bulanDipilih.split("-").map(Number);
    const dari = `${bulanDipilih}-01`;
    const sampai = `${bulanDipilih}-${String(new Date(year, month, 0).getDate()).padStart(2, "0")}`;
    // Sumber angka sama dengan halaman Rekap: fungsi rekap_harian di database.
    void fetch(`/api/rekap?jenis=ringkasan-harian&dari=${dari}&sampai=${sampai}`, { cache: "no-store" })
      .then(async (response) => {
        const body = await response.json() as RekapHari[] | { error?: string; harian?: RekapHari[] };
        if (!response.ok) throw new Error((body as { error?: string }).error ?? "Rekap bulanan tidak dapat dimuat.");
        const daftar = Array.isArray(body) ? body : (body.harian ?? []);
        if (aktif) setRekapBulan(daftar);
      })
      .catch(() => { if (aktif) setRekapBulan([]); });
    return () => { aktif = false; };
  }, [bulanDipilih]);

  async function simpanAbsen(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setPesan(""); setSedangMenyimpan(true);
    try {
      const payload = mode === "masuk" ? { pegawaiId, tanggal, jamMasuk } : { pegawaiId, tanggal, status: statusKhusus, keterangan };
      const response = await fetch("/api/absensi", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Absensi tidak dapat disimpan.");
      setPesan("Absensi berhasil dicatat."); setKeterangan(""); await muatData();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Absensi tidak dapat disimpan."); }
    finally { setSedangMenyimpan(false); }
  }

  const jumlah = data.ringkasan?.jumlah;
  const hariKerja = data.aturan?.hariKerja ?? true;
  const total = data.ringkasan?.totalPegawai ?? data.pegawai.length;
  const hadir = jumlah?.Hadir ?? 0;
  const terlambat = jumlah?.Terlambat ?? 0;
  const dinasLuar = (jumlah?.["Dinas Luar"] ?? 0) + (jumlah?.Izin ?? 0);
  const belum = hariKerja ? (data.ringkasan?.belumAbsen ?? 0) : 0;
  const catatanPegawai = new Map(data.absensi.map((record) => [record.pegawaiId, record]));
  const barisPegawai = data.pegawai.slice(0, 5);
  const hadirPersen = total ? Math.round(((hadir + terlambat) / total) * 100) : 0;
  // Angka dari rekap_harian (sama dengan halaman Rekap), bukan hitungan klien.
  const ringkasBulan = ringkasHarian(rekapBulan);
  const hadirBulanan = ringkasBulan.hadir;
  const terlambatBulanan = ringkasBulan.terlambat;
  const tidakHadirBulanan = ringkasBulan.tidakHadir;
  const hariAktifBulanan = ringkasBulan.hariAktif;
  const totalKehadiranBulanan = hadirBulanan + terlambatBulanan;
  // Satu definisi: (hadir + terlambat + dinas luar) / hari wajib, sama dengan rekap_pegawai.
  const tingkatBulanan = ringkasBulan.persen;
  const namaBulan = bulanDipilih
    ? new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${bulanDipilih}-15T12:00:00Z`))
    : "";
  const tanggalHero = tanggal
    ? new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(`${tanggal}T12:00:00`))
    : "";
  const cards = [{ title: "Total Pegawai", value: total, tone: "neutral", icon: "home", hint: "Pegawai terdaftar" }, { title: "Sudah Absen", value: hadir + terlambat, tone: "success", icon: "check", hint: `${hadirPersen}% dari total` }, { title: "Belum Absen", value: belum, tone: "warning", icon: "clock", hint: hariKerja ? "Untuk tanggal ini" : "Hari libur" }, { title: "Terlambat", value: terlambat, tone: "danger", icon: "warning", hint: "Untuk tanggal ini" }];
  const bulanOptions = Array.from({ length: 12 }, (_, index) => {
    const [tahun, bulan] = bulanDipilih.split("-").map(Number);
    const date = bulanDipilih ? new Date(tahun, bulan - 1 - index, 1) : new Date();
    const value = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    return { value, label: new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }).format(date) };
  }).filter((option, index, daftar) => daftar.findIndex((item) => item.value === option.value) === index);

  return <div className="dashboard-home">
    <header className="mobile-dashboard-hero">
      <div className="mobile-hero-top">
        <div className="mobile-hero-icon" aria-hidden="true"><Icon name="mobile-home-brand" size={22} strokeWidth={1.8} /></div>
        <div className="mobile-hero-brand">
          <strong>Balai Desa Geneng</strong>
          <small>Sistem Kehadiran</small>
        </div>
        <button
          type="button"
          className="mobile-hero-logout"
          aria-label="Keluar"
          onClick={async () => {
            await fetch("/api/auth/logout", { method: "POST" });
            router.replace("/login");
            router.refresh();
          }}
        >
          <Icon name="mobile-logout" size={20} strokeWidth={1.8} />
        </button>
      </div>
      <time className="mobile-hero-date" suppressHydrationWarning>{tanggalHero}</time>
      <h1 className="mobile-hero-greeting">Selamat datang,<br />Administrator</h1>
    </header>
    <section className="welcome-banner"><div className="welcome-photo" aria-hidden="true"><Image src="/images/baldes-mentahann.png" alt="" fill priority sizes="(max-width: 650px) 55vw, 45vw"/></div><div className="welcome-avatar"><span>BD</span></div><div className="welcome-copy"><span className="welcome-kicker">SISTEM INFORMASI BALAI DESA</span><p>Selamat Datang,</p><RevealText as="h2">Administrator</RevealText><span className="welcome-message">Semangat untuk memberikan pelayanan terbaik!</span></div></section>
    {!hariKerja && tanggal && <div className="notice" role="status" aria-live="polite"><span>Hari ini bukan hari kerja{data.aturan?.namaPeriode ? ` (${data.aturan.namaPeriode})` : ""} — akhir pekan atau hari libur. Tidak ada pegawai yang dihitung belum absen.</span></div>}
    {(error || pesan) && <div className={`notice ${error ? "notice-error" : "notice-success"}`} role={error ? "alert" : "status"} aria-live={error ? "assertive" : "polite"}>{error || pesan}<button aria-label="Tutup pesan" onClick={() => { setError(""); setPesan(""); }}>×</button></div>}
    <section className="stat-grid" aria-label="Statistik kehadiran">{cards.map((card, index) => <article className={`stat-card stat-${card.tone}`} key={card.title}><span className="stat-icon stat-symbol"><Icon name={card.icon as "home" | "check" | "clock" | "warning"} size={24} /></span><div className="stat-copy"><span className="stat-label">{card.title}</span><strong className="stat-value">{card.value}</strong><span className="stat-foot">{card.hint}</span></div><span className="stat-index">0{index + 1}</span></article>)}</section>
    <section className="surface checkin-card"><h2 className="mobile-card-title">Catat kehadiran</h2><div className="section-heading"><div className="section-heading-title"><span className="heading-icon"><Icon name="check" size={24} /></span><div><p className="section-kicker">PENCATATAN HARIAN · {tanggal}</p><RevealText as="h2">Catat Kehadiran</RevealText></div></div><span className="checkin-meta">Pilih nama sesuai pegawai</span></div><div className="checkin-tabs" aria-label="Jenis pencatatan"><button type="button" aria-pressed={mode === "masuk"} className={mode === "masuk" ? "checkin-tab-active" : ""} onClick={() => setMode("masuk")}>Absen Masuk</button><button type="button" aria-pressed={mode === "khusus"} className={mode === "khusus" ? "checkin-tab-active" : ""} onClick={() => setMode("khusus")}>Dinas Luar / Izin</button></div><form className="checkin-form" onSubmit={simpanAbsen}><label>Pegawai<select required value={pegawaiId} onChange={(event) => setPegawaiId(event.target.value)}><option value="">Pilih pegawai</option>{data.pegawai.map((person) => <option key={person.id} value={person.id}>{person.nama} · {person.jabatan} · {person.nipd}</option>)}</select></label>{mode === "masuk" ? <label>Jam masuk<input type="time" required value={jamMasuk} onChange={(event) => setJamMasuk(event.target.value)}/><small>{data.aturan?.batasTerlambat ? `Setelah ${data.aturan.batasTerlambat} tercatat terlambat.` : "Jam masuk mengikuti pengaturan jam kerja."}</small></label> : <><label>Status<select value={statusKhusus} onChange={(event) => setStatusKhusus(event.target.value)}>{["Dinas Luar", "Izin", "Sakit", "Alpha"].map((status) => <option key={status}>{status}</option>)}</select></label><label className="checkin-note-field">Keterangan<input required value={keterangan} onChange={(event) => setKeterangan(event.target.value)} placeholder="Isi tujuan atau alasan"/></label></>}<button className="checkin-submit" disabled={sedangMenyimpan}>{sedangMenyimpan ? "Menyimpan..." : mode === "masuk" ? "Catat Absen Masuk" : "Simpan Status"}<Icon name="chevron-down" size={16} /></button></form></section>
    <div className="dashboard-grid"><div className="main-column"><section className="surface summary-card"><div className="section-heading"><div className="section-heading-title"><span className="heading-icon"><Icon name="layout" size={22} /></span><div><p className="section-kicker">HARI INI · {tanggal}</p><RevealText as="h2">Kehadiran hari ini</RevealText></div></div><span className="summary-total">{total} pegawai</span></div><div className="summary-body"><div className="donut-area"><div className="donut-chart" role="img" aria-label={`${hadirPersen}% pegawai sudah absen`} style={{ "--donut-present": `${total ? hadir / total * 100 : 0}%`, "--donut-late": `${total ? terlambat / total * 100 : 0}%` } as React.CSSProperties}><div className="donut-center"><strong>{hadirPersen}%</strong><span>sudah absen</span></div></div><div className="donut-legend"><p><i className="legend-dot legend-green"/><span>Hadir</span><strong>{hadir}</strong></p><p><i className="legend-dot legend-amber"/><span>Terlambat</span><strong>{terlambat}</strong></p><p><i className="legend-dot legend-blue"/><span>Dinas luar / izin</span><strong>{dinasLuar}</strong></p><p><i className="legend-dot legend-gray"/><span>Belum absen</span><strong>{belum}</strong></p><p className="legend-total"><span>Total pegawai</span><strong>{total}</strong></p></div></div><div className="trend-area weekly-trend"><div className="trend-heading"><div><h3>Tren Kehadiran 7 Hari Terakhir</h3><p>Persentase pegawai yang sudah absen per hari.</p></div></div><div className="weekly-chart" role="img" aria-label={`Tren kehadiran 7 hari: ${trenMingguan.map((hari) => `${hari.label} ${hari.persentase}%`).join(", ")}`}><div className="weekly-y-axis"><span>100%</span><span>75%</span><span>50%</span><span>25%</span><span>0%</span></div><div className="weekly-bars">{trenMingguan.map((hari) => <div className="weekly-day" key={hari.tanggal}><strong>{hari.persentase}%</strong><div className="weekly-bar-track"><span className="weekly-bar" style={{ height: `${hari.persentase}%` }}/></div><span>{hari.label}</span></div>)}</div></div></div></div></section>
    <section className="surface attendance-card dashboard-attendance"><div className="section-heading attendance-heading"><div className="section-heading-title"><span className="heading-icon"><Icon name="users" size={22} /></span><div><p className="section-kicker">DAFTAR HARIAN</p><h2>Kehadiran Pegawai</h2></div></div><Link className="see-all-link" href="/pegawai">Lihat Semua <Icon name="chevron-down" size={14} /></Link></div><div className="attendance-table-wrap"><table className="attendance-table dashboard-preview-table"><thead><tr><th scope="col">No.</th><th scope="col">Nama Pegawai</th><th scope="col">Jabatan</th><th scope="col">Status</th><th scope="col">Waktu Absensi</th><th scope="col">Keterangan</th></tr></thead><tbody>{barisPegawai.map((person, index) => { const catatan = catatanPegawai.get(person.id); const status = catatan?.status ?? "Belum Absen"; const nada = status === "Hadir" ? "hadir" : status === "Terlambat" ? "terlambat" : status === "Alpha" ? "alpha" : status === "Belum Absen" ? "belum" : "khusus"; return <tr key={person.id}><td className="row-number">{String(index + 1).padStart(2, "0")}</td><td><div className="table-person"><span className="person-avatar">{person.nama.split(/\s+/).slice(0, 2).map((bagian) => bagian[0]).join("").toUpperCase()}</span><span><strong>{person.nama}</strong><small>NIPD {person.nipd}</small></span></div></td><td className="job-title">{person.jabatan}<small>{person.kategori.startsWith("Kewilayahan") ? "Kewilayahan" : "Struktural"}</small></td><td><span className={`attendance-badge badge-${nada}`}><i/>{status}</span></td><td className="table-time">{catatan?.jamMasuk ? <><strong>{catatan.jamMasuk}</strong><small>WIB</small></> : <span className="time-empty">—</span>}</td><td className="table-note">{catatan?.keterangan || "—"}</td></tr>; })}</tbody></table>{!barisPegawai.length && <div className="empty-state"><strong>Belum ada data pegawai</strong><p>Daftar pegawai akan muncul setelah data tersedia.</p></div>}</div><footer className="table-footer"><span>Menampilkan {barisPegawai.length} dari {total} pegawai</span><span>{tanggal}</span></footer></section>
    </div><aside className="side-column"><section className="surface location-card"><div className="section-heading"><div className="section-heading-title"><span className="heading-icon"><Icon name="pin" size={22} /></span><div><p className="section-kicker">INFORMASI LOKASI</p><h2>Lokasi Absensi</h2></div></div></div><a className="location-map location-map-link" href="https://maps.app.goo.gl/oF1cKzhAxEkfkxBt9" target="_blank" rel="noreferrer" aria-label="Buka lokasi Balai Desa Geneng di Google Maps"><span className="map-road map-road-one"/><span className="map-road map-road-two"/><span className="map-block map-block-one"/><span className="map-block map-block-two"/><span className="map-block map-block-three"/><span className="map-pin"><Icon name="pin" size={20} /></span><span className="map-label">Balai Desa Geneng</span></a><div className="location-description"><strong>Balai Desa Geneng</strong><span>Lokasi kantor desa · Google Maps</span></div><a className="location-status location-status-link" href="https://maps.app.goo.gl/oF1cKzhAxEkfkxBt9" target="_blank" rel="noreferrer"><Icon name="trending-up" size={16} /><span>Buka petunjuk lokasi di Google Maps</span></a><p className="honesty-note">Tautan ini membuka lokasi pada Google Maps. Validasi GPS absensi belum tersedia.</p></section><section className="surface monthly-card"><div className="section-heading"><div className="section-heading-title"><span className="heading-icon"><Icon name="trending-up" size={22} /></span><div><p className="section-kicker">LAPORAN PERIODIK</p><h2>Rekap Bulan Ini</h2></div></div><span className="unavailable-icon" aria-hidden="true"><Icon name="clock" size={18} /></span></div><label className="monthly-period"><span className="visually-hidden">Pilih bulan laporan absensi</span><Icon name="calendar" size={16} /><select value={bulanDipilih} onChange={(event) => setBulanDipilih(event.target.value)}>{bulanOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label><div className="monthly-metrics"><p><span className="monthly-label"><i className="monthly-dot dot-present"/>Hadir</span><strong>{hadirBulanan} hari</strong></p><p><span className="monthly-label"><i className="monthly-dot dot-absence"/>Tidak Hadir</span><strong>{tidakHadirBulanan} hari</strong></p><p><span className="monthly-label"><i className="monthly-dot dot-late"/>Terlambat</span><strong>{terlambatBulanan} hari</strong></p></div><div className="monthly-progress"><div className="monthly-progress-heading"><span>Tingkat Kehadiran</span><strong>{tingkatBulanan.toFixed(1)}%</strong></div><div className="monthly-progress-track" role="progressbar" aria-label="Tingkat kehadiran bulan terpilih" aria-valuemin={0} aria-valuemax={100} aria-valuenow={tingkatBulanan}><span style={{ width: `${tingkatBulanan}%` }}/></div><small>{totalKehadiranBulanan} catatan hadir atau terlambat dari {hariAktifBulanan * total} kemungkinan pada hari tercatat · {namaBulan}</small></div><div className="mobile-monthly-view"><div className="mobile-monthly-head"><h2>Rekap bulan ini</h2><label><span className="visually-hidden">Pilih bulan laporan</span><select value={bulanDipilih} onChange={(event) => setBulanDipilih(event.target.value)}>{bulanOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label></div><div className="mobile-monthly-tiles"><div className="mobile-tile-hadir"><span>Hadir</span><div><strong>{hadirBulanan}</strong><span> hari</span></div></div><div className="mobile-tile-terlambat"><span>Terlambat</span><div><strong>{terlambatBulanan}</strong><span> hari</span></div></div><div className="mobile-tile-absen"><span>Tidak hadir</span><div><strong>{tidakHadirBulanan}</strong><span> hari</span></div></div></div><div className="mobile-monthly-progress"><div className="mobile-monthly-progress-head"><span>Tingkat kehadiran</span><strong>{tingkatBulanan.toFixed(1).replace(".", ",")}%</strong></div><div className="mobile-progress-track" role="progressbar" aria-label="Tingkat kehadiran bulan terpilih" aria-valuemin={0} aria-valuemax={100} aria-valuenow={tingkatBulanan}><span style={{ width: `${tingkatBulanan}%` }}/></div><small>{totalKehadiranBulanan} catatan hadir atau terlambat dari {hariAktifBulanan * total} kemungkinan · {namaBulan}</small></div></div></section></aside></div>
    <section className="surface mobile-dashboard-attendance">
      <div className="mobile-attendance-head">
        <h2>Kehadiran pegawai</h2>
        <Link className="mobile-see-all" href="/pegawai">Lihat semua <Icon name="mobile-chevron-right" size={16} strokeWidth={2} /></Link>
      </div>
      <div className="mobile-dashboard-employee-list">
        {barisPegawai.map((person) => {
          const catatan = catatanPegawai.get(person.id);
          const status = catatan?.status ?? "Belum Absen";
          const labelStatus = status === "Belum Absen" ? "Belum absen" : status;
          return <article className="mobile-dashboard-employee" key={person.id}>
            <span className="person-avatar">{person.nama.split(/\s+/).slice(0, 2).map((bagian) => bagian[0]).join("").toUpperCase()}</span>
            <span className="mobile-dashboard-person"><strong>{person.nama}</strong><small>{person.jabatan}</small></span>
            <span className="mobile-dashboard-status-col">
              <span className={`mobile-pill badge-${statusTone(status)}`}>{labelStatus}</span>
              <span className="mobile-dashboard-time">{catatan?.jamMasuk ? `${catatan.jamMasuk} WIB` : "—"}</span>
            </span>
          </article>;
        })}
        {!barisPegawai.length && <div className="empty-state"><strong>Belum ada data pegawai</strong><p>Daftar pegawai akan muncul setelah data tersedia.</p></div>}
      </div>
    </section>
    <section className="surface mobile-weekly-trend">
      <div className="trend-heading"><h2>Tren 7 hari terakhir</h2><p>Persentase pegawai yang sudah absen per hari</p></div>
      <div className="weekly-bars" role="img" aria-label={`Tren kehadiran 7 hari: ${trenMingguan.map((hari) => `${hari.shortLabel} ${hari.persentase}%`).join(", ")}`}>
        {trenMingguan.map((hari, index) => <div className="weekly-day" key={hari.tanggal}>
          <strong>{hari.persentase}%</strong>
          <div className="weekly-bar-track"><span className={`weekly-bar${index === trenMingguan.length - 1 ? " weekly-bar-current" : ""}${hari.persentase === 0 ? " weekly-bar-zero" : ""}`} style={{ height: `${hari.persentase ? Math.round((84 * hari.persentase) / 100) : 4}px` }}/></div>
          <span>{hari.shortLabel}</span>
        </div>)}
      </div>
    </section>
    <a className="surface mobile-location-link" href="https://maps.app.goo.gl/oF1cKzhAxEkfkxBt9" target="_blank" rel="noreferrer" aria-label="Buka lokasi Balai Desa Geneng di Google Maps">
      <span className="mobile-location-icon"><Icon name="mobile-pin" size={20} strokeWidth={1.8} /></span>
      <span className="mobile-location-copy"><strong>Lokasi absensi</strong><small>Balai Desa Geneng · Buka di Google Maps</small></span>
      <Icon className="mobile-location-chevron" name="mobile-chevron-right" size={18} strokeWidth={2} />
    </a>
  </div>;
}
