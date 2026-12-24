export default function HorizontalBarList({ title, items = [] }) {
  return (
    <section className="card">
      <h2 className="card-title">{title}</h2>
      {items.length === 0 ? (
        <p className="page-subtitle">No data recorded yet.</p>
      ) : (
        items.map((item) => (
          <div key={item.label} className="progress-row">
            <div className="progress-meta">
              <span>{item.label}</span>
              <span className="tabular">{item.displayValue}</span>
            </div>
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{
                  width: `${Math.min(100, Math.max(0, item.percent))}%`,
                  ...(item.color ? { background: item.color } : {}),
                }}
              />
            </div>
          </div>
        ))
      )}
    </section>
  );
}
