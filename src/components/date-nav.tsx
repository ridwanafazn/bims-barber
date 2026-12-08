import Link from 'next/link';
import { CalendarIcon } from '@/components/icons';
import { addDaysToDateKey } from '@/lib/time';

/**
 * Navigasi tanggal tunggal untuk halaman staf: ‹ kemarin | tanggal | besok ›
 * dan tombol "Hari ini". Server component, tanpa JS: tanggal dipilih lewat
 * form GET biasa.
 */
export function DateNav({
  basePath,
  date,
  today,
  params = {},
  step = 1,
  stepLabel = 'hari',
  prev,
  next,
}: {
  basePath: string;
  date: string;
  today: string;
  params?: Record<string, string | undefined>;
  step?: number;
  stepLabel?: string;
  /** Timpa tanggal tujuan tombol mundur/maju (mis. per bulan). */
  prev?: string;
  next?: string;
}) {
  const href = (target: string | null) => {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value) search.set(key, value);
    }
    if (target) search.set('date', target);
    const qs = search.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };
  const isToday = date === today;

  return (
    <nav className="datebar" aria-label="Pilih tanggal">
      <div className="datebar-group">
        <Link
          className="datebar-step"
          href={href(prev ?? addDaysToDateKey(date, -step))}
          aria-label={`Mundur ${step} ${stepLabel}`}
          title={`Mundur ${step} ${stepLabel}`}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m15 18-6-6 6-6" />
          </svg>
        </Link>
        <form action={basePath} method="get" className="datebar-pick">
          {Object.entries(params).map(([key, value]) =>
            value ? (
              <input key={key} type="hidden" name={key} value={value} />
            ) : null,
          )}
          <label>
            <CalendarIcon size={16} />
            <input
              type="date"
              name="date"
              defaultValue={date}
              aria-label="Pilih tanggal"
            />
          </label>
          <button className="datebar-go" type="submit">
            Lihat
          </button>
        </form>
        <Link
          className="datebar-step"
          href={href(next ?? addDaysToDateKey(date, step))}
          aria-label={`Maju ${step} ${stepLabel}`}
          title={`Maju ${step} ${stepLabel}`}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m9 18 6-6-6-6" />
          </svg>
        </Link>
      </div>
      {!isToday ? (
        <Link className="datebar-today" href={href(null)}>
          Kembali ke hari ini
        </Link>
      ) : null}
    </nav>
  );
}
