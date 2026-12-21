"use client";

import { useCallback, useEffect, useState } from "react";

interface Aturan { hari_kerja: boolean; jam_masuk: string | null; jam_pulang: string | null; batas_terlambat: string | null; nama_periode: string | null }
interface Catatan { id: string; status: string; jam_masuk: string | null; jam_pulang: string | null; keterangan: string }
interface Riwayat { tanggal: string; status: string; jam_masuk: string | null; jam_pulang: string | null; keterangan: string }
interface DataAbsen {
  pegawaiId: string | null;
  pengaturan: { absen_mandiri_aktif: boolean; lokasi_lat: number | null; lokasi_lng: number | null; radius_meter: number; akurasi_maks_meter: number; qr_wajib: boolean; geofence_wajib: boolean; qr_interval_detik: number } | null;
  hariIni: Catatan | null;
  riwayat: Riwayat[];
  aturan: Aturan | null;
  hariKerja: boolean;
  namaLibur: string | null;
}

const LABEL_STATUS: Record<string, string> = { Hadir: "Hadir", Terlambat: "Terlambat", Izin: "Izin", Sakit: "Sakit", "Dinas Luar": "Dinas luar", Alpha: "Alpha" };

export default function HalamanAbsen({ tokenAwal }: { tokenAwal: string }) {
  const [data, setData] = useState<DataAbsen | null>(null);
  const [token, setToken] = useState(tokenAwal);
  const [lokasi, setLokasi] = useState<{ lat: number; lng: number; akurasi: number } | null>(null);
  const [pesanLokasi, setPesanLokasi] = useState("");
  const [memintaLokasi, setMemintaLokasi] = useState(false);
  const [sedangProses, setSedangProses] = useState(false);
  const [hasil, setHasil] = useState<{ status: string; jamMasuk?: string | null; jamPulang?: string | null; keterangan?: string } | null>(null);
  const [error, setError] = useState("");
  const [konfirmasiPulang, setKonfirmasiPulang] = useState(false);

  const muatData = useCallback(async () => {
    const response = await fetch("/api/absen", { cache: "no-store" });
    const body = await response.json() as DataAbsen & { error?: string };
    if (!response.ok) throw new Error(body.error ?? "Data absen tidak dapat dimuat.");
    setData(body);
  }, []);

  useEffect(() => {
    void muatData().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Data absen tidak dapat dimuat."));
  }, [muatData]);

  // Token QR yang dibawa URL disimpan di sessionStorage agar tetap ada setelah login.
  useEffect(() => {
    if (tokenAwal) sessionStorage.setItem("token-qr", tokenAwal);
    else setToken(sessionStorage.getItem("token-qr") ?? "");
  }, [tokenAwal]);

  function mintaLokasi() {
    setPesanLokasi("");
    if (!("geolocation" in navigator)) { setPesanLokasi("Perangkat ini tidak mendukung lokasi."); return; }
    if (typeof window !== "undefined" && window.location.protocol !== "https:" && window.location.hostname !== "localhost") {
      setPesanLokasi("Lokasi hanya bisa dipakai di alamat HTTPS.");
      return;
    }
    setMemintaLokasi(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => { setLokasi({ lat: pos.coords.latitude, lng: pos.coords.longitude, akurasi: pos.coords.accuracy }); setMemintaLokasi(false); },
      (err) => {
        setMemintaLokasi(false);
        setPesanLokasi(err.code === err.PERMISSION_DENIED ? "Izin lokasi ditolak. Aktifkan izin lokasi untuk situs ini di pengaturan browser." : err.code === err.TIMEOUT ? "Waktu permintaan lokasi habis. Coba lagi di tempat terbuka." : "Lokasi tidak tersedia. Pastikan GPS aktif.");
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }

  async function kirim(aksi: "masuk" | "pulang", konfirmasi = false) {
    setError(""); setHasil(null); setSedangProses(true);
    try {
      const response = await fetch("/api/absen", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aksi, token, lat: lokasi?.lat, lng: lokasi?.lng, akurasi: lokasi?.akurasi, konfirmasiPulangAwal: konfirmasi }),
      });
      const body = await response.json() as { data?: { status: string; jam_masuk: string | null; jam_pulang: string | null; keterangan: string }; error?: string; kode?: string };
      if (!response.ok) {
        if (body.kode === "20006") { setKonfirmasiPulang(true); throw new Error(body.error ?? "Konfirmasi diperlukan."); }
        throw new Error(body.error ?? "Absen tidak dapat diproses.");
      }
      setHasil({ status: body.data?.status ?? "", jamMasuk: body.data?.jam_masuk?.slice(0, 5), jamPulang: body.data?.jam_pulang?.slice(0, 5), keterangan: body.data?.keterangan });
      setKonfirmasiPulang(false);
      await muatData();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Absen tidak dapat diproses.");
    } finally {
      setSedangProses(false);
    }
  }

  if (!data) return <div className="records-page"><section className="page-intro"><div className="page-intro-copy"><p className="section-kicker">ABSEN MANDIRI</p><h2>Absen Saya</h2><p>{error || "Memuat data..."}</p></div></section></div>;

  const pengaturan = data.pengaturan;
  const syaratQr = !pengaturan?.qr_wajib || Boolean(token);
  const syaratLokasi = !pengaturan?.geofence_wajib || Boolean(lokasi);
  // Sudah tercatat Izin/Sakit/Dinas Luar/Alpha hari ini: jangan tampilkan tombol yang akan gagal.
  const tercatatKhusus = Boolean(data.hariIni && !data.hariIni.jam_masuk && ["Izin", "Sakit", "Dinas Luar", "Alpha"].includes(data.hariIni.status));
  const bisaMasuk = data.hariKerja && !data.hariIni && syaratQr && syaratLokasi && !sedangProses;
  const bisaPulang = data.hariIni?.jam_masuk && !data.hariIni?.jam_pulang && syaratQr && syaratLokasi && !sedangProses;

  return <div className="records-page">
    <section className="page-intro"><div className="page-intro-copy"><p className="section-kicker">ABSEN MANDIRI</p><h2>Absen Saya</h2><p>Kehadiran hari ini: {new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date())}</p></div></section>
    {(error || pesanLokasi) && <div className="notice notice-error" role="alert">{error || pesanLokasi}</div>}

    {!data.pegawaiId ? <div className="notice" role="status">Akun ini belum dihubungkan ke data pegawai. Hubungi admin.</div>
      : !pengaturan?.absen_mandiri_aktif ? <div className="notice" role="status">Absen mandiri belum diaktifkan oleh admin.</div>
      : <section className="surface checkin-card" style={{ padding: "18px" }}>
        {!data.hariKerja && <div className="notice" role="status">Hari ini bukan hari kerja{data.namaLibur ? `: ${data.namaLibur}` : " (akhir pekan)"}.</div>}
        <div className="employee-detail-attendance">
          <div><span>Aturan hari ini</span><strong>{data.aturan ? `${data.aturan.jam_masuk?.slice(0, 5)} - ${data.aturan.jam_pulang?.slice(0, 5)} (terlambat setelah ${data.aturan.batas_terlambat?.slice(0, 5)})` : "Tidak ada aturan"}</strong></div>
          <div><span>Status hari ini</span><strong>{data.hariIni ? `${LABEL_STATUS[data.hariIni.status] ?? data.hariIni.status}${data.hariIni.jam_masuk ? ` · masuk ${data.hariIni.jam_masuk.slice(0, 5)}` : ""}${data.hariIni.jam_pulang ? ` · pulang ${data.hariIni.jam_pulang.slice(0, 5)}` : ""}` : "Belum absen"}</strong></div>
        </div>

        <h3 style={{ margin: "16px 0 8px" }}>Syarat absen</h3>
        <ul style={{ listStyle: "none", padding: 0, margin: "0 0 14px", display: "grid", gap: "8px" }}>
          {pengaturan.qr_wajib && <li>{token ? "QR terbaca ✓" : "QR belum terbaca: pindai QR terbaru di balai desa."}</li>}
          {pengaturan.geofence_wajib && <li>
            {lokasi ? `Lokasi dalam radius ✓ (akurasi ±${Math.round(lokasi.akurasi)} m)` : "Lokasi belum diambil."}
            {!lokasi && <button type="button" className="checkin-submit" style={{ marginLeft: "10px", minWidth: "0", height: "30px" }} onClick={mintaLokasi} disabled={memintaLokasi}>{memintaLokasi ? "Mengambil lokasi..." : "Ambil lokasi saya"}</button>}
          </li>}
        </ul>

        {tercatatKhusus && <div className="notice" role="status">Anda tercatat {data.hariIni?.status} hari ini{data.hariIni?.keterangan ? `: ${data.hariIni.keterangan}` : ""}. Tidak perlu absen.</div>}
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          {!data.hariIni && <button type="button" className="checkin-submit" disabled={!bisaMasuk} onClick={() => void kirim("masuk")}>{sedangProses ? "Memproses..." : "Absen Masuk"}</button>}
          {data.hariIni?.jam_masuk && !data.hariIni?.jam_pulang && <button type="button" className="checkin-submit" disabled={!bisaPulang} onClick={() => void kirim("pulang")}>{sedangProses ? "Memproses..." : "Absen Pulang"}</button>}
          {data.hariIni?.jam_pulang && <span className="attendance-badge badge-hadir"><i/>Absen hari ini selesai</span>}
        </div>

        {konfirmasiPulang && <div className="notice" role="alert" style={{ marginTop: "14px" }}>
          Jam pulang normal {data.aturan?.jam_pulang?.slice(0, 5)}. Tetap catat pulang sekarang?
          <button type="button" className="checkin-submit" style={{ marginLeft: "10px", minWidth: "0", height: "30px" }} onClick={() => void kirim("pulang", true)}>Ya, catat pulang</button>
        </div>}

        {hasil && <div className="notice notice-success" role="status" style={{ marginTop: "14px" }}>
          <strong>{LABEL_STATUS[hasil.status] ?? hasil.status}</strong>{hasil.jamMasuk ? ` · masuk ${hasil.jamMasuk}` : ""}{hasil.jamPulang ? ` · pulang ${hasil.jamPulang}` : ""}{hasil.keterangan ? ` · ${hasil.keterangan}` : ""}
        </div>}

        <h3 style={{ margin: "20px 0 8px" }}>Riwayat 30 hari</h3>
        {data.riwayat.length === 0 ? <p className="panel-description">Belum ada riwayat.</p> : <div className="attendance-table-wrap"><table className="attendance-table"><caption className="visually-hidden">Riwayat absensi 30 hari terakhir</caption><thead><tr><th scope="col">Tanggal</th><th scope="col">Status</th><th scope="col">Masuk</th><th scope="col">Pulang</th><th scope="col">Keterangan</th></tr></thead><tbody>
          {data.riwayat.map((r) => <tr key={r.tanggal}><td>{r.tanggal}</td><td>{LABEL_STATUS[r.status] ?? r.status}</td><td>{r.jam_masuk?.slice(0, 5) ?? "—"}</td><td>{r.jam_pulang?.slice(0, 5) ?? "—"}</td><td>{r.keterangan || "—"}</td></tr>)}
        </tbody></table></div>}
      </section>}

    {pengaturan?.geofence_wajib && <p className="honesty-note" style={{ padding: "0 4px" }}>Catatan: lokasi GPS bisa dipalsukan aplikasi tertentu. Sistem memakai kombinasi QR berputar dan radius lokasi; semua percobaan tercatat di log aktivitas.</p>}
  </div>;
}
