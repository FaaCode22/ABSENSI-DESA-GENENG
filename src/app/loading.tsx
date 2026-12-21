export default function Loading() {
  return <div className="records-page" aria-busy="true" aria-live="polite">
    <section className="page-intro"><div className="page-intro-copy"><p className="section-kicker">MEMUAT</p><h2>Mohon tunggu...</h2><p>Menyiapkan halaman.</p></div></section>
    <div className="surface" style={{ padding: "24px" }}>
      {[70, 45, 90, 60].map((lebar, index) => <div key={index} style={{ height: "14px", width: `${lebar}%`, background: "#eef2ef", borderRadius: "6px", margin: "12px 0" }} />)}
    </div>
  </div>;
}
