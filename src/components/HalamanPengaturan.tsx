"use client";

import { useEffect, useState, type FormEvent } from "react";
import Icon from "@/components/Icon";

type HariKerja = { periode_id: string; hari: number; hari_kerja: boolean; jam_masuk: string | null; jam_pulang: string | null; toleransi_menit: number };
type Periode = { id: string; nama: string; jenis: "reguler" | "khusus"; mulai: string; selesai: string | null; hari: HariKerja[] };
type Libur = { id: string; tanggal: string; nama: string; jenis: string; keterangan: string; sumber: string };
type Penutupan = { tanggal: string; dijalankan_pada: string; jumlah_alpha: number; sumber: string };
type Pengaturan = { nama_desa: string; kecamatan: string; kabupaten: string; provinsi: string; alamat: string; telepon: string; email: string; penutupan_aktif: boolean; jam_tutup: string; penutupan_mulai_tanggal: string | null; absen_mandiri_aktif: boolean; kiosk_aktif: boolean; qr_wajib: boolean; geofence_wajib: boolean; qr_interval_detik: number; radius_meter: number; akurasi_maks_meter: number; lokasi_lat: number | null; lokasi_lng: number | null; jam_pengingat_masuk: string | null; jam_pengingat_pulang: string | null; jam_ringkasan: string | null; saluran_email_aktif: boolean; saluran_whatsapp_aktif: boolean; retensi_lokasi_bulan: number };
type DataPengaturan = { pengaturan: Pengaturan | null; periode: Periode[]; libur: Libur[]; penutupan: Penutupan[]; pegawai: { id: string; nama: string; jabatan: string }[]; server: { tanggal: string; jam: string }; error?: string };

const NAMA_HARI = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
const LABEL_JENIS_LIBUR: Record<string, string> = { nasional: "Nasional", cuti_bersama: "Cuti bersama", desa: "Khusus desa" };
type Tab = "desa" | "jam" | "libur" | "penutupan" | "absen" | "laporan" | "notifikasi";

