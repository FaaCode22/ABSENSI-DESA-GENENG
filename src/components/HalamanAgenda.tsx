"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

interface Peserta { pegawai_id: string; pegawai_desa: { nama: string; nipd: string } | { nama: string; nipd: string }[] | null }
interface Agenda { id: string; judul: string; tujuan: string; nomor_surat_tugas: string; keterangan: string; tanggal_mulai: string; tanggal_selesai: string; status: string; agenda_peserta: Peserta[] }
interface DataAgenda { data: Agenda[]; pegawai: { id: string; nama: string }[]; error?: string }

function namaPeserta(p: Peserta): string {
  const peg = p.pegawai_desa;
  if (!peg) return p.pegawai_id;
  return Array.isArray(peg) ? (peg[0]?.nama ?? p.pegawai_id) : peg.nama;
}

export default function HalamanAgenda({ peran }: { peran: string }) {
  const [data, setData] = useState<DataAgenda | null>(null);
  const [error, setError] = useState("");
  const [pesan, setPesan] = useState("");
  const [sedang, setSedang] = useState(false);

  const muat = useCallback(async () => {
    const response = await fetch("/api/agenda", { cache: "no-store" });
    const body = await response.json() as DataAgenda;
    if (!response.ok) throw new Error(body.error ?? "Data agenda tidak dapat dimuat.");
    setData(body);
  }, []);

  useEffect(() => { void muat().catch((c) => setError(c instanceof Error ? c.message : "Data agenda tidak dapat dimuat.")); }, [muat]);

  async function kirim(payload: Record<string, unknown>, sukses: string) {
    setError(""); setPesan(""); setSedang(true);
    try {
      const response = await fetch("/api/agenda", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const body = await response.json() as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Permintaan gagal.");
      setPesan(sukses); await muat();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Permintaan gagal.");
    } finally { setSedang(false); }
  }

  if (!data) return <div className="records-page"><section className="page-intro"><div className="page-intro-copy"><p className="section-kicker">DINAS LUAR</p><h2>Agenda</h2><p>{error || "Memuat data..."}</p></div></section></div>;

  const bisaKelola = peran === "ADMIN" || peran === "OPERATOR";

  return <div className="records-page">
    <section className="page-intro"><div className="page-intro-copy"><p className="section-kicker">DINAS LUAR</p><h2>Agenda Dinas Luar</h2><p>Peserta agenda otomatis tercatat Dinas Luar pada rentang tanggalnya.</p></div></section>
    {(error || pesan) && <div className={`notice ${error ? "notice-error" : "notice-success"}`} role={error ? "alert" : "status"}>{error || pesan}<button aria-label="Tutup" onClick={() => { setError(""); setPesan(""); }}>×</button></div>}

    {bisaKelola && <section className="surface checkin-card" style={{ padding: "18px" }}>
      <form className="pegawai-form" onSubmit={(event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const peserta = Array.from(event.currentTarget.querySelectorAll<HTMLInputElement>("input[name=peserta]:checked")).map((input) => input.value);
        void kirim({ aksi: "buat", judul: form.get("judul"), tujuan: form.get("tujuan"), nomorSurat: form.get("nomorSurat"), keterangan: form.get("keterangan"), mulai: form.get("mulai"), selesai: form.get("selesai"), peserta }, "Agenda dibuat.");
        event.currentTarget.reset();
      }}>
        <h3>Buat agenda</h3>
        <label>Judul<input name="judul" required/></label>
        <label>Tujuan<input name="tujuan"/></label>
        <label>Nomor surat tugas<input name="nomorSurat"/></label>
        <label>Keterangan<input name="keterangan"/></label>
        <label>Mulai<input name="mulai" type="date" required/></label>
        <label>Selesai<input name="selesai" type="date" required/></label>
        <fieldset style={{ border: "1px solid #dfe6e1", borderRadius: "7px", padding: "10px", maxHeight: "180px", overflowY: "auto" }}>
          <legend>Peserta</legend>
          {data.pegawai.map((p) => <label key={p.id} style={{ display: "flex", gap: "6px", alignItems: "center" }}><input type="checkbox" name="peserta" value={p.id}/>{p.nama}</label>)}
        </fieldset>
        <div className="pegawai-form-actions"><button type="submit" disabled={sedang}>{sedang ? "Menyimpan..." : "Simpan agenda"}</button></div>
      </form>
    </section>}

    <section className="surface checkin-card" style={{ padding: "18px" }}>
      {data.data.length === 0 ? <p className="panel-description">Belum ada agenda.</p> : <div className="attendance-table-wrap"><table className="attendance-table"><caption className="visually-hidden">Daftar agenda dinas luar</caption><thead><tr><th scope="col">Judul</th><th scope="col">Rentang</th><th scope="col">Peserta</th><th scope="col">Status</th>{bisaKelola && <th scope="col">Tindakan</th>}</tr></thead><tbody>
        {data.data.map((a) => <tr key={a.id}>
          <td><strong>{a.judul}</strong>{a.tujuan && <small>
            {" · "}{a.tujuan}</small>}{a.nomor_surat_tugas && <small> · {a.nomor_surat_tugas}</small>}</td>
          <td>{a.tanggal_mulai} s.d. {a.tanggal_selesai}</td>
          <td>{a.agenda_peserta.map(namaPeserta).join(", ")}</td>
          <td>{a.status === "berlaku" ? "Berlaku" : "Dibatalkan"}</td>
          {bisaKelola && <td>{a.status === "berlaku" && <button type="button" className="edit-pegawai-button" disabled={sedang} onClick={() => { if (confirm(`Batalkan agenda "${a.judul}"? Catatan Dinas Luar hari ini dan ke depan akan dihapus.`)) void kirim({ aksi: "batalkan", id: a.id }, "Agenda dibatalkan."); }}>Batalkan</button>}</td>}
        </tr>)}
      </tbody></table></div>}
    </section>
  </div>;
}
