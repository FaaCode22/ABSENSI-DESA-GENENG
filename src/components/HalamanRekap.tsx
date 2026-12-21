"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Icon from "@/components/Icon";

interface RingkasPegawai {
  pegawai_id: string; nama: string; jabatan: string;
  hari_wajib: number; hadir: number; terlambat: number; izin: number; sakit: number; dinas_luar: number;
  alpha: number; tanpa_catatan: number; di_luar_jadwal: number;
  menit_terlambat: number; menit_kerja: number; tanpa_jam_pulang: number; persen_kehadiran: number | null;
}
interface Hari {
  tanggal: string; jumlah_wajib: number; hadir: number; terlambat: number; izin: number; sakit: number;
  dinas_luar: number; alpha: number; tanpa_catatan: number; persen: number | null;
}
interface Matriks { pegawai_id: string; nama: string; tanggal: string; kode: string; jam_masuk: string | null; jam_pulang: string | null }
interface Tahunan { pegawai_id: string; nama: string; bulan: number; hari_wajib: number; hadir_efektif: number; persen: number | null }
interface Detail { tanggal: string; hari_nama: string; kode: string; status: string | null; jam_masuk: string | null; jam_pulang: string | null; menit_terlambat: number | null; sumber: string | null; dikoreksi: boolean; keterangan: string; di_luar_jadwal: boolean }

const JABATAN = ["Kepala Desa", "Sekretaris Desa", "Kaur Tata Usaha dan Umum", "Kaur Keuangan", "Kaur Perencanaan", "Kasi Pemerintahan", "Kasi Kesejahteraan", "Kasi Pelayanan", "Kepala Dusun (Kasun)"];
const NAMA_BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
type Tab = "ringkasan" | "matriks" | "tahunan" | "detail";

const bulanIni = (geser = 0) => {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + geser);
  return { dari: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`, sampai: new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().slice(0, 10), bulan: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}` };
};

