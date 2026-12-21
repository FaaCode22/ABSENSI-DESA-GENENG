"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Icon from "@/components/Icon";

interface Pengajuan {
  id: string; pegawai_id: string; jenis: string; tanggal_mulai: string; tanggal_selesai: string;
  alasan: string; status: string; asal: string; diajukan_pada: string; catatan_peninjau: string | null;
  pegawai_desa: { nama: string; nipd: string } | { nama: string; nipd: string }[] | null;
}
interface DataIzin { data: Pengajuan[]; pegawai: { id: string; nama: string }[]; pegawaiId: string | null; error?: string }

const LABEL_STATUS: Record<string, string> = { menunggu: "Menunggu", disetujui: "Disetujui", ditolak: "Ditolak", dibatalkan: "Dibatalkan" };
const TONE_STATUS: Record<string, string> = { menunggu: "warning", disetujui: "hadir", ditolak: "danger", dibatalkan: "neutral" };

function namaPegawai(p: Pengajuan): string {
  const peg = p.pegawai_desa;
  if (!peg) return "—";
  if (Array.isArray(peg)) return peg[0]?.nama ?? "—";
  return peg.nama;
}

export default function HalamanIzin({ peran }: { peran: string }) {
  const [data, setData] = useState<DataIzin | null>(null);
  const [fillStatus, setFillStatus] = useState("Semua status");
  const [error, setError] = useState("");
  const [pesan, setPesan] = useState("");
  const [sedang, setSedang] = useState(false);
  const [pratinjau, setPratinjau] = useState<{ hariKerja: number; hariLibur: number } | null>(null);

  const muat = useCallback(async (status?: string) => {
    const query = status && status !== "Semua status" ? `?status=${encodeURIComponent(status)}` : "";
    const response = await fetch(`/api/izin${query}`, { cache: "no-store" });
    const body = await response.json() as DataIzin;
    if (!response.ok) throw new Error(body.error ?? "Data izin tidak dapat dimuat.");
    setData(body);
  }, []);

  useEffect(() => { void muat().catch((c) => setError(c instanceof Error ? c.message : "Data izin tidak dapat dimuat.")); }, [muat]);
  useEffect(() => { if (fillStatus === "Semua status") return; void muat(fillStatus).catch((c) => setError(c instanceof Error ? c.message : "Data izin tidak dapat dimuat.")); }, [fillStatus, muat]);

  async function kirim(payload: Record<string, unknown>, sukses: string) {
    setError(""); setPesan(""); setSedang(true);
    try {
      const response = await fetch("/api/izin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const body = await response.json() as { error?: string; hariKerja?: number; hariLibur?: number };
      if (!response.ok) throw new Error(body.error ?? "Permintaan gagal.");
      if (payload.aksi === "pratinjau") setPratinjau({ hariKerja: body.hariKerja ?? 0, hariLibur: body.hariLibur ?? 0 });
      else { setPesan(sukses); await muat(); }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Permintaan gagal.");
    } finally { setSedang(false); }
  }

  if (!data) return <div className="records-page"><section className="page-intro"><div className="page-intro-copy"><p className="section-kicker">PERIZINAN</p><h2>Izin</h2><p>{error || "Memuat data..."}</p></div></section></div>;

  const bisaKelola = peran === "ADMIN" || peran === "OPERATOR";
  const daftar = data.data.filter((p) => fillStatus === "Semua status" || p.status === fillStatus);

  return <div className="records-page">
    <section className="page-intro"><div className="page-intro-copy"><p className="section-kicker">PERIZINAN</p><h2>Izin & Sakit</h2><p>{bisaKelola ? "Tinjau pengajuan dan catat izin untuk pegawai." : "Ajukan izin atau sakit, dan pantau statusnya."}</p></div></section>
    {(error || pesan) && <div className={`notice ${error ? "notice-error" : "notice-success"}`} role={error ? "alert" : "status"}>{error || pesan}<button aria-label="Tutup" onClick={() => { setError(""); setPesan(""); }}>×</button></div>}

    <section className="surface checkin-card" style={{ padding: "18px" }}>
      <form className="pegawai-form" onSubmit={(event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        void kirim({ aksi: "ajukan", pegawaiId: form.get("pegawaiId"), jenis: form.get("jenis"), mulai: form.get("mulai"), selesai: form.get("selesai"), alasan: form.get("alasan") }, "Pengajuan dikirim.");
        event.currentTarget.reset();
      }}>
        <h3>Ajukan izin / sakit</h3>
        {bisaKelola && <label>Pegawai<select name="pegawaiId" required><option value="">Pilih pegawai</option>{data.pegawai.map((p) => <option key={p.id} value={p.id}>{p.nama}</option>)}</select></label>}
        <label>Jenis<select name="jenis" defaultValue="Izin"><option>Izin</option><option>Sakit</option></select></label>
        <label>Dari<input name="mulai" type="date" required/></label>
        <label>Sampai<input name="selesai" type="date" required/></label>
        <label>Alasan<textarea name="alasan" required rows={3} placeholder="Isi alasan, minimal 5 karakter" style={{ width: "100%", padding: "8px", borderRadius: "7px", border: "1px solid #dfe6e1" }}/></label>
        <div className="pegawai-form-actions">
          <button type="button" className="status-edit-cancel" disabled={sedang} onClick={(event) => {
            const form = (event.currentTarget.closest("form") as HTMLFormElement);
            const mulai = (form.elements.namedItem("mulai") as HTMLInputElement).value;
            const selesai = (form.elements.namedItem("selesai") as HTMLInputElement).value;
            void kirim({ aksi: "pratinjau", mulai, selesai }, "");
          }}>Pratinjau durasi</button>
          <button type="submit" disabled={sedang}>{sedang ? "Mengirim..." : "Kirim pengajuan"}</button>
        </div>
        {pratinjau && <p className="panel-description">Rentang memuat {pratinjau.hariKerja} hari kerja (hari libur/akhir pekan {pratinjau.hariLibur} dilewati).</p>}
      </form>
    </section>

    <section className="surface checkin-card" style={{ padding: "18px" }}>
      <label>Filter status
        <select value={fillStatus} onChange={(event) => setFillStatus(event.target.value)} style={{ marginLeft: "8px" }}>{["Semua status", "menunggu", "disetujui", "ditolak", "dibatalkan"].map((s) => <option key={s} value={s}>{s === "Semua status" ? s : LABEL_STATUS[s]}</option>)}</select>
      </label>
      {daftar.length === 0 ? <p className="panel-description">Belum ada pengajuan.</p> : <div className="attendance-table-wrap"><table className="attendance-table"><caption className="visually-hidden">Daftar pengajuan izin</caption><thead><tr><th scope="col">Pegawai</th><th scope="col">Jenis</th><th scope="col">Rentang</th><th scope="col">Alasan</th><th scope="col">Status</th>{bisaKelola && <th scope="col">Tindakan</th>}</tr></thead><tbody>
        {daftar.map((p) => <tr key={p.id}>
          <td>{namaPegawai(p)}</td><td>{p.jenis}</td><td>{p.tanggal_mulai} s.d. {p.tanggal_selesai}</td><td style={{ maxWidth: "220px" }}><span title={p.alasan}>{p.alasan}</span>{p.catatan_peninjau && <small> {p.catatan_peninjau}</small>}</td>
          <td><span className={`attendance-badge badge-${TONE_STATUS[p.status] ?? "neutral"}`}><i/>{LABEL_STATUS[p.status] ?? p.status}</span></td>
          {bisaKelola && <td>{p.status === "menunggu" && <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
            <button type="button" className="edit-pegawai-button" onClick={async () => { const catatan = prompt("Catatan persetujuan (opsional)"); await kirim({ aksi: "setujui", id: p.id, catatan: catatan ?? "" }, "Pengajuan disetujui."); }}>Setujui</button>
            <button type="button" className="edit-pegawai-button" onClick={async () => { const catatan = prompt("Catatan penolakan (wajib)"); if (!catatan) return; await kirim({ aksi: "tolak", id: p.id, catatan }, "Pengajuan ditolak."); }}>Tolak</button>
          </div>}</td>}
        </tr>)}
      </tbody></table></div>}
    </section>
    <p className="honesty-note" style={{ padding: "0 4px" }}>Dinas Luar dibuat lewat halaman Agenda, bukan izin.</p>
  </div>;
}
