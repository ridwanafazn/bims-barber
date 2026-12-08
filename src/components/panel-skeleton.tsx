/** Kerangka halaman panel: tampil seketika saat berpindah menu, sebelum data datang. */
export function PanelSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="skeleton-page" role="status" aria-live="polite">
      <span className="sr-only">Memuat…</span>
      <div className="skeleton sk-kicker" />
      <div className="skeleton sk-title" />
      <div className="skeleton sk-line" />
      <div className="kpi-row" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <div className="skeleton sk-kpi" key={i} />
        ))}
      </div>
      <div className="app-panel" aria-hidden="true">
        {Array.from({ length: rows }, (_, i) => (
          <div className="skeleton sk-row" key={i} />
        ))}
      </div>
    </div>
  );
}