export default function HalamanRekap() {
  const router = useRouter();
  const params = useSearchParams();
  const [tab, setTab] = useState<Tab>("ringkasan");
  const [dari, setDari] = useState(params.get("dari") || bulanIni().dari);
  const [sampai, setSampai] = useState(params.get("sampai") || bulanIni().sampai);
  const [bulan, setBulan] = useState(params.get("bulan") || bulanIni().bulan);
  const [tahun, setTahun] = useState(params.get("tahun") || String(new Date().getFullYear()));
  const [jabatan, setJabatan] = useState(params.get("jabatan") || "");
  const [pegawaiId, setPegawaiId] = useState(params.get("pegawaiId") || "");
  const [termasukNonaktif, setTermasukNonaktif] = useState(params.get("termasukNonaktif") === "1");
  const [pegawai, setPegawai] = useState<RingkasPegawai[]>([]);
  const [harian, setHarian] = useState<Hari[]>([]);
  const [matriks, setMatriks] = useState<Matriks[]>([]);
  const [tahunan, setTahunan] = useState<Tahunan[]>([]);
  const [detail, setDetail] = useState<Detail[]>([]);
  const [daftarPegawai, setDaftarPegawai] = useState<{ id: string; nama: string }[]>([]);
  const [memuat, setMemuat] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    void fetch("/api/pegawai", { cache: "no-store" })
      .then(async (r) => { if (!r.ok) return; const b = await r.json() as { data?: { id: string; nama: string }[] }; setDaftarPegawai(b.data ?? []); })
      .catch(() => undefined);
  }, []);

  const query = useMemo(() => {
    const q = new URLSearchParams({ dari, sampai, jabatan, termasukNonaktif: termasukNonaktif ? "1" : "0" });
    if (bulan) q.set("bulan", bulan);
    if (tahun) q.set("tahun", tahun);
    if (pegawaiId) q.set("pegawaiId", pegawaiId);
    return q;
  }, [dari, sampai, jabatan, termasukNonaktif, bulan, tahun, pegawaiId]);

  const muat = useCallback(async () => {
    setMemuat(true); setError("");
    try {
      if (tab === "ringkasan") {
        const response = await fetch(`/api/rekap?${query.toString()}`, { cache: "no-store" });
        const body = await response.json() as { pegawai?: RingkasPegawai[]; harian?: Hari[]; error?: string };
        if (!response.ok) throw new Error(body.error ?? "Rekap tidak dapat dimuat.");
        setPegawai(body.pegawai ?? []); setHarian(body.harian ?? []);
      } else if (tab === "matriks") {
        const response = await fetch(`/api/rekap?jenis=matriks&bulan=${bulan}&jabatan=${jabatan}`, { cache: "no-store" });
        const body = await response.json() as Matriks[] & { error?: string };
        if (!response.ok) throw new Error((body as unknown as { error?: string }).error ?? "Matriks tidak dapat dimuat.");
        setMatriks(body as unknown as Matriks[]);
      } else if (tab === "tahunan") {
        const response = await fetch(`/api/rekap?jenis=tahunan&tahun=${tahun}&jabatan=${jabatan}`, { cache: "no-store" });
        const body = await response.json() as Tahunan[] & { error?: string };
        if (!response.ok) throw new Error((body as unknown as { error?: string }).error ?? "Rekap tahunan tidak dapat dimuat.");
        setTahunan(body as unknown as Tahunan[]);
      } else {
        if (!pegawaiId) { setDetail([]); return; }
        const response = await fetch(`/api/rekap?jenis=detail&pegawaiId=${pegawaiId}&dari=${dari}&sampai=${sampai}`, { cache: "no-store" });
        const body = await response.json() as Detail[] & { error?: string };
        if (!response.ok) throw new Error((body as unknown as { error?: string }).error ?? "Detail tidak dapat dimuat.");
        setDetail(body as unknown as Detail[]);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Rekap tidak dapat dimuat.");
    } finally { setMemuat(false); }
  }, [tab, query, bulan, tahun, jabatan, pegawaiId, dari, sampai]);

  useEffect(() => { void muat(); }, [muat]);

  function terapkan() {
    router.replace(`/rekap?${query.toString()}`);
  }

  const total = pegawai.reduce((acc, r) => ({
    hariWajib: acc.hariWajib + Number(r.hari_wajib), hadir: acc.hadir + Number(r.hadir), terlambat: acc.terlambat + Number(r.terlambat),
    izin: acc.izin + Number(r.izin), sakit: acc.sakit + Number(r.sakit), dinasLuar: acc.dinasLuar + Number(r.dinas_luar),
    alpha: acc.alpha + Number(r.alpha), tanpaCatatan: acc.tanpaCatatan + Number(r.tanpa_catatan),
  }), { hariWajib: 0, hadir: 0, terlambat: 0, izin: 0, sakit: 0, dinasLuar: 0, alpha: 0, tanpaCatatan: 0 });
  const persenKeseluruhan = total.hariWajib ? Math.round((total.hadir + total.terlambat + total.dinasLuar) / total.hariWajib * 1000) / 10 : null;

  const tanggalMatriks = useMemo(() => [...new Set(matriks.map((m) => m.tanggal))], [matriks]);
  const pegawaiMatriks = useMemo(() => [...new Map(matriks.map((m) => [m.pegawai_id, m.nama])).entries()], [matriks]);
  const selMatriks = useMemo(() => new Map(matriks.map((m) => [`${m.pegawai_id}|${m.tanggal}`, m])), [matriks]);
  const pegawaiTahunan = useMemo(() => [...new Map(tahunan.map((t) => [t.pegawai_id, t.nama])).entries()], [tahunan]);
  const selTahunan = useMemo(() => new Map(tahunan.map((t) => [`${t.pegawai_id}|${t.bulan}`, t])), [tahunan]);

  return <div className="records-page records-page-rekap">
    <section className="page-intro">
      <div className="page-intro-copy">
        <p className="section-kicker">LAPORAN</p>
        <h2>Rekap Kehadiran</h2>
        <p>Persentase dihitung dari hari kerja efektif dalam masa tugas; data hanya sampai hari yang sudah ditutup.</p>
      </div>
      <div className="report-date-actions">
        <a className="export-link" href={`/api/laporan/xlsx?${query.toString()}`}><span className="desktop-export-copy">Ekspor Excel <span>↓</span></span><Icon className="mobile-only-icon" name="mobile-download" size={20} strokeWidth={1.9} /></a>
        <a className="export-link" href={`/api/laporan/pdf?${query.toString()}`}><span className="desktop-export-copy">Cetak PDF <span>↓</span></span><Icon className="mobile-only-icon" name="mobile-download" size={20} strokeWidth={1.9} /></a>
      </div>
    </section>

    <section className="surface checkin-card" style={{ padding: "16px" }}>
      <div className="checkin-tabs" role="tablist" aria-label="Bagian rekap">
        {([["ringkasan", "Ringkasan"], ["matriks", "Matriks Bulanan"], ["tahunan", "Tahunan"], ["detail", "Detail Pegawai"]] as [Tab, string][]).map(([nilai, label]) =>
          <button key={nilai} type="button" role="tab" aria-selected={tab === nilai} className={tab === nilai ? "checkin-tab-active" : ""} onClick={() => setTab(nilai)}>{label}</button>)}
      </div>
      <div className="checkin-form" style={{ alignItems: "end" }}>
        {(tab === "ringkasan" || tab === "detail") && <>
          <label>Dari<input type="date" value={dari} onChange={(e) => setDari(e.target.value)}/></label>
          <label>Sampai<input type="date" value={sampai} onChange={(e) => setSampai(e.target.value)}/></label>
        </>}
        {tab === "matriks" && <label>Bulan<input type="month" value={bulan} onChange={(e) => setBulan(e.target.value)}/></label>}
        {tab === "tahunan" && <label>Tahun<input type="number" min={2000} max={2100} value={tahun} onChange={(e) => setTahun(e.target.value)}/></label>}
        {(tab === "ringkasan" || tab === "matriks" || tab === "tahunan") && <label>Jabatan<select value={jabatan} onChange={(e) => setJabatan(e.target.value)}><option value="">Semua jabatan</option>{JABATAN.map((j) => <option key={j}>{j}</option>)}</select></label>}
        {tab === "detail" && <label>Pegawai<select value={pegawaiId} onChange={(e) => setPegawaiId(e.target.value)}><option value="">Pilih pegawai</option>{daftarPegawai.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}</select></label>}
        {tab === "ringkasan" && <label style={{ flexDirection: "row", alignItems: "center", gap: "6px" }}><input type="checkbox" checked={termasukNonaktif} onChange={(e) => setTermasukNonaktif(e.target.checked)} style={{ width: "20px", height: "20px" }}/> Termasuk nonaktif</label>}
        <button type="button" className="checkin-submit" onClick={terapkan} style={{ minWidth: "120px" }}>Terapkan</button>
      </div>
    </section>

    {error && <div className="notice notice-error" role="alert">{error}</div>}

    {tab === "ringkasan" && <>
      <section className="stat-grid report-stat-grid" aria-label="Total rekap">
        {[{ label: "Hari Wajib", value: total.hariWajib, tone: "neutral" }, { label: "Hadir", value: total.hadir, tone: "success" }, { label: "Terlambat", value: total.terlambat, tone: "warning" }, { label: "Izin/Sakit", value: total.izin + total.sakit, tone: "neutral" }, { label: "Dinas Luar", value: total.dinasLuar, tone: "neutral" }, { label: "Alpha", value: total.alpha, tone: "danger" }, { label: "Tanpa Catatan", value: total.tanpaCatatan, tone: "warning" }, { label: "Kehadiran", value: persenKeseluruhan === null ? "–" : `${persenKeseluruhan}%`, tone: "success" }].map((item, index) =>
          <article className={`stat-card stat-${item.tone}`} key={item.label}><div className="stat-copy"><span className="stat-label">{item.label}</span><strong className="stat-value">{memuat ? "…" : item.value}</strong></div><span className="stat-index">0{index + 1}</span></article>)}
      </section>

      {harian.length > 0 && <section className="surface checkin-card" style={{ padding: "16px" }}>
        <h3 style={{ margin: "0 0 10px" }}>Tren persentase harian</h3>
        <div className="weekly-chart" role="img" aria-label={`Tren harian: ${harian.map((h) => `${h.tanggal} ${h.persen ?? 0}%`).join(", ")}`}>
          <div className="weekly-y-axis"><span>100%</span><span>75%</span><span>50%</span><span>25%</span><span>0%</span></div>
          <div className="weekly-bars">{harian.map((h) => <div className="weekly-day" key={h.tanggal} title={`${h.tanggal}: ${h.persen ?? 0}%`}><strong>{h.persen ?? 0}%</strong><div className="weekly-bar-track"><span className="weekly-bar" style={{ height: `${h.persen ? Math.round((84 * Number(h.persen)) / 100) : 4}px` }}/></div><span className="weekly-day-label">{h.tanggal.slice(8)}</span></div>)}</div>
        </div>
      </section>}

      <section className="surface attendance-card records-table-card">
        <div className="attendance-table-wrap"><table className="attendance-table"><caption className="visually-hidden">Rekap per pegawai</caption>
          <thead><tr><th scope="col">Nama</th><th scope="col">Hari wajib</th><th scope="col">H</th><th scope="col">T</th><th scope="col">I</th><th scope="col">S</th><th scope="col">DL</th><th scope="col">A</th><th scope="col">Tanpa catatan</th><th scope="col">Menit terlambat</th><th scope="col">%</th></tr></thead>
          <tbody>{pegawai.map((r) => <tr key={r.pegawai_id} className={Number(r.tanpa_catatan) > 0 || Number(r.tanpa_jam_pulang) > 0 ? "row-peringatan" : ""}>
            <td><button type="button" className="table-person-select" onClick={() => { setPegawaiId(r.pegawai_id); setTab("detail"); }}>{r.nama}</button><small>{r.jabatan}</small></td>
            <td>{r.hari_wajib}</td><td>{r.hadir}</td><td>{r.terlambat}</td><td>{r.izin}</td><td>{r.sakit}</td><td>{r.dinas_luar}</td><td>{r.alpha}</td>
            <td>{Number(r.tanpa_catatan) > 0 ? <strong>{r.tanpa_catatan} ⚠</strong> : r.tanpa_catatan}</td><td>{r.menit_terlambat}</td><td>{r.persen_kehadiran ?? "–"}</td>
          </tr>)}</tbody></table></div>
      </section>
    </>}

    {tab === "matriks" && <section className="surface attendance-card records-table-card">
      {matriks.length === 0 ? <p className="panel-description">{memuat ? "Memuat..." : "Tidak ada data."}</p> : <>
        <p className="panel-description" style={{ padding: "0 12px" }}>Legenda: H Hadir · T Terlambat · I Izin · S Sakit · DL Dinas Luar · A Alpha · - Tanpa catatan · L Libur/akhir pekan · kosong = masa depan atau di luar masa tugas</p>
        <div className="attendance-table-wrap"><table className="attendance-table matriks-table"><caption className="visually-hidden">Matriks kehadiran bulanan</caption>
          <thead><tr><th scope="col" style={{ position: "sticky", left: 0, background: "#fff" }}>Nama</th>{tanggalMatriks.map((t) => <th scope="col" key={t}>{Number(t.slice(8))}</th>)}</tr></thead>
          <tbody>{pegawaiMatriks.map(([id, nama]) => <tr key={id}><td style={{ position: "sticky", left: 0, background: "#fff" }}>{nama}</td>{tanggalMatriks.map((t) => { const sel = selMatriks.get(`${id}|${t}`); return <td key={t} className={`matriks-kode kode-${(sel?.kode || "x").replace("DL", "dl")}`} title={`${nama} ${t}${sel?.jam_masuk ? ` masuk ${sel.jam_masuk}` : ""}${sel?.jam_pulang ? ` pulang ${sel.jam_pulang}` : ""}`}>{sel?.kode === "" ? "" : sel?.kode ?? "-"}</td>; })}</tr>)}</tbody></table></div>
      </>}
    </section>}

    {tab === "tahunan" && <section className="surface attendance-card records-table-card">
      {tahunan.length === 0 ? <p className="panel-description">{memuat ? "Memuat..." : "Tidak ada data."}</p> : <div className="attendance-table-wrap"><table className="attendance-table"><caption className="visually-hidden">Rekap tahunan per pegawai per bulan</caption>
        <thead><tr><th scope="col">Nama</th>{NAMA_BULAN.map((b) => <th scope="col" key={b}>{b}</th>)}</tr></thead>
        <tbody>{pegawaiTahunan.map(([id, nama]) => <tr key={id}><td>{nama}</td>{NAMA_BULAN.map((_, index) => { const sel = selTahunan.get(`${id}|${index + 1}`); const persen = sel?.persen; return <td key={index} title={sel ? `${sel.hadir_efektif}/${sel.hari_wajib} hari` : ""}>{persen === null || persen === undefined ? "–" : `${persen}%`}</td>; })}</tr>)}</tbody></table></div>}
    </section>}

    {tab === "detail" && <section className="surface attendance-card records-table-card">
      {!pegawaiId ? <p className="panel-description">Pilih pegawai untuk melihat detail harian.</p> : detail.length === 0 ? <p className="panel-description">{memuat ? "Memuat..." : "Tidak ada data."}</p> : <div className="attendance-table-wrap"><table className="attendance-table"><caption className="visually-hidden">Detail harian pegawai</caption>
        <thead><tr><th scope="col">Tanggal</th><th scope="col">Kode</th><th scope="col">Status</th><th scope="col">Masuk</th><th scope="col">Pulang</th><th scope="col">Terlambat</th><th scope="col">Sumber</th><th scope="col">Keterangan</th></tr></thead>
        <tbody>{detail.map((d) => <tr key={d.tanggal}>
          <td>{d.tanggal}{d.di_luar_jadwal && <small> di luar jadwal</small>}</td><td>{d.kode || "–"}</td><td>{d.status ?? "–"}{d.dikoreksi && <small> dikoreksi</small>}</td>
          <td>{d.jam_masuk?.slice(0, 5) ?? "–"}</td><td>{d.jam_pulang?.slice(0, 5) ?? "–"}</td><td>{d.menit_terlambat ?? "–"}</td><td>{d.sumber ?? "–"}</td><td>{d.keterangan || "–"}</td>
        </tr>)}</tbody></table></div>}
    </section>}
  </div>;
}
