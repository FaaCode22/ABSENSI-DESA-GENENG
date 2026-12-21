import Link from "next/link";

export default function NotFound() {
  return <div className="records-page" style={{ display: "grid", placeItems: "center", minHeight: "60vh" }}>
    <section style={{ textAlign: "center", maxWidth: "440px" }}>
      <p className="section-kicker">404</p>
      <h2>Halaman tidak ditemukan</h2>
      <p>Alamat yang Anda buka tidak ada atau sudah dipindahkan.</p>
      <Link className="checkin-submit" href="/" style={{ display: "inline-block", textDecoration: "none", padding: "10px 18px" }}>Kembali ke Dashboard</Link>
    </section>
  </div>;
}
