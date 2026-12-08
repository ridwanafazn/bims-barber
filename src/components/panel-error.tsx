'use client';

export function PanelError({ reset }: { reset: () => void }) {
  return (
    <div className="app-empty" role="alert">
      <h3>Halaman gagal dimuat</h3>
      <p>Sambungan mungkin terputus. Coba muat ulang; data Anda aman.</p>
      <button type="button" className="btn btn-primary btn-sm" onClick={reset}>
        Coba lagi
      </button>
    </div>
  );
}
