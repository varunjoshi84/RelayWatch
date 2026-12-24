export default function KeyValueCard({ title, rows = [], footer }) {
  return (
    <section className="card">
      <h2 className="card-title">{title}</h2>
      {rows.length === 0 ? (
        <p className="page-subtitle">Nothing to display.</p>
      ) : (
        <div>
          {rows.map((row) => (
            <div key={row.label} className="kv-row">
              <span>{row.label}</span>
              <span className="tabular">{row.value}</span>
            </div>
          ))}
        </div>
      )}
      {footer}
    </section>
  );
}