export default function HalamanPengaturan({ peran }: { peran: string }) {
  const [tab, setTab] = useState<Tab>("desa");
  const [data, setData] = useState<DataPengaturan | null>(null);
  const [tahun, setTahun] = useState("");
  const [error, setError] = useState("");
  const [pesan, setPesan] = useState("");
  const [sedangMenyimpan, setSedangMenyimpan] = useState(false);

  const hanyaLihat = peran === "PIMPINAN";

  async function muatData(tahunPilih?: string) {
    const query = tahunPilih ? `?tahun=${tahunPilih}` : "";
    const response = await fetch(`/api/pengaturan${query}`, { cache: "no-store" });
    const body = await response.json() as DataPengaturan;
    if (!response.ok) throw new Error(body.error ?? "Pengaturan tidak dapat dimuat.");
    setData(body);
    if (!tahunPilih) setTahun(body.server.tanggal.slice(0, 4));
  }

  useEffect(() => {
    void muatData()
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Pengaturan tidak dapat dimuat."));
  }, []);

  useEffect(() => {
    if (!tahun) return;
    void muatData(tahun).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Pengaturan tidak dapat dimuat."));
  }, [tahun]);

  async function kirim(payload: Record<string, unknown>, sukses: string) {
    setError(""); setPesan(""); setSedangMenyimpan(true);
    try {
      const response = await fetch("/api/pengaturan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const result = await response.json() as { error?: string; dibuat?: number; dilewati?: number; ditolak?: string[]; jumlahAlpha?: number; akanDitandai?: string[]; catatan?: string };
      if (!response.ok) throw new Error(result.error ?? "Pengaturan tidak dapat disimpan.");
      if (payload.aksi === "impor-libur") setPesan(`${sukses} Dibuat ${result.dibuat ?? 0}, dilewati ${result.dilewati ?? 0}${result.ditolak?.length ? `, baris tidak valid: ${result.ditolak.length}` : ""}.`);
      else if (payload.aksi === "jalankan-penutupan") setPesan(`${sukses} ${result.jumlahAlpha ?? 0} catatan Alpha dibuat.`);
      else if (payload.aksi === "pratinjau-penutupan") setPesan(result.akanDitandai?.length ? `AKAN ditandai Alpha: ${result.akanDitandai.join(", ")}` : (result.catatan ?? "Tidak ada yang akan ditandai."));
      else setPesan(sukses);
      await muatData(tahun);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Pengaturan tidak dapat disimpan.");
    } finally {
      setSedangMenyimpan(false);
    }
  }

  if (!data) return <div className="records-page"><section className="page-intro"><div className="page-intro-copy"><p className="section-kicker">ADMINISTRASI</p><h2>Pengaturan</h2><p>Memuat pengaturan...</p></div></section>{error && <div className="notice notice-error" role="alert">{error}</div>}</div>;

  const reguler = data.periode.find((p) => p.jenis === "reguler");
  const khusus = data.periode.filter((p) => p.jenis === "khusus");
  const hariIni = data.server.tanggal;

  return <div className="records-page records-page-rekap">
    <section className="page-intro">
      <div className="page-intro-copy">
        <p className="section-kicker">ADMINISTRASI</p>
        <h2>Pengaturan</h2>
        <p>Data desa, jam kerja, hari libur, dan penutupan harian. Waktu server: {data.server.tanggal} {data.server.jam} WIB.</p>
      </div>
    </section>
    {(error || pesan) && <div className={`notice ${error ? "notice-error" : "notice-success"}`} role={error ? "alert" : "status"} aria-live={error ? "assertive" : "polite"}>{error || pesan}<button aria-label="Tutup pesan" onClick={() => { setError(""); setPesan(""); }}>×</button></div>}

    <section className="surface checkin-card" style={{ padding: "18px" }}>
      <div className="checkin-tabs" role="tablist" aria-label="Bagian pengaturan">
        {([["desa", "Data Desa"], ["jam", "Jam Kerja"], ["libur", "Hari Libur"], ["penutupan", "Penutupan Harian"], ["absen", "Absen Mandiri"], ["laporan", "Laporan"], ["notifikasi", "Notifikasi"]] as [Tab, string][]).map(([nilai, label]) =>
          <button key={nilai} type="button" role="tab" aria-selected={tab === nilai} className={tab === nilai ? "checkin-tab-active" : ""} onClick={() => setTab(nilai)}>{label}</button>)}
      </div>

      {tab === "desa" && <form className="pegawai-form" onSubmit={(event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        void kirim({ aksi: "simpan-data-desa", namaDesa: form.get("namaDesa"), kecamatan: form.get("kecamatan"), kabupaten: form.get("kabupaten"), provinsi: form.get("provinsi"), alamat: form.get("alamat"), telepon: form.get("telepon"), email: form.get("email") }, "Data desa disimpan.");
      }}>
        <label>Nama desa<input name="namaDesa" defaultValue={data.pengaturan?.nama_desa ?? ""} disabled={hanyaLihat} required/></label>
        <label>Kecamatan<input name="kecamatan" defaultValue={data.pengaturan?.kecamatan ?? ""} disabled={hanyaLihat}/></label>
        <label>Kabupaten<input name="kabupaten" defaultValue={data.pengaturan?.kabupaten ?? ""} disabled={hanyaLihat}/></label>
        <label>Provinsi<input name="provinsi" defaultValue={data.pengaturan?.provinsi ?? ""} disabled={hanyaLihat}/></label>
        <label>Alamat<input name="alamat" defaultValue={data.pengaturan?.alamat ?? ""} disabled={hanyaLihat}/></label>
        <label>Telepon<input name="telepon" defaultValue={data.pengaturan?.telepon ?? ""} disabled={hanyaLihat}/></label>
        <label>Email<input name="email" type="email" defaultValue={data.pengaturan?.email ?? ""} disabled={hanyaLihat}/></label>
        {!hanyaLihat && <div className="pegawai-form-actions"><button type="submit" disabled={sedangMenyimpan}>{sedangMenyimpan ? "Menyimpan..." : "Simpan data desa"}</button></div>}
      </form>}

      {tab === "jam" && <>
        <p className="panel-description">Periode reguler berlaku setiap hari. Periode khusus (misalnya Ramadan) menimpa reguler pada rentangnya.</p>
        {reguler && <div className="attendance-table-wrap"><table className="attendance-table"><caption className="visually-hidden">Jam kerja periode reguler</caption><thead><tr><th scope="col">Hari</th><th scope="col">Hari kerja</th><th scope="col">Masuk</th><th scope="col">Pulang</th><th scope="col">Toleransi (menit)</th></tr></thead><tbody>
          {NAMA_HARI.map((nama, index) => {
            const hari = index + 1;
            const baris = reguler.hari.find((h) => h.hari === hari);
            return <tr key={hari}><td>{nama}</td><td colSpan={4}>
              <form className="checkin-form" style={{ gridTemplateColumns: "120px 120px 120px 120px auto", paddingTop: 0 }} onSubmit={(event: FormEvent<HTMLFormElement>) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                void kirim({ aksi: "simpan-jam-hari", periodeId: reguler.id, hari, hariKerja: form.get("hariKerja") === "on", jamMasuk: form.get("jamMasuk"), jamPulang: form.get("jamPulang"), toleransiMenit: Number(form.get("toleransi") ?? 0) }, `Jam kerja ${nama} disimpan.`);
              }}>
                <label>Kerja<input name="hariKerja" type="checkbox" defaultChecked={baris?.hari_kerja ?? false} disabled={hanyaLihat} style={{ height: "20px", width: "20px" }}/></label>
                <label>Masuk<input name="jamMasuk" type="time" defaultValue={baris?.jam_masuk?.slice(0, 5) ?? ""} disabled={hanyaLihat}/></label>
                <label>Pulang<input name="jamPulang" type="time" defaultValue={baris?.jam_pulang?.slice(0, 5) ?? ""} disabled={hanyaLihat}/></label>
                <label>Toleransi<input name="toleransi" type="number" min={0} max={120} defaultValue={baris?.toleransi_menit ?? 0} disabled={hanyaLihat}/></label>
                {!hanyaLihat && <button className="checkin-submit" type="submit" disabled={sedangMenyimpan}>Simpan</button>}
              </form>
            </td></tr>;
          })}
        </tbody></table></div>}

        <h3 style={{ margin: "18px 0 6px" }}>Periode khusus</h3>
        {khusus.length === 0 && <p className="panel-description">Belum ada periode khusus.</p>}
        <ul className="attendance-mobile-list" style={{ display: "grid", gap: "8px" }}>
          {khusus.map((periode) => <li key={periode.id} className="attendance-mobile-card" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
            <span><strong>{periode.nama}</strong><br/><small>{periode.mulai} s.d. {periode.selesai ?? "tanpa batas"}</small></span>
            {!hanyaLihat && <button type="button" className="edit-pegawai-button" onClick={() => void kirim({ aksi: "hapus-periode", periodeId: periode.id }, "Periode khusus dihapus.")}>Hapus</button>}
          </li>)}
        </ul>

        {!hanyaLihat && <form className="pegawai-form" onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void kirim({ aksi: "simpan-periode", nama: form.get("nama"), mulai: form.get("mulai"), selesai: form.get("selesai") }, "Periode khusus disimpan.");
        }}>
          <h3>Tambah periode khusus</h3>
          <label>Nama<input name="nama" placeholder="Contoh: Ramadan 2027" required/></label>
          <label>Mulai<input name="mulai" type="date" required/></label>
          <label>Selesai<input name="selesai" type="date" required/></label>
          <div className="pegawai-form-actions"><button type="submit" disabled={sedangMenyimpan}>Tambah periode</button></div>
        </form>}
      </>}

      {tab === "libur" && <>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <label> Tahun
            <input type="number" min={2000} max={2100} value={tahun} onChange={(event) => setTahun(event.target.value)} style={{ marginLeft: "8px", width: "90px" }}/>
          </label>
        </div>
        {data.libur.length === 0 ? <p className="panel-description">Belum ada hari libur pada {tahun}.</p> : <div className="attendance-table-wrap"><table className="attendance-table"><caption className="visually-hidden">Hari libur tahun {tahun}</caption><thead><tr><th scope="col">Tanggal</th><th scope="col">Nama</th><th scope="col">Jenis</th>{!hanyaLihat && <th scope="col">Aksi</th>}</tr></thead><tbody>
          {data.libur.map((item) => <tr key={item.id}><td>{item.tanggal}</td><td>{item.nama}</td><td>{LABEL_JENIS_LIBUR[item.jenis] ?? item.jenis}</td>{!hanyaLihat && <td><button type="button" className="edit-pegawai-button" onClick={() => void kirim({ aksi: "hapus-libur", id: item.id }, "Hari libur dihapus.")}>Hapus</button></td>}</tr>)}
        </tbody></table></div>}
        {!hanyaLihat && <>
          <form className="pegawai-form" onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            void kirim({ aksi: "tambah-libur", tanggal: form.get("tanggal"), nama: form.get("nama"), jenis: form.get("jenis"), keterangan: form.get("keterangan") }, "Hari libur ditambahkan.");
            event.currentTarget.reset();
          }}>
            <h3>Tambah hari libur</h3>
            <label>Tanggal<input name="tanggal" type="date" required/></label>
            <label>Nama<input name="nama" required/></label>
            <label>Jenis<select name="jenis" defaultValue="nasional"><option value="nasional">Nasional</option><option value="cuti_bersama">Cuti bersama</option><option value="desa">Khusus desa</option></select></label>
            <label>Keterangan<input name="keterangan"/></label>
            <div className="pegawai-form-actions"><button type="submit" disabled={sedangMenyimpan}>Tambah</button></div>
          </form>
          <form className="pegawai-form" onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            void kirim({ aksi: "impor-libur", csv: form.get("csv") }, "Impor selesai.");
          }}>
            <h3>Impor CSV</h3>
            <p className="panel-description">Format: <code>tanggal,nama,jenis</code> per baris (jenis: nasional / cuti_bersama / desa). Tanggal yang sudah ada dilewati. <strong>Jangan mengisi tanggal libur nasional dari ingatan</strong>: ambil dari sumber resmi (SKB 3 Menteri).</p>
            <label>Isi CSV<textarea name="csv" rows={6} placeholder={"2027-01-01,Tahun Baru,nasional\n2027-03-19,Nyepi,nasional"} style={{ width: "100%", padding: "8px", border: "1px solid #dfe6e1", borderRadius: "7px", fontFamily: "var(--mono)", fontSize: "12px" }}/></label>
            <div className="pegawai-form-actions"><button type="submit" disabled={sedangMenyimpan}>Impor</button></div>
          </form>
        </>}
      </>}

      {tab === "penutupan" && <>
        <p className="panel-description">Penutupan harian membuat catatan <strong>Alpha</strong> untuk pegawai aktif dalam masa tugas yang belum punya catatan absensi pada hari kerja. <strong>Pastikan hari libur sudah terisi</strong> sebelum mengaktifkan penutupan otomatis.</p>
        <form className="pegawai-form" onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void kirim({ aksi: "simpan-penutupan", aktif: form.get("aktif") === "on", jamTutup: form.get("jamTutup"), mulaiTanggal: form.get("mulaiTanggal") }, "Pengaturan penutupan disimpan.");
        }}>
          <label style={{ display: "flex", alignItems: "center", gap: "8px" }}><input name="aktif" type="checkbox" defaultChecked={data.pengaturan?.penutupan_aktif ?? false} disabled={peran !== "ADMIN"} style={{ width: "20px", height: "20px" }}/> Aktifkan penutupan otomatis</label>
          <label>Jam tutup<input name="jamTutup" type="time" defaultValue={data.pengaturan?.jam_tutup?.slice(0, 5) ?? "17:00"} disabled={peran !== "ADMIN"}/></label>
          <label>Mulai diproses sejak tanggal<input name="mulaiTanggal" type="date" defaultValue={data.pengaturan?.penutupan_mulai_tanggal ?? ""} disabled={peran !== "ADMIN"}/></label>
          {peran === "ADMIN" && <div className="pegawai-form-actions"><button type="submit" disabled={sedangMenyimpan}>Simpan</button></div>}
        </form>

        {peran === "ADMIN" && <form className="pegawai-form" onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void kirim({ aksi: "pratinjau-penutupan", tanggal: form.get("tanggal") }, "Pratinjau penutupan.");
        }}>
          <h3>Penutupan manual satu tanggal</h3>
          <label>Tanggal<input name="tanggal" type="date" max={hariIni} required/></label>
          <div className="pegawai-form-actions"><button type="submit" disabled={sedangMenyimpan}>Pratinjau (dry-run)</button></div>
        </form>}

        {peran === "ADMIN" && <form className="pegawai-form" onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void kirim({ aksi: "jalankan-penutupan", tanggal: form.get("tanggal") }, "Penutupan dijalankan.");
        }}>
          <h3>Jalankan penutupan</h3>
          <p className="panel-description">Jalankan dry-run di atas dulu dan periksa daftar namanya.</p>
          <label>Tanggal<input name="tanggal" type="date" max={hariIni} required/></label>
          <div className="pegawai-form-actions"><button type="submit" disabled={sedangMenyimpan}>Jalankan penutupan</button></div>
        </form>}

        <h3 style={{ marginTop: "18px" }}>Riwayat penutupan</h3>
        {data.penutupan.length === 0 ? <p className="panel-description">Belum pernah ada penutupan.</p> : <div className="attendance-table-wrap"><table className="attendance-table"><caption className="visually-hidden">Riwayat penutupan harian</caption><thead><tr><th scope="col">Tanggal</th><th scope="col">Dijalankan</th><th scope="col">Alpha dibuat</th><th scope="col">Sumber</th></tr></thead><tbody>
          {data.penutupan.map((item) => <tr key={item.tanggal}><td>{item.tanggal}</td><td>{item.dijalankan_pada.slice(0, 16).replace("T", " ")}</td><td>{item.jumlah_alpha}</td><td>{item.sumber}</td></tr>)}
        </tbody></table></div>}
      </>}

      {tab === "absen" && <>
        <p className="panel-description">Absen mandiri: pegawai absen dari HP dengan QR berputar dan/atau lokasi dalam radius balai desa. Mode kiosk: perangkat di balai desa memakai NIPD + PIN. Tidak ada foto selfie.</p>
        <form className="pegawai-form" onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const angka = (nama: string) => Number(form.get(nama));
          void kirim({
            aksi: "simpan-absen-mandiri",
            aktif: form.get("aktif") === "on",
            kioskAktif: form.get("kioskAktif") === "on",
            qrWajib: form.get("qrWajib") === "on",
            geofenceWajib: form.get("geofenceWajib") === "on",
            radius: angka("radius"), akurasi: angka("akurasi"), intervalQr: angka("intervalQr"),
            lat: (form.get("lat") as string) || null, lng: (form.get("lng") as string) || null,
          }, "Pengaturan absen mandiri disimpan.");
        }}>
          <label style={{ display: "flex", alignItems: "center", gap: "8px" }}><input name="aktif" type="checkbox" defaultChecked={data.pengaturan?.absen_mandiri_aktif ?? false} disabled={peran !== "ADMIN"} style={{ width: "20px", height: "20px" }}/> Aktifkan absen mandiri</label>
          <label style={{ display: "flex", alignItems: "center", gap: "8px" }}><input name="kioskAktif" type="checkbox" defaultChecked={data.pengaturan?.kiosk_aktif ?? false} disabled={peran !== "ADMIN"} style={{ width: "20px", height: "20px" }}/> Aktifkan mode kiosk</label>
          <label style={{ display: "flex", alignItems: "center", gap: "8px" }}><input name="qrWajib" type="checkbox" defaultChecked={data.pengaturan?.qr_wajib ?? true} disabled={peran !== "ADMIN"} style={{ width: "20px", height: "20px" }}/> Wajib QR berputar</label>
          <label style={{ display: "flex", alignItems: "center", gap: "8px" }}><input name="geofenceWajib" type="checkbox" defaultChecked={data.pengaturan?.geofence_wajib ?? true} disabled={peran !== "ADMIN"} style={{ width: "20px", height: "20px" }}/> Wajib lokasi dalam radius</label>
          <label>Lintang balai desa<input name="lat" inputMode="decimal" defaultValue={data.pengaturan?.lokasi_lat ?? ""} disabled={peran !== "ADMIN"} placeholder="-6.123456"/></label>
          <label>Bujur balai desa<input name="lng" inputMode="decimal" defaultValue={data.pengaturan?.lokasi_lng ?? ""} disabled={peran !== "ADMIN"} placeholder="107.123456"/></label>
          <button type="button" className="edit-pegawai-button" disabled={peran !== "ADMIN"} onClick={() => { if (!navigator.geolocation) return; navigator.geolocation.getCurrentPosition((pos) => { const form = document.querySelector<HTMLFormElement>("form:has(input[name=lat])"); if (form) { (form.elements.namedItem("lat") as HTMLInputElement).value = String(pos.coords.latitude); (form.elements.namedItem("lng") as HTMLInputElement).value = String(pos.coords.longitude); } }, () => setError("Lokasi tidak dapat diambil. Aktifkan izin lokasi.")); }}>Gunakan lokasi saya sekarang</button>
          <label>Radius (meter)<input name="radius" type="number" min={20} max={1000} defaultValue={data.pengaturan?.radius_meter ?? 100} disabled={peran !== "ADMIN"}/></label>
          <label>Akurasi maks (meter)<input name="akurasi" type="number" min={10} max={500} defaultValue={data.pengaturan?.akurasi_maks_meter ?? 100} disabled={peran !== "ADMIN"}/></label>
          <label>Interval QR (detik)<input name="intervalQr" type="number" min={15} max={300} defaultValue={data.pengaturan?.qr_interval_detik ?? 60} disabled={peran !== "ADMIN"}/></label>
          {peran === "ADMIN" && <div className="pegawai-form-actions"><button type="submit" disabled={sedangMenyimpan}>Simpan pengaturan absen</button></div>}
        </form>
        <p className="panel-description">Pratinjau QR: <a href="/layar-qr" target="_blank" rel="noreferrer">buka layar QR</a>. Kiosk: <a href="/kiosk" target="_blank" rel="noreferrer">buka mode kiosk</a>. PIN kiosk diatur di halaman <a href="/pegawai">Daftar Pegawai</a>.</p>
      </>}

      {tab === "laporan" && <>
        <p className="panel-description">Penandatangan dipakai pada kop dan tanda tangan laporan PDF. Bila kosong, sistem memakai pegawai aktif berjabatan tunggal Kepala Desa / Sekretaris Desa.</p>
        <form className="pegawai-form" onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void kirim({ aksi: "simpan-laporan", kadesPegawaiId: form.get("kades"), sekdesPegawaiId: form.get("sekdes"), tempatTtd: form.get("tempat"), dinasLuarDihitungHadir: form.get("dinasLuar") === "on" }, "Pengaturan laporan disimpan.");
        }}>
          <label>Kepala Desa<select name="kades" defaultValue={data.pengaturan && "kades_pegawai_id" in data.pengaturan ? String((data.pengaturan as unknown as { kades_pegawai_id: string | null }).kades_pegawai_id ?? "") : ""} disabled={peran !== "ADMIN"}><option value="">Otomatis dari jabatan</option>{data.pegawai.map((p) => <option key={p.id} value={p.id}>{p.nama} · {p.jabatan}</option>)}</select></label>
          <label>Sekretaris Desa<select name="sekdes" defaultValue={data.pengaturan && "sekdes_pegawai_id" in data.pengaturan ? String((data.pengaturan as unknown as { sekdes_pegawai_id: string | null }).sekdes_pegawai_id ?? "") : ""} disabled={peran !== "ADMIN"}><option value="">Otomatis dari jabatan</option>{data.pegawai.map((p) => <option key={p.id} value={p.id}>{p.nama} · {p.jabatan}</option>)}</select></label>
          <label>Tempat tanda tangan<input name="tempat" defaultValue={(data.pengaturan as unknown as { tempat_ttd?: string | null } | null)?.tempat_ttd ?? ""} disabled={peran !== "ADMIN"} placeholder="Nama desa"/></label>
          <label style={{ display: "flex", alignItems: "center", gap: "8px" }}><input name="dinasLuar" type="checkbox" defaultChecked={(data.pengaturan as unknown as { dinas_luar_dihitung_hadir?: boolean } | null)?.dinas_luar_dihitung_hadir ?? true} disabled={peran !== "ADMIN"} style={{ width: "20px", height: "20px" }}/> Dinas Luar dihitung hadir pada persentase</label>
          {peran === "ADMIN" && <div className="pegawai-form-actions"><button type="submit" disabled={sedangMenyimpan}>Simpan pengaturan laporan</button></div>}
        </form>
      </>}
      {tab === "notifikasi" && <>
        <p className="panel-description">Notifikasi dalam aplikasi selalu aktif. Pengingat & ringkasan terjadwal hanya berjalan bila jamnya diisi dan penjadwal cron aktif. Saluran email/WhatsApp memerlukan penyedia yang dikonfigurasi di server.</p>
        <form className="pegawai-form" onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void kirim({ aksi: "simpan-notifikasi", jamPengingatMasuk: form.get("jamMasuk"), jamPengingatPulang: form.get("jamPulang"), jamRingkasan: form.get("jamRingkasan"), saluranEmailAktif: form.get("email") === "on", saluranWhatsappAktif: form.get("wa") === "on", retensiLokasiBulan: Number(form.get("retensi")) }, "Pengaturan notifikasi disimpan.");
        }}>
          <label>Jam pengingat masuk<input name="jamMasuk" type="time" defaultValue={data.pengaturan?.jam_pengingat_masuk?.slice(0, 5) ?? ""} disabled={peran !== "ADMIN"}/></label>
          <label>Jam pengingat pulang<input name="jamPulang" type="time" defaultValue={data.pengaturan?.jam_pengingat_pulang?.slice(0, 5) ?? ""} disabled={peran !== "ADMIN"}/></label>
          <label>Jam ringkasan harian<input name="jamRingkasan" type="time" defaultValue={data.pengaturan?.jam_ringkasan?.slice(0, 5) ?? ""} disabled={peran !== "ADMIN"}/></label>
          <label style={{ display: "flex", alignItems: "center", gap: "8px" }}><input name="email" type="checkbox" defaultChecked={data.pengaturan?.saluran_email_aktif ?? false} disabled={peran !== "ADMIN"} style={{ width: "20px", height: "20px" }}/> Aktifkan saluran email</label>
          <label style={{ display: "flex", alignItems: "center", gap: "8px" }}><input name="wa" type="checkbox" defaultChecked={data.pengaturan?.saluran_whatsapp_aktif ?? false} disabled={peran !== "ADMIN"} style={{ width: "20px", height: "20px" }}/> Aktifkan saluran WhatsApp</label>
          <label>Retensi koordinat GPS (bulan)<input name="retensi" type="number" min={1} max={120} defaultValue={data.pengaturan?.retensi_lokasi_bulan ?? 12} disabled={peran !== "ADMIN"}/></label>
          <p className="panel-description">Saluran email/WhatsApp baru aktif bila penyedia dikonfigurasi di server. Semua jam kosong = nonaktif.</p>
          {peran === "ADMIN" && <div className="pegawai-form-actions"><button type="submit" disabled={sedangMenyimpan}>Simpan pengaturan notifikasi</button></div>}
        </form>
      </>}
    </section>
  </div>;
}
