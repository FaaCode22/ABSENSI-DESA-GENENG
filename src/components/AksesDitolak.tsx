import Icon from "@/components/Icon";

export default function AksesDitolak({ keterangan }: { keterangan?: string }) {
  return <div className="records-page">
    <section className="surface empty-state akses-ditolak" role="alert">
      <span className="heading-icon"><Icon name="warning" size={26} /></span>
      <strong>Akses ditolak</strong>
      <p>{keterangan ?? "Akun Anda tidak memiliki izin untuk membuka halaman ini."}</p>
      <a className="export-link" href="/">Kembali ke Dashboard</a>
    </section>
  </div>;
}
